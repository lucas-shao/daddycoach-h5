import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  deleteDadNote,
  deleteMedia,
  fetchDadNote,
  fetchSession,
  putDadNote,
  uploadDadNoteAudio,
} from '../../api/resources'
import { newIdempotencyKey } from '../../api/client'
import { session } from '../../api/session'
import { NOTE_AUDIO_MIN_SEC, NOTE_TEXT_LIMIT } from '../../api/types'
import { ApiError } from '../../api/errors'
import { parseVersionConflict } from '../../api/validate'
import { audioPlayer } from '../../audio/AudioPlayer'
import { bindVisibilityStop, cancelRecording, startRecording, stopRecording } from '../../audio/recorder'
import { probeRecordingSupport } from '../../audio/mime'
import { weekdayFullLabel, formatDateLabel } from '../../api/dates'
import { countGraphemes, trimNoteText } from './graphemes'
import { IconChevronDown, IconMail, IconMic } from '../report/icons'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import styles from './NoteEditor.module.css'

type Phase =
  | { kind: 'idle' }
  | { kind: 'requesting'; run: number }
  | { kind: 'recording'; run: number; started: number }
  | { kind: 'preview'; blob: Blob; seconds: number; url: string }
  | { kind: 'uploading'; step: 'upload' | 'poll' | 'put' }
  | { kind: 'published'; version: number }
  | { kind: 'error'; at: 'mic' | 'upload' | 'poll' | 'put'; message: string }

type Draft = {
  text: string
  transcribe: boolean
}

type Action =
  | { type: 'phase'; phase: Phase }
  | { type: 'text'; text: string }
  | { type: 'transcribe'; value: boolean }
  | { type: 'hydrate'; text: string }

function reducer(state: { phase: Phase; draft: Draft }, action: Action) {
  switch (action.type) {
    case 'phase':
      return { ...state, phase: action.phase }
    case 'text':
      return { ...state, draft: { ...state.draft, text: action.text } }
    case 'transcribe':
      return { ...state, draft: { ...state.draft, transcribe: action.value } }
    case 'hydrate':
      return { ...state, draft: { ...state.draft, text: action.text } }
    default:
      return state
  }
}

type ConflictState = {
  localText: string
  localAudio: boolean
  currentText: string
  currentAudio: boolean
  currentVersion: number
}

type Props = {
  targetDate: string
  expanded: boolean
  onExpandedChange: (open: boolean) => void
  whisperEnabled: boolean
}

