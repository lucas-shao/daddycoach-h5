import type { DailyReport } from '../../api/types'
import {
  IconDance,
  IconEnglishDaily,
  IconJuggle,
  IconJumpRope,
  IconPiano,
  IconReading,
} from './icons'
import {
  buildTodayRecords,
  recordFallbackChar,
  resolveRecordIconKey,
  type RecordIconKey,
  type TodayRecordRow,
} from './todayRecords'
import styles from './ReportPage.module.css'

const ICON_SLOT_CLASS: Record<RecordIconKey, string | undefined> = {
  reading: styles.iconReading,
  english_daily: styles.iconEnglish,
  jump_rope: styles.iconRope,
  piano: styles.iconPiano,
  dance: styles.iconDance,
  juggle: styles.iconJuggle,
  fallback: styles.iconFallback,
}

function RecordIcon({ row }: { row: TodayRecordRow }) {
  const iconKey = resolveRecordIconKey({ kind: row.kind, code: row.code, name: row.name })
  return (
    <span
      className={`${styles.iconSlot} ${ICON_SLOT_CLASS[iconKey] ?? ''} ${row.completed ? '' : styles.iconSlotIncomplete}`}
      data-icon-slot={iconKey}
      aria-hidden="true"
    >
      {iconKey === 'reading' ? <IconReading /> : null}
      {iconKey === 'english_daily' ? <IconEnglishDaily /> : null}
      {iconKey === 'jump_rope' ? <IconJumpRope /> : null}
      {iconKey === 'piano' ? <IconPiano /> : null}
      {iconKey === 'dance' ? <IconDance /> : null}
      {iconKey === 'juggle' ? <IconJuggle /> : null}
      {iconKey === 'fallback' ? <span className={styles.iconFallbackChar}>{recordFallbackChar(row.name)}</span> : null}
    </span>
  )
}

function RecordRow({ row, last }: { row: TodayRecordRow; last: boolean }) {
  return (
    <div
      className={`${styles.recordRow} ${last ? styles.recordRowLast : ''}`}
      data-record-row={row.completed ? 'completed' : 'incomplete'}
    >
      <RecordIcon row={row} />
      <div className={styles.recordMain}>
        <span className={`${styles.recordName} ${row.completed ? '' : styles.recordNameIncomplete}`}>{row.name}</span>
        {row.completed && row.result ? <span className={styles.recordValue}>{row.result}</span> : null}
        {row.completed && row.newPb ? <span className={styles.badgeRecord}>★ 新纪录</span> : null}
        {row.completed && row.deltaLabel ? <span className={styles.badgeDelta}>{row.deltaLabel}</span> : null}
        {!row.completed && row.incompleteNote ? <span className={styles.incompleteNote}>{row.incompleteNote}</span> : null}
      </div>
      <span className={`${styles.recordTime} ${row.completed ? '' : styles.recordTimeIncomplete}`}>
        {row.completed ? row.time : '未完成'}
      </span>
    </div>
  )
}

function RecordGroup({
  rows,
  header,
  extraCount,
  divided,
}: {
  rows: TodayRecordRow[]
  header?: 'plan' | 'extra'
  extraCount?: number
  divided?: boolean
}) {
  if (rows.length === 0) return null
  return (
    <div className={divided ? styles.recordGroupDivided : styles.recordGroup}>
      {header === 'plan' ? <p className={styles.groupTitle}>今日计划</p> : null}
      {header === 'extra' ? (
        <div className={styles.groupTitleRow}>
          <p className={styles.groupTitle}>额外加练</p>
          <span className={styles.groupCount}>{extraCount} 项</span>
        </div>
      ) : null}
      {rows.map((row, index) => (
        <RecordRow key={row.id} row={row} last={index === rows.length - 1} />
      ))}
    </div>
  )
}

export function TodayRecordsCard({ report }: { report: DailyReport }) {
  const view = buildTodayRecords(report)
  const pillClass =
    view.pill?.tone === 'done' ? styles.pillDone : view.pill?.tone === 'extra' ? styles.pillExtra : styles.pillPartial

  return (
    <section className={`${styles.card} ${styles.recordsCard}`} aria-label="今日记录">
      <div className={styles.recordsHead}>
        <h2 className={styles.recordsTitle}>今日记录</h2>
        {view.pill ? <span className={`${styles.recordsPill} ${pillClass}`}>{view.pill.text}</span> : null}
      </div>
      {view.detailsUnavailable ? <p className={styles.detailsUnavailable}>计划明细暂不可用</p> : null}
      {view.empty ? (
        <p className={styles.recordsEmpty}>这一天还没有打卡记录</p>
      ) : (
        <>
          {view.planRows.length > 0 ? (
            <RecordGroup rows={view.planRows} header={view.showPlanHeader ? 'plan' : undefined} />
          ) : null}
          {view.extraRows.length > 0 ? (
            <RecordGroup
              rows={view.extraRows}
              header={view.showExtraHeader ? 'extra' : undefined}
              extraCount={view.extraCount}
              divided={view.showExtraHeader}
            />
          ) : null}
        </>
      )}
    </section>
  )
}
