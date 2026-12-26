import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchDadNote, putDadNote } from '../../api/resources'
import { newIdempotencyKey } from '../../api/client'
import { session } from '../../api/session'
import { NOTE_TEXT_LIMIT } from '../../api/types'
import { ApiError, isAbortError } from '../../api/errors'
import { formatDateLabel, weekdayShortLabel } from '../../api/dates'
import { clipGraphemes, countGraphemes, trimNoteText } from './graphemes'
import { clearNoteDraft, getNoteDraft, setNoteDraft } from './drafts'
import styles from './NoteEditor.module.css'

type Props = {
  reportDate: string
  open: boolean
  mode: 'create' | 'edit'
  onClose: () => void
  onSaved: () => void
}

export function NoteEditor({ reportDate, open, mode, onClose, onSaved }: Props) {
  if (!open) return null
  return <NoteEditorSheet reportDate={reportDate} mode={mode} onClose={onClose} onSaved={onSaved} />
}

function NoteEditorSheet({
  reportDate,
  mode,
  onClose,
  onSaved,
}: {
  reportDate: string
  mode: 'create' | 'edit'
  onClose: () => void
  onSaved: () => void
}) {
  const queryClient = useQueryClient()
  const putKeyRef = useRef(newIdempotencyKey())
  const writeAbortRef = useRef<AbortController | null>(null)
  const generationRef = useRef(0)
  const dateRef = useRef(reportDate)
  const savedDraft = getNoteDraft(reportDate)
  const [dirty, setDirty] = useState(savedDraft !== undefined)
  const [text, setText] = useState(savedDraft ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [conflictHint, setConflictHint] = useState<string | null>(null)
  const noteQuery = useQuery({
    queryKey: ['dad-note', session.epoch, reportDate],
    queryFn: ({ signal }) => fetchDadNote(reportDate, signal),
  })

  const value = dirty ? text : mode === 'edit' ? (noteQuery.data?.content ?? '') : ''
  const graphemeCount = countGraphemes(value)
  const trimmed = trimNoteText(value)
  const canSubmit =
    !submitting &&
    noteQuery.isSuccess &&
    trimmed.length > 0 &&
    graphemeCount <= NOTE_TEXT_LIMIT &&
    countGraphemes(trimmed) <= NOTE_TEXT_LIMIT

  const title =
    mode === 'edit' ? `修改 ${formatDateLabel(reportDate)}的留言` : `给 ${formatDateLabel(reportDate)}留句话`
  const subtitle = `${formatDateLabel(reportDate)} · ${weekdayShortLabel(reportDate)} · 打卡留言`

  useEffect(() => {
    dateRef.current = reportDate
  }, [reportDate])

  useEffect(() => {
    return () => {
      writeAbortRef.current?.abort()
    }
  }, [])

  function persistDraft(next: string) {
    setNoteDraft(reportDate, next)
    setDirty(true)
    setText(next)
  }

  function handleClose() {
    if (submitting) return
    setNoteDraft(reportDate, value)
    onClose()
  }

  async function onSubmit() {
    if (!canSubmit) return
    const generation = generationRef.current + 1
    generationRef.current = generation
    const date = reportDate
    writeAbortRef.current?.abort()
    const controller = new AbortController()
    writeAbortRef.current = controller
    setSubmitting(true)
    setError(null)
    try {
      const latest = noteQuery.data ?? (await fetchDadNote(date, controller.signal))
      if (generationRef.current !== generation || dateRef.current !== date) return
      await putDadNote(
        date,
        {
          version: latest?.version ?? 0,
          content: trimmed,
          keepAudio: true,
          transcribe: false,
        },
        putKeyRef.current,
        controller.signal,
      )
      if (generationRef.current !== generation || dateRef.current !== date) return
      clearNoteDraft(date)
      putKeyRef.current = newIdempotencyKey()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dad-note', session.epoch, date] }),
        queryClient.invalidateQueries({ queryKey: ['report', session.epoch, date] }),
      ])
      if (generationRef.current !== generation || dateRef.current !== date) return
      setDirty(false)
      setText('')
      setConflictHint(null)
      onSaved()
    } catch (caught) {
      if (isAbortError(caught) || generationRef.current !== generation || dateRef.current !== date) return
      if (caught instanceof ApiError && caught.code === 'VERSION_CONFLICT') {
        await queryClient.invalidateQueries({ queryKey: ['dad-note', session.epoch, date] })
        const refreshed = await fetchDadNote(date)
        if (generationRef.current !== generation || dateRef.current !== date) return
        queryClient.setQueryData(['dad-note', session.epoch, date], refreshed)
        putKeyRef.current = newIdempotencyKey()
        const latestText = refreshed.content?.trim()
        setConflictHint(
          latestText
            ? `这一天的留言刚被更新为：「${latestText}」。请核对后再保存，不会自动覆盖。`
            : '这一天的留言刚被更新。请核对后再保存，不会自动覆盖。',
        )
        setError('内容已更新，请核对后再提交')
        return
      }
      setError(caught instanceof Error ? caught.message : '保存失败，请重试')
    } finally {
      if (generationRef.current === generation && dateRef.current === date) {
        setSubmitting(false)
      }
    }
  }

  return (
    <div className={styles.overlay} role="presentation" onClick={handleClose}>
      <section
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dad-note-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.handle} aria-hidden="true" />
        <div className={styles.head}>
          <h2 id="dad-note-title">{title}</h2>
          <button className={styles.close} type="button" onClick={handleClose} aria-label="关闭留言">
            ×
          </button>
        </div>
        <p className={styles.subtitle}>{subtitle}</p>
        {noteQuery.isLoading ? <p className={styles.hint}>正在加载这一天的留言…</p> : null}
        {noteQuery.isError ? <p className={styles.error}>这一天的留言加载失败，请重试</p> : null}
        <div className={styles.box}>
          <textarea
            autoFocus
            value={value}
            rows={5}
            placeholder="写几句想对她说的话"
            onChange={(event) => persistDraft(clipGraphemes(event.target.value, NOTE_TEXT_LIMIT))}
          />
          <small>
            {graphemeCount} / {NOTE_TEXT_LIMIT}
          </small>
        </div>
        <p className={styles.hint}>只发文字，她会在 iPad 首页和对应日期的『成长记录』里看到。</p>
        {conflictHint ? <p className={styles.error}>{conflictHint}</p> : null}
        {error ? <p className={styles.error}>{error}</p> : null}
        <button className={styles.submit} type="button" onClick={() => void onSubmit()} disabled={!canSubmit}>
          {submitting ? '正在保存…' : mode === 'edit' ? '保存留言' : '发给她'}
        </button>
      </section>
    </div>
  )
}
