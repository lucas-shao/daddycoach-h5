import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchWeeklyPlan } from '../../api/resources'
import { formatDateLabel, isIsoDate, mondayOfWeek, weekdayLabel } from '../../api/dates'
import { session } from '../../api/session'
import { ApiError } from '../../api/errors'
import type { WeeklyPlanDay, WeeklyPlanItem } from '../../api/types'
import { isLearningActivity, isLearningEnabled } from '../../app/featureFlags'
import styles from '../shared/DetailPage.module.css'

function itemStatus(item: WeeklyPlanItem): string {
  if (item.locked && item.status !== 'completed') return '已锁定'
  if (item.status === 'completed') return '已完成'
  return '待完成'
}

function dayKind(day: WeeklyPlanDay): string {
  if (day.isRestDay) return '休息日'
  if (day.items.length === 0) return '未排期'
  return `${day.items.filter((item) => item.status === 'completed').length}/${day.items.length} 项`
}

export function WeekPlanPage() {
  const params = useParams()
  const navigate = useNavigate()
  const date = params.date && isIsoDate(params.date) ? params.date : null
  const weekStart = date ? mondayOfWeek(date) : null

  const planQuery = useQuery({
    queryKey: ['weekly-plan', session.epoch, weekStart],
    queryFn: ({ signal }) => fetchWeeklyPlan(weekStart!, signal),
    enabled: Boolean(weekStart),
  })

  if (!date) {
    return <Navigate to="/report" replace />
  }

  const reportPath = date === session.businessDate ? '/report' : `/report/${date}`

  if (planQuery.isLoading) {
    return (
      <main className={styles.page}>
        <p className={styles.status}>正在加载本周计划…</p>
      </main>
    )
  }

  if (planQuery.isError) {
    const message = planQuery.error instanceof ApiError ? planQuery.error.message : '本周计划加载失败'
    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <Link to={reportPath} className={styles.back}>
            返回日报
          </Link>
          <h1>本周计划</h1>
        </header>
        <section className={styles.card}>
          <p>{message}</p>
        </section>
      </main>
    )
  }

  const plan = planQuery.data
  const visibleDays = plan?.days.map((day) => ({
    ...day,
    items: isLearningEnabled() ? day.items : day.items.filter((item) => !isLearningActivity(item)),
  }))
  const items = visibleDays?.flatMap((day) => day.items) ?? []
  const done = items.filter((item) => item.status === 'completed').length

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link to={reportPath} className={styles.back}>
          返回日报
        </Link>
        <h1>本周计划</h1>
      </header>
      <section className={styles.card}>
        <h2>
          {plan ? `${formatDateLabel(plan.weekStart)} – ${formatDateLabel(plan.weekEnd)}` : '本周计划'}
        </h2>
        <p className={styles.muted}>
          本周进度 {done}/{items.length} 项
          {plan?.status ? ` · ${plan.status === 'saved' ? '已保存' : '已归档'}` : ' · 尚未排期'}
        </p>
      </section>
      {visibleDays?.map((day) => (
        <button
          key={day.businessDate}
          className={styles.day}
          type="button"
          onClick={() => navigate(day.businessDate === session.businessDate ? '/report' : `/report/${day.businessDate}`)}
        >
          <div className={styles.row}>
            <b>
              {formatDateLabel(day.businessDate)} · 周{weekdayLabel(day.businessDate)}
            </b>
            <span className={styles.end}>{dayKind(day)}</span>
          </div>
          {day.isRestDay ? <p className={styles.muted}>这一天休息，不安排打卡。</p> : null}
          {!day.isRestDay && day.items.length === 0 ? <p className={styles.muted}>这一天还没有排期。</p> : null}
          {day.items.map((item) => (
            <div key={item.id} className={styles.item}>
              <span className={`${styles.tag} ${item.requirementType === 'MANDATORY' ? styles.must : styles.choice}`}>
                {item.requirementType === 'MANDATORY' ? '必打卡' : '选择池'}
              </span>
              <span>{item.name}</span>
              <span className={styles.end}>{itemStatus(item)}</span>
            </div>
          ))}
        </button>
      ))}
    </main>
  )
}
