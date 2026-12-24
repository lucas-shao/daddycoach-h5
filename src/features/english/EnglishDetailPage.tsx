import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteEnglishRecording, deleteLearningRecord, fetchEnglishDetail, fetchPlaybackTicket } from '../../api/resources'
import { isIsoDate } from '../../api/dates'
import { session } from '../../api/session'
import { ApiError } from '../../api/errors'
import { audioPlayer } from '../../audio/AudioPlayer'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import type { EnglishAttemptDetail } from '../../api/types'
import styles from '../shared/DetailPage.module.css'

function showAccuracy(attempt: EnglishAttemptDetail): boolean {
  return typeof attempt.accuracy === 'number'
}

export function EnglishDetailPage() {
  const params = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const date = params.date && isIsoDate(params.date) ? params.date : null
  const id = params.id ?? ''
  const [confirm, setConfirm] = useState<{ kind: 'record' | 'session'; attemptId?: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [playingId, setPlayingId] = useState<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ['english-detail', session.epoch, date, id],
    queryFn: ({ signal }) => fetchEnglishDetail(date!, id, signal),
    enabled: Boolean(date && id),
  })

  if (!date || !id) {
    return <Navigate to="/report" replace />
  }

  const reportPath = date === session.businessDate ? '/report' : `/report/${date}`

  async function playRecording(attempt: EnglishAttemptDetail) {
    if (!attempt.recordingMediaId) return
    setError(null)
    try {
      const ticket = await fetchPlaybackTicket(attempt.recordingMediaId)
      const url = ticket.url || ticket.audioUrl
      audioPlayer.playFromClick(`english-${attempt.id}`, url, attempt.durationSec ?? undefined)
      setPlayingId(attempt.id)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '这段录音暂时无法播放')
    }
  }

  async function onConfirm() {
    if (!confirm) return
    setError(null)
    try {
      if (confirm.kind === 'record' && confirm.attemptId) {
        audioPlayer.reset()
        await deleteEnglishRecording(confirm.attemptId)
        await detailQuery.refetch()
      } else {
        await deleteLearningRecord('english-session', id)
        await queryClient.invalidateQueries({ queryKey: ['report'] })
        navigate(reportPath, { replace: true })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '删除失败，请重试')
    } finally {
      setConfirm(null)
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link to={reportPath} className={styles.back}>
          返回日报
        </Link>
        <h1>英文跟读</h1>
      </header>
      {detailQuery.isLoading ? <p className={styles.status}>正在加载跟读详情…</p> : null}
      {detailQuery.isError ? (
        <section className={styles.card}>
          <p>{detailQuery.error instanceof ApiError ? detailQuery.error.message : '详情加载失败'}</p>
        </section>
      ) : null}
      {detailQuery.data ? (
        <>
          <section className={styles.card}>
            <h2>原句</h2>
            <p>{detailQuery.data.confirmedText}</p>
          </section>
          {detailQuery.data.targets.map((target) => (
            <section key={target.id} className={styles.card}>
              <h2>{target.text}</h2>
              {target.attempts.map((attempt) => (
                <div key={attempt.id}>
                  <p className={styles.muted}>识别：{attempt.recognizedText ?? '暂无识别结果'}</p>
                  <p>
                    {attempt.comparison.map((part) => (
                      <span key={`${attempt.id}-${part.target}`} className={part.match ? undefined : styles.wordMiss}>
                        {part.target}{' '}
                      </span>
                    ))}
                  </p>
                  {showAccuracy(attempt) ? (
                    <p>
                      准确度 {attempt.accuracy}
                      {typeof attempt.previousAccuracy === 'number'
                        ? ` · 分差 ${attempt.accuracy! - attempt.previousAccuracy}`
                        : ''}
                    </p>
                  ) : (
                    <p className={styles.muted}>本次没有可信分数。</p>
                  )}
                  {attempt.recordingMediaId && !attempt.recordingDeleted ? (
                    <div className={styles.actions}>
                      <button className={styles.secondary} type="button" onClick={() => void playRecording(attempt)}>
                        {playingId === attempt.id ? '正在播放' : `播放录音${attempt.durationSec ? ` ${attempt.durationSec} 秒` : ''}`}
                      </button>
                      <button
                        className={styles.danger}
                        type="button"
                        onClick={() => setConfirm({ kind: 'record', attemptId: attempt.id })}
                      >
                        删除这段录音
                      </button>
                    </div>
                  ) : (
                    <p className={styles.muted}>录音已删除或到期。</p>
                  )}
                </div>
              ))}
            </section>
          ))}
          <div className={styles.actions}>
            <button className={styles.danger} type="button" onClick={() => setConfirm({ kind: 'session' })}>
              删除这条学习记录
            </button>
          </div>
        </>
      ) : null}
      {error ? <p className={styles.stuck}>{error}</p> : null}
      {confirm ? (
        <ConfirmDialog
          title={confirm.kind === 'record' ? '删除录音' : '删除学习记录'}
          message={
            confirm.kind === 'record'
              ? '删除后仍保留评测结果，但无法再回听这段录音。确定删除吗？'
              : '删除后将无法再查看这次跟读详情。确定删除吗？'
          }
          confirmLabel="确认删除"
          danger
          onCancel={() => setConfirm(null)}
          onConfirm={() => void onConfirm()}
        />
      ) : null}
    </main>
  )
}
