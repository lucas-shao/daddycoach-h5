import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteLearningRecord, fetchMathDetail } from '../../api/resources'
import { isIsoDate } from '../../api/dates'
import { session } from '../../api/session'
import { ApiError } from '../../api/errors'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import styles from '../shared/DetailPage.module.css'

export function MathDetailPage() {
  const params = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const date = params.date && isIsoDate(params.date) ? params.date : null
  const id = params.id ?? ''
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ['math-detail', session.epoch, date, id],
    queryFn: ({ signal }) => fetchMathDetail(date!, id, signal),
    enabled: Boolean(date && id),
  })

  if (!date || !id) {
    return <Navigate to="/report" replace />
  }

  const reportPath = date === session.businessDate ? '/report' : `/report/${date}`

  async function onDelete() {
    setError(null)
    try {
      await deleteLearningRecord('math-session', id)
      await queryClient.invalidateQueries({ queryKey: ['report'] })
      navigate(reportPath, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '删除失败，请重试')
      setConfirmOpen(false)
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link to={reportPath} className={styles.back}>
          返回日报
        </Link>
        <h1>数学辅导</h1>
      </header>
      {detailQuery.isLoading ? <p className={styles.status}>正在加载辅导详情…</p> : null}
      {detailQuery.isError ? (
        <section className={styles.card}>
          <p>{detailQuery.error instanceof ApiError ? detailQuery.error.message : '详情加载失败'}</p>
        </section>
      ) : null}
      {detailQuery.data ? (
        <>
          <section className={styles.card}>
            <h2>原题</h2>
            <p>{detailQuery.data.questionText}</p>
            {detailQuery.data.stuckPoint ? <p className={styles.stuck}>卡点 {detailQuery.data.stuckPoint}</p> : null}
            <p className={styles.muted}>提示 {detailQuery.data.hintCount} 次</p>
          </section>
          <section className={styles.card}>
            <h2>已解锁解法</h2>
            {detailQuery.data.unlocked && detailQuery.data.solution ? (
              <>
                {detailQuery.data.solution.problemRestate ? <p>{detailQuery.data.solution.problemRestate}</p> : null}
                {detailQuery.data.solution.steps.map((step) => (
                  <p key={step.expression}>
                    {step.expression}
                    {step.reason ? ` · ${step.reason}` : ''}
                  </p>
                ))}
                {detailQuery.data.solution.finalAnswer ? (
                  <p>
                    答案 {detailQuery.data.solution.finalAnswer}
                    {detailQuery.data.solution.unit ?? ''}
                  </p>
                ) : null}
              </>
            ) : (
              <p className={styles.muted}>解法尚未解锁。</p>
            )}
          </section>
          <section className={styles.card}>
            <h2>变式练习</h2>
            {detailQuery.data.variants.length === 0 ? (
              <p className={styles.muted}>还没有变式练习结果。</p>
            ) : (
              detailQuery.data.variants.map((variant) => (
                <p key={variant.id}>
                  {variant.question}
                  <span className={styles.end}>
                    {variant.firstTryCorrect === true ? '首次独立答对' : variant.verdict === 'correct' ? '已答对' : '待完成'}
                  </span>
                </p>
              ))
            )}
          </section>
          <div className={styles.actions}>
            <button className={styles.danger} type="button" onClick={() => setConfirmOpen(true)}>
              删除这条学习记录
            </button>
          </div>
        </>
      ) : null}
      {error ? <p className={styles.stuck}>{error}</p> : null}
      {confirmOpen ? (
        <ConfirmDialog
          title="删除学习记录"
          message="删除后将无法再查看这道题的辅导过程。确定删除吗？"
          confirmLabel="确认删除"
          danger
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void onDelete()}
        />
      ) : null}
    </main>
  )
}
