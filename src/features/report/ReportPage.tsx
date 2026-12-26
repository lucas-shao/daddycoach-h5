import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchReport } from '../../api/resources'
import { addCalendarDays, formatSyncLabel, isIsoDate } from '../../api/dates'
import { session } from '../../api/session'
import { resolveDadAvatar } from '../../api/validate'
import { useSession } from '../../app/useSession'
import { ApiError } from '../../api/errors'
import { isLearningEnabled } from '../../app/featureFlags'
import { NoteEditor } from '../note/NoteEditor'
import { VoiceBar } from './VoiceBar'
import {
  IconBulb,
  IconChevronLeft,
  IconChevronRight,
  IconEnglish,
  IconEnglishDaily,
  IconGear,
  IconJumpRope,
  IconMail,
  IconMath,
  IconMic,
  IconPiano,
  IconReading,
  IconTrophy,
} from './icons'
import styles from './ReportPage.module.css'
import type { DailyReport, InterestItem, PlanItemView } from '../../api/types'

export function ReportPage() {
  const params = useParams()
  const navigate = useNavigate()
  const current = useSession()
  const businessDate = current.businessDate
  const rawDate = params.date
  const invalidDate = Boolean(rawDate && !isIsoDate(rawDate))
  const date = rawDate && isIsoDate(rawDate) ? rawDate : businessDate
  const [editorOpen, setEditorOpen] = useState(false)
  const [openPanel, setOpenPanel] = useState<{ date: string; kind: 'math' | 'english' } | null>(null)
  const historical = Boolean(date && businessDate && date !== businessDate)
  const learningEnabled = isLearningEnabled()
  const mathOpen = learningEnabled && openPanel?.date === date && openPanel.kind === 'math'
  const englishOpen = learningEnabled && openPanel?.date === date && openPanel.kind === 'english'

  const reportQuery = useQuery({
    queryKey: ['report', session.epoch, date],
    queryFn: ({ signal }) => fetchReport(date!, signal),
    enabled: Boolean(date) && !invalidDate,
  })

  const todayDate = current.businessDate
  const targetDate = current.tomorrow

  function go(next: string) {
    if (!businessDate) return
    if (next === businessDate) navigate('/report')
    else navigate(`/report/${next}`)
  }

  if (invalidDate) {
    return <Navigate to="/report" replace />
  }

  if (!date) {
    return <StatusScreen text="正在准备日报…" />
  }

  if (reportQuery.isLoading || (reportQuery.isFetching && !reportQuery.data)) {
    return (
      <Shell avatar={resolveDadAvatar(current.family)} syncedAt={null}>
        <StatusScreen text="正在加载日报…" />
      </Shell>
    )
  }

  if (reportQuery.isError) {
    const notFound = reportQuery.error instanceof ApiError && reportQuery.error.status === 404
    const message =
      reportQuery.error instanceof ApiError ? reportQuery.error.message : '网络异常，请重试'
    return (
      <Shell avatar={resolveDadAvatar(current.family)} syncedAt={null}>
        <section className={styles.card}>
          <h2>{notFound ? '这一天还没有日报' : '日报加载失败'}</h2>
          <p>{notFound ? '可以换一天看看，或稍后再来。' : message}</p>
          {notFound ? null : (
            <button className={styles.retry} type="button" onClick={() => void reportQuery.refetch()}>
              再试一次
            </button>
          )}
        </section>
      </Shell>
    )
  }

  const report = reportQuery.data
  if (!report || report.date !== date) {
    return (
      <Shell avatar={resolveDadAvatar(current.family)} syncedAt={null}>
        <StatusScreen text="正在加载日报…" />
      </Shell>
    )
  }

  const nextDisabled = Boolean(businessDate && date >= businessDate)
  const noteTarget = report.tomorrow || targetDate

  const checkInCard = (
    <section className={`${styles.card} ${styles.summary}`}>
      <h2>
        {report.dateLabel} · {report.checkInLabel}
        <span className={styles.dateNav}>
          <button type="button" aria-label="前一天" onClick={() => go(addCalendarDays(date, -1))}>
            <IconChevronLeft />
          </button>
          <button
            type="button"
            aria-label="后一天"
            disabled={nextDisabled}
            onClick={() => go(addCalendarDays(date, 1))}
          >
            <IconChevronRight />
          </button>
        </span>
      </h2>
      <div className={styles.stats}>
        <div>
          完成时间
          <b>{report.completedAt ?? '—'}</b>
        </div>
        <div>
          连续打卡
          <b>{report.streakDays} 天</b>
        </div>
        <div>
          今日计划
          <b>
            {report.planDone}/{report.planTotal}
          </b>
        </div>
      </div>
      {learningEnabled ? null : <PlanItems report={report} />}
    </section>
  )

  const reasonCards =
    report.incompleteReasons.length === 0 ? (
      <section className={`${styles.card} ${styles.voice}`}>
        <h2 className={styles.orange}>
          <IconMic /> 她想告诉你
        </h2>
        <p className={styles.muted}>今天没有新的说明。</p>
      </section>
    ) : (
      report.incompleteReasons.map((reason) => (
        <section key={reason.id} className={`${styles.card} ${styles.voice}`}>
          <h2 className={styles.orange}>
            <IconMic /> 她想告诉你 <span className={`${styles.tag} ${styles.mint}`}>{reason.statusLabel}</span>
          </h2>
          <p className={styles.mutedSmall}>
            {reason.time} · {reason.itemName} · 已说明原因
          </p>
          {reason.contentDeleted ? (
            <p className={styles.muted}>说明内容已到期或删除。</p>
          ) : (
            <>
              {reason.reasonTagLabel &&
              reason.statusLabel !== reason.reasonTagLabel &&
              reason.reasonTagLabel !== '已说明原因' ? (
                <p className={styles.muted}>{reason.reasonTagLabel}</p>
              ) : null}
              {reason.transcriptText ? (
                <p className={styles.quote}>“{reason.transcriptText}”</p>
              ) : null}
            </>
          )}
          <div className={styles.voiceRow}>
            {reason.hasVoice ? (
              <VoiceBar resourceId={reason.id} durationSec={reason.durationSec ?? 0} waveform={reason.waveform} />
            ) : null}
            <button className={styles.reply} type="button" onClick={() => setEditorOpen(true)}>
              <IconMail /> 回应她
            </button>
          </div>
        </section>
      ))
    )

  const weekPlanCard = (
    <section className={styles.card}>
      <button className={styles.detailHead} type="button" onClick={() => navigate(`/report/${date}/week`)}>
        <h2>本周计划</h2>
        <small className={styles.end}>
          截至今天 {report.plan.weekDone}/{report.plan.weekTotal} 项 <IconChevronRight />
        </small>
      </button>
      <div className={styles.days}>
        {report.weekDays.map((day) => (
          <button
            key={day.date}
            type="button"
            className={day.selected ? styles.today : undefined}
            onClick={() => go(day.date)}
          >
            {day.weekdayLabel}
            <b>{day.dayOfMonth}</b>
          </button>
        ))}
      </div>
      {learningEnabled ? <PlanItems report={report} /> : null}
    </section>
  )

  const interestsCard = (
    <section className={styles.card}>
      <h2>
        兴趣与运动
        {report.interests.some((item) => item.newPb) ? (
          <span className={`${styles.tag} ${styles.warm} ${styles.end}`}>
            <IconTrophy /> 新 PB
          </span>
        ) : null}
      </h2>
      {report.interests.length === 0 ? (
        <p className={styles.muted}>今天还没有兴趣或运动记录。</p>
      ) : (
        report.interests.map((item) => (
          <p key={item.id} className={styles.row}>
            <InterestIcon kind={item.kind} />
            {item.name} {item.result}
            {item.newPb ? (
              <span className={`${styles.tag} ${styles.warm}`}>{item.deltaLabel ?? '新 PB'}</span>
            ) : item.deltaLabel ? (
              <b className={styles.delta}>{item.deltaLabel}</b>
            ) : null}
            <small className={styles.end}>{item.time}</small>
          </p>
        ))
      )}
    </section>
  )

  const learningCards =
    learningEnabled && report.math ? (
      <section className={`${styles.card} ${styles.detail}`}>
        <button
          className={styles.detailHead}
          type="button"
          onClick={() =>
            setOpenPanel((currentPanel) =>
              currentPanel?.date === date && currentPanel.kind === 'math' ? null : { date, kind: 'math' },
            )
          }
        >
          <h2>
            <IconMath /> 数学与今日挑战
          </h2>
          <IconChevronRight />
        </button>
        <p>
          辅导 {report.math.tutoringCount} 题 · 即时变式首次独立答对 {report.math.variantFirstTry ?? '暂无练习结果'}
        </p>
        {report.math.stuckPoint ? <p className={styles.stuck}>卡点 {report.math.stuckPoint}</p> : null}
        <p className={styles.line}>
          今日挑战 {report.math.challengeDone}/{report.math.challengeTotal} · 首次答对 {report.math.firstTryCorrect} 题 ·
          新攻克 {report.math.newlyMastered} 题
        </p>
        {report.math.masteredHint ? <p className={styles.greenText}>{report.math.masteredHint}</p> : null}
        {mathOpen ? (
          <div className={styles.line}>
            {report.math.detail ? <p>{report.math.detail}</p> : null}
            {report.math.sessions.length === 0 ? (
              <p className={styles.muted}>今天还没有可查看的辅导记录。</p>
            ) : (
              report.math.sessions.map((item) => (
                <button
                  key={item.id}
                  className={styles.sessionLink}
                  type="button"
                  onClick={() => navigate(`/report/${date}/math/${item.id}`)}
                >
                  {item.title}
                  <IconChevronRight />
                </button>
              ))
            )}
          </div>
        ) : null}
      </section>
    ) : null

  const englishCards =
    learningEnabled && report.english ? (
      <section className={`${styles.card} ${styles.detail}`}>
        <button
          className={styles.detailHead}
          type="button"
          onClick={() =>
            setOpenPanel((currentPanel) =>
              currentPanel?.date === date && currentPanel.kind === 'english' ? null : { date, kind: 'english' },
            )
          }
        >
          <h2>
            <IconEnglish /> 英文跟读
          </h2>
          <IconChevronRight />
        </button>
        <p>
          完成 {report.english.sentenceCount} 句跟读
          {report.english.retryWords.length > 0 ? (
            <>
              ，重读了 <b>{report.english.retryWords[0]}</b>
              {report.english.retryWords[1] ? (
                <>
                  {' '}
                  和 <b>{report.english.retryWords[1]}</b>
                </>
              ) : null}
              。
            </>
          ) : (
            '。'
          )}
        </p>
        {englishOpen ? (
          <div className={styles.line}>
            {report.english.detail ? <p>{report.english.detail}</p> : null}
            {report.english.sessions.length === 0 ? (
              <p className={styles.muted}>今天还没有可查看的跟读记录。</p>
            ) : (
              report.english.sessions.map((item) => (
                <button
                  key={item.id}
                  className={styles.sessionLink}
                  type="button"
                  onClick={() => navigate(`/report/${date}/english/${item.id}`)}
                >
                  {item.title}
                  <IconChevronRight />
                </button>
              ))
            )}
          </div>
        ) : null}
      </section>
    ) : null

  const focusCard =
    report.focusTips.length > 0 ? (
      <section className={styles.card}>
        <h2 className={styles.orange}>
          <IconBulb /> 今日关注
        </h2>
        <ul className={styles.focus}>
          {report.focusTips.slice(0, 2).map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>
    ) : (
      <section className={styles.card}>
        <h2 className={styles.orange}>
          <IconBulb /> 今日关注
        </h2>
        <p className={styles.muted}>今天暂无额外关注建议。</p>
      </section>
    )

  return (
    <div className={styles.page}>
      <Shell avatar={resolveDadAvatar(current.family)} syncedAt={report.syncedAt}>
        {historical ? (
          <section className={styles.card}>
            <p className={styles.muted}>正在查看历史日报，这一天的内容只读。留言可以发给今天或明天的她。</p>
          </section>
        ) : null}
        {report.aiNotice ? (
          <section className={styles.card}>
            <p className={styles.muted}>{report.aiNotice}</p>
          </section>
        ) : null}
        {checkInCard}
        {reasonCards}
        {learningEnabled ? (
          <>
            {weekPlanCard}
            {interestsCard}
            {learningCards}
            {englishCards}
          </>
        ) : (
          <>
            {interestsCard}
            {weekPlanCard}
          </>
        )}
        {focusCard}
      </Shell>
      {noteTarget && todayDate ? (
        <NoteEditor
          todayDate={todayDate}
          tomorrowDate={noteTarget}
          expanded={editorOpen}
          onExpandedChange={setEditorOpen}
          whisperEnabled={current.capabilities.dadNoteTranscriptionAvailable}
        />
      ) : null}
    </div>
  )
}

function InterestIcon({ kind }: { kind: InterestItem['kind'] }) {
  if (kind === 'piano') return <IconPiano />
  if (kind === 'jump_rope') return <IconJumpRope />
  if (kind === 'english_daily') return <IconEnglishDaily />
  if (kind === 'reading') return <IconReading />
  return null
}

function planItemStatusLabel(item: PlanItemView): string {
  if (item.status === 'completed') return '已完成'
  if (item.status === 'locked' || item.locked) return '已锁定'
  return '待完成'
}

function PlanItems({ report }: { report: DailyReport }) {
  if (!report.plan.detailsAvailable) {
    return <p className={styles.muted}>计划明细暂不可用</p>
  }
  if (report.plan.items.length === 0) {
    return null
  }
  return (
    <>
      <p className={styles.muted}>
        已完成 {report.planDone}/{report.planTotal} 项
      </p>
      {report.plan.items.map((item) => (
        <p key={item.id} className={styles.row}>
          {item.name}
          <b className={styles.end}>{planItemStatusLabel(item)}</b>
        </p>
      ))}
    </>
  )
}

function Shell({
  avatar,
  syncedAt,
  children,
}: {
  avatar: string
  syncedAt: string | null
  children: ReactNode
}) {
  return (
    <>
      <header className={styles.header}>
        <img src={avatar} alt="" width={36} height={36} />
        <b>daddycoach.me</b>
        <small>{syncedAt ? formatSyncLabel(syncedAt) : ''}</small>
        <Link to="/settings" className={styles.settings} aria-label="设置">
          <IconGear />
        </Link>
      </header>
      <main className={styles.main}>{children}</main>
    </>
  )
}

function StatusScreen({ text }: { text: string }) {
  return (
    <p className={styles.status} aria-live="polite">
      {text}
    </p>
  )
}