export function NoteEditor({ targetDate, expanded, onExpandedChange, whisperEnabled }: Props) {
  const queryClient = useQueryClient()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  const putKeyRef = useRef(newIdempotencyKey())
  const uploadKeyRef = useRef(newIdempotencyKey())
  const uploadedMediaRef = useRef<string | null>(null)
  const [{ phase, draft }, dispatch] = useReducer(reducer, {
    phase: { kind: 'idle' },
    draft: { text: '', transcribe: false },
  })
  const [elapsed, setElapsed] = useState(0)
  const [fallback, setFallback] = useState<string | null>(() => {
    const probe = probeRecordingSupport()
    return probe.ok ? null : probe.reason
  })
  const [audioOverride, setAudioOverride] = useState<string | null | undefined>(undefined)
  const [textOverride, setTextOverride] = useState<string | null>(null)
  const [conflict, setConflict] = useState<ConflictState | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const noteQuery = useQuery({
    queryKey: ['dad-note', session.epoch, targetDate],
    queryFn: ({ signal }) => fetchDadNote(targetDate, signal),
  })

  const published = noteQuery.data?.published ? noteQuery.data : null
  const text = textOverride ?? published?.content ?? ''
  const keepAudioKey = audioOverride === undefined ? (published?.audioKey ?? null) : audioOverride
  const graphemeCount = countGraphemes(text)
  const trimmed = trimNoteText(text)
  const hasPreview = phase.kind === 'preview'
  const hasKeptAudio = Boolean(keepAudioKey)
  const canPublish =
    phase.kind !== 'uploading' &&
    phase.kind !== 'recording' &&
    phase.kind !== 'requesting' &&
    graphemeCount <= NOTE_TEXT_LIMIT &&
    (trimmed.length > 0 || hasPreview || hasKeptAudio)

  useEffect(() => {
    return bindVisibilityStop(() => {
      if (phase.kind === 'recording') {
        void stopRecording(phase.run)
          .then((result) => {
            if (result.seconds < NOTE_AUDIO_MIN_SEC) {
              dispatch({ type: 'phase', phase: { kind: 'error', at: 'mic', message: '录音太短，请重新录制' } })
              return
            }
            const url = URL.createObjectURL(result.blob)
            audioPlayer.rememberObjectUrl(url)
            dispatch({ type: 'phase', phase: { kind: 'preview', blob: result.blob, seconds: result.seconds, url } })
          })
          .catch(() => {
            dispatch({ type: 'phase', phase: { kind: 'error', at: 'mic', message: '录音中断，请重新录制' } })
          })
      } else if (phase.kind === 'requesting') {
        cancelRecording()
        dispatch({ type: 'phase', phase: { kind: 'idle' } })
      }
    })
  }, [phase])

  useEffect(() => {
    const footer = footerRef.current
    if (!footer) return
    const sync = () => {
      document.documentElement.style.setProperty('--footer-h', `${footer.offsetHeight}px`)
    }
    sync()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync)
    observer?.observe(footer)
    const viewport = window.visualViewport
    const onViewport = () => {
      if (!viewport) return
      const offset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      footer.style.bottom = `${offset}px`
      footer.style.paddingBottom = offset > 0 ? '14px' : 'max(14px, env(safe-area-inset-bottom))'
    }
    viewport?.addEventListener('resize', onViewport)
    viewport?.addEventListener('scroll', onViewport)
    window.addEventListener('resize', onViewport)
    onViewport()
    return () => {
      observer?.disconnect()
      viewport?.removeEventListener('resize', onViewport)
      viewport?.removeEventListener('scroll', onViewport)
      window.removeEventListener('resize', onViewport)
    }
  }, [expanded])

  useEffect(() => {
    if (expanded) {
      textareaRef.current?.focus()
    }
  }, [expanded])

  useEffect(() => {
    return () => {
      const mediaId = uploadedMediaRef.current
      if (mediaId) {
        void deleteMedia(mediaId).catch(() => undefined)
      }
    }
  }, [])

  const statusLine = useMemo(() => {
    const dateLabel = `${formatDateLabel(targetDate)} · ${weekdayFullLabel(targetDate)}`
    if (published) return `${dateLabel} 明天送达 · 已发布`
    return `${dateLabel} 明天送达 · 未发布`
  }, [published, targetDate])

  async function cleanupTempAudio() {
    const mediaId = uploadedMediaRef.current
    uploadedMediaRef.current = null
    if (!mediaId) return
    try {
      await deleteMedia(mediaId)
    } catch {
      // 临时音频清理失败不影响继续编辑
    }
  }

  async function refreshBusinessDay() {
    const snapshot = await fetchSession()
    if (snapshot) session.applySession(snapshot)
  }

  async function onRecordClick() {
    const probe = probeRecordingSupport()
    if (!probe.ok) {
      setFallback(probe.reason)
      return
    }
    await cleanupTempAudio()
    audioPlayer.reset()
    dispatch({ type: 'phase', phase: { kind: 'requesting', run: Date.now() } })
    try {
      const { runId } = await startRecording((seconds) => setElapsed(seconds))
      dispatch({ type: 'phase', phase: { kind: 'recording', run: runId, started: Date.now() } })
    } catch (error) {
      const message = error instanceof Error ? error.message : '录音暂不可用，可以写几句话'
      setFallback(message)
      dispatch({ type: 'phase', phase: { kind: 'error', at: 'mic', message } })
    }
  }

  async function onStopRecord() {
    if (phase.kind !== 'recording') return
    try {
      const result = await stopRecording(phase.run)
      if (result.seconds < NOTE_AUDIO_MIN_SEC) {
        dispatch({ type: 'phase', phase: { kind: 'error', at: 'mic', message: '录音太短，请重新录制' } })
        return
      }
      const url = URL.createObjectURL(result.blob)
      audioPlayer.rememberObjectUrl(url)
      dispatch({
        type: 'phase',
        phase: { kind: 'preview', blob: result.blob, seconds: Math.min(60, Math.round(result.seconds)), url },
      })
    } catch (error) {
      dispatch({
        type: 'phase',
        phase: { kind: 'error', at: 'mic', message: error instanceof Error ? error.message : '录音失败' },
      })
    }
  }

  function clearPreview() {
    if (phase.kind === 'preview') URL.revokeObjectURL(phase.url)
    setAudioOverride(null)
    void cleanupTempAudio()
    dispatch({ type: 'phase', phase: { kind: 'idle' } })
  }

  async function submitNote(version: number, audioKey: string | undefined) {
    const saved = await putDadNote(
      targetDate,
      {
        version,
        content: trimmed || undefined,
        audioKey,
        transcribe: whisperEnabled ? draft.transcribe : false,
      },
      putKeyRef.current,
    )
    uploadedMediaRef.current = null
    await queryClient.invalidateQueries({ queryKey: ['dad-note', session.epoch, targetDate] })
    setAudioOverride(saved.audioKey)
    setTextOverride(saved.content)
    setConflict(null)
    setNotice(null)
    putKeyRef.current = newIdempotencyKey()
    dispatch({ type: 'phase', phase: { kind: 'published', version: saved.version } })
  }

  async function onPublish(overrideVersion?: number) {
    if (!canPublish && overrideVersion === undefined) return
    dispatch({ type: 'phase', phase: { kind: 'uploading', step: hasPreview ? 'upload' : 'put' } })
    try {
      let audioKey = uploadedMediaRef.current ?? keepAudioKey ?? undefined
      if (phase.kind === 'preview' && !uploadedMediaRef.current) {
        dispatch({ type: 'phase', phase: { kind: 'uploading', step: 'upload' } })
        const uploaded = await uploadDadNoteAudio(targetDate, phase.blob, uploadKeyRef.current)
        uploadedMediaRef.current = uploaded.mediaId
        setAudioOverride(uploaded.audioKey)
        audioKey = uploaded.audioKey
        dispatch({ type: 'phase', phase: { kind: 'uploading', step: 'poll' } })
      }
      await submitNote(overrideVersion ?? published?.version ?? 0, audioKey)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
        const data = parseVersionConflict(error.data)
        setConflict({
          localText: trimmed,
          localAudio: Boolean(keepAudioKey) || phase.kind === 'preview' || Boolean(uploadedMediaRef.current),
          currentText: data.current?.content ?? '',
          currentAudio: Boolean(data.current?.hasAudio),
          currentVersion: data.currentVersion,
        })
        dispatch({ type: 'phase', phase: { kind: 'idle' } })
        return
      }
      if (error instanceof ApiError && error.code === 'DATE_ROLLED_OVER') {
        await refreshBusinessDay()
        setNotice('已经跨日了。留言仍按原来的明天保存，不会自动改期覆盖。请确认日期后再编辑。')
        dispatch({ type: 'phase', phase: { kind: 'idle' } })
        return
      }
      if (error instanceof ApiError && error.code === 'IDEMPOTENCY_CONFLICT') {
        putKeyRef.current = newIdempotencyKey()
        uploadKeyRef.current = newIdempotencyKey()
        setNotice('刚才的提交内容和上次不一样，已换用新的提交编号，请再点一次发布。')
        dispatch({ type: 'phase', phase: { kind: 'idle' } })
        return
      }
      dispatch({
        type: 'phase',
        phase: {
          kind: 'error',
          at: 'put',
          message: error instanceof Error ? error.message : '发布失败，请重试',
        },
      })
    }
  }

  async function loadLatest() {
    if (!conflict) return
    await queryClient.invalidateQueries({ queryKey: ['dad-note', session.epoch, targetDate] })
    const latest = await fetchDadNote(targetDate)
    setTextOverride(latest.content)
    setAudioOverride(latest.audioKey)
    setConflict(null)
    putKeyRef.current = newIdempotencyKey()
    dispatch({ type: 'phase', phase: { kind: 'idle' } })
  }

  async function overwriteLatest() {
    if (!conflict) return
    await onPublish(conflict.currentVersion)
  }

  async function onDeletePublished() {
    if (!published) return
    try {
      await deleteDadNote(targetDate, published.version, newIdempotencyKey())
      await queryClient.invalidateQueries({ queryKey: ['dad-note', session.epoch, targetDate] })
      setTextOverride('')
      setAudioOverride(null)
      setConflict(null)
      dispatch({ type: 'phase', phase: { kind: 'idle' } })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
        const data = parseVersionConflict(error.data)
        setConflict({
          localText: trimmed,
          localAudio: Boolean(keepAudioKey),
          currentText: data.current?.content ?? '',
          currentAudio: Boolean(data.current?.hasAudio),
          currentVersion: data.currentVersion,
        })
      } else {
        setNotice(error instanceof Error ? error.message : '删除失败，请重试')
      }
    } finally {
      setDeleteOpen(false)
    }
  }

  return (
    <footer ref={footerRef} className={styles.footer}>
      {!expanded ? (
        <button className={styles.cta} type="button" onClick={() => onExpandedChange(true)}>
          <IconMail /> 给明天的她说几句
        </button>
      ) : (
        <div className={styles.panel}>
          <div className={styles.panelHead}>
            <h2>
              <IconMail /> 给明天的她说几句
            </h2>
            <button className={styles.iconBtn} type="button" onClick={() => onExpandedChange(false)} aria-label="收起留言">
              <IconChevronDown />
            </button>
          </div>
          <p className={styles.meta}>{statusLine}</p>
          <div className={styles.box}>
            <textarea
              ref={textareaRef}
              value={text}
              maxLength={undefined}
              rows={3}
              placeholder="写几句想对她说的话"
              onChange={(event) => {
                setTextOverride(event.target.value)
                dispatch({ type: 'text', text: event.target.value })
              }}
            />
            <small>
              {graphemeCount} / {NOTE_TEXT_LIMIT}
            </small>
          </div>
          {whisperEnabled ? (
            <label className={styles.whisper}>
              <input
                type="checkbox"
                checked={draft.transcribe}
                onChange={(event) => dispatch({ type: 'transcribe', value: event.target.checked })}
              />
              自动转写
            </label>
          ) : null}
          {published?.transcript?.trim() ? <p className={styles.transcript}>{published.transcript}</p> : null}
          {fallback ? <p className={styles.fallback}>{fallback}</p> : null}
          {phase.kind === 'requesting' ? <p className={styles.fallback}>等待麦克风授权</p> : null}
          {phase.kind === 'recording' ? (
            <p className={styles.timer}>
              {formatTimer(elapsed)} / 01:00
            </p>
          ) : null}
          {phase.kind === 'preview' ? (
            <div className={styles.previewRow}>
              <button
                type="button"
                className={styles.warm}
                onClick={() => audioPlayer.playFromClick('note-preview', phase.url, phase.seconds)}
              >
                试听 {Math.round(phase.seconds)} 秒
              </button>
              <button type="button" className={styles.warm} onClick={() => void onRecordClick()}>
                重录
              </button>
              <button type="button" className={styles.warm} onClick={clearPreview}>
                删除
              </button>
            </div>
          ) : null}
          {phase.kind === 'error' ? <p className={styles.fallback}>{phase.message}</p> : null}
          {phase.kind === 'uploading' ? (
            <p className={styles.fallback}>{phase.step === 'poll' ? '正在处理录音…' : '正在发布…'}</p>
          ) : null}
          {notice ? <p className={styles.fallback}>{notice}</p> : null}
          {conflict ? (
            <div className={styles.conflict}>
              <p>内容已在别处更新，请核对后再决定。</p>
              <div className={styles.compare}>
                <article>
                  <b>我的草稿</b>
                  <p>{conflict.localText || '（无文字）'}</p>
                  <small>{conflict.localAudio ? '含录音' : '无录音'}</small>
                </article>
                <article>
                  <b>服务端最新 · 版本 {conflict.currentVersion}</b>
                  <p>{conflict.currentText || '（无文字）'}</p>
                  <small>{conflict.currentAudio ? '含录音' : '无录音'}</small>
                </article>
              </div>
              <div className={styles.previewRow}>
                <button type="button" className={styles.warm} onClick={() => void loadLatest()}>
                  加载最新内容
                </button>
                <button type="button" className={styles.warm} onClick={() => void overwriteLatest()}>
                  用我的内容覆盖提交
                </button>
              </div>
            </div>
          ) : null}
          <div className={styles.actions}>
            {phase.kind === 'recording' ? (
              <button className={styles.warm} type="button" onClick={() => void onStopRecord()}>
                <IconMic /> 停止
              </button>
            ) : (
              <button
                className={styles.warm}
                type="button"
                onClick={() => void onRecordClick()}
                disabled={Boolean(fallback) && phase.kind !== 'preview'}
              >
                <IconMic /> 录音 <span>最长 60 秒</span>
              </button>
            )}
            <button className={styles.publish} type="button" onClick={() => void onPublish()} disabled={!canPublish}>
              {phase.kind === 'published' || published ? '保存修改' : '发布'}
            </button>
          </div>
          {published ? (
            <button className={styles.deleteNote} type="button" onClick={() => setDeleteOpen(true)}>
              删除这条留言
            </button>
          ) : null}
        </div>
      )}
      {deleteOpen ? (
        <ConfirmDialog
          title="删除留言"
          message="删除后明天就不会再看到这条留言。确定删除吗？"
          confirmLabel="确认删除"
          danger
          onCancel={() => setDeleteOpen(false)}
          onConfirm={() => void onDeletePublished()}
        />
      ) : null}
    </footer>
  )
}

function formatTimer(seconds: number): string {
  const whole = Math.min(60, Math.floor(seconds))
  const mm = String(Math.floor(whole / 60)).padStart(2, '0')
  const ss = String(whole % 60).padStart(2, '0')
  return `${mm}:${ss}`
}
