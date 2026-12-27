import type { DailyReport, IncompleteReason, InterestItem, PlanItemView } from '../../api/types'

export type RecordIconKey = 'reading' | 'english_daily' | 'jump_rope' | 'piano' | 'dance' | 'juggle' | 'fallback'

export type TodayRecordRow = {
  id: string
  name: string
  result: string
  time: string
  completed: boolean
  newPb: boolean
  deltaLabel: string | null
  kind: string
  code?: string
  incompleteNote: string | null
}

export type TodayRecordsPill = {
  tone: 'done' | 'partial' | 'extra'
  text: string
}

export type TodayRecordsView = {
  pill: TodayRecordsPill | null
  showPlanHeader: boolean
  showExtraHeader: boolean
  extraCount: number
  planRows: TodayRecordRow[]
  extraRows: TodayRecordRow[]
  empty: boolean
  detailsUnavailable: boolean
}

const ICON_ALIASES: Record<Exclude<RecordIconKey, 'fallback'>, string[]> = {
  reading: ['reading', '阅读'],
  english_daily: ['english_daily', 'english', '英语', '英文'],
  jump_rope: ['jump_rope', 'skip_rope', 'rope', '跳绳'],
  piano: ['piano', '钢琴'],
  dance: ['dance', '舞蹈'],
  juggle: ['juggle', 'juggling', 'football', 'soccer', '颠球', '足球'],
}

function token(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? ''
}

function isCustomIdentity(kind: string, code: string): boolean {
  return code === 'custom' || code.startsWith('custom-') || kind === 'custom'
}

export function resolveRecordIconKey(input: {
  kind?: string | null
  code?: string | null
  name?: string | null
}): RecordIconKey {
  const kind = token(input.kind)
  const code = token(input.code)
  const name = input.name?.trim() ?? ''

  if (isCustomIdentity(kind, code)) {
    return 'fallback'
  }

  for (const [key, aliases] of Object.entries(ICON_ALIASES) as Array<[Exclude<RecordIconKey, 'fallback'>, string[]]>) {
    if (aliases.includes(kind) || aliases.includes(code)) return key
  }

  if (name === '英语' || name === '英文') return 'english_daily'
  if (name === '阅读') return 'reading'
  if (name.includes('钢琴')) return 'piano'
  if (name.includes('跳绳')) return 'jump_rope'
  if (name.includes('舞蹈')) return 'dance'
  if (name.includes('颠球') || name.includes('足球')) return 'juggle'

  return 'fallback'
}

export function recordFallbackChar(name: string): string {
  const trimmed = name.trim()
  return trimmed ? Array.from(trimmed)[0]! : '项'
}

function canonicalKey(input: { kind?: string | null; code?: string | null; name?: string | null }): string | null {
  const icon = resolveRecordIconKey(input)
  if (icon !== 'fallback') return icon
  const name = input.name?.trim()
  return name ? `name:${name}` : null
}

function compareClock(left: string, right: string): number {
  if (!left && !right) return 0
  if (!left) return 1
  if (!right) return -1
  return left.localeCompare(right)
}

function reasonNoteForItem(itemName: string, reasons: IncompleteReason[]): string | null {
  const match = reasons.find((reason) => {
    const names = reason.itemName.split(/[、,，]/).map((part) => part.trim())
    return names.includes(itemName) || reason.itemName.includes(itemName)
  })
  if (!match || match.contentDeleted) return null
  const parts = [match.reasonTagLabel, match.transcriptText].filter((part): part is string => Boolean(part?.trim()))
  return parts.length > 0 ? parts.join(' · ') : match.statusLabel || null
}

function interestMatchesPlan(planItem: PlanItemView, interest: InterestItem): boolean {
  if (interest.planned === false) return false
  if (planItem.id && interest.id && planItem.id === interest.id) return true
  const planCustom = isCustomIdentity('', token(planItem.code))
  const interestCustom = isCustomIdentity(token(interest.kind), token(interest.code))
  if (planCustom || interestCustom) {
    return planItem.name.trim() === interest.name.trim()
  }
  const planKey = canonicalKey({ code: planItem.code, name: planItem.name })
  const interestKey = canonicalKey({ kind: interest.kind, code: interest.code, name: interest.name })
  if (planKey && interestKey && planKey === interestKey) return true
  return planItem.name.trim() === interest.name.trim()
}

function rowFromInterest(
  interest: InterestItem,
  extras: { id?: string; name?: string; completed?: boolean; incompleteNote?: string | null } = {},
): TodayRecordRow {
  return {
    id: extras.id ?? interest.id,
    name: extras.name ?? interest.name,
    result: interest.result,
    time: interest.time,
    completed: extras.completed ?? true,
    newPb: interest.newPb,
    deltaLabel: interest.deltaLabel,
    kind: interest.kind,
    code: interest.code,
    incompleteNote: extras.incompleteNote ?? null,
  }
}

function incompletePlanRow(item: PlanItemView, reasons: IncompleteReason[]): TodayRecordRow {
  return {
    id: item.id,
    name: item.name,
    result: '',
    time: '',
    completed: false,
    newPb: false,
    deltaLabel: null,
    kind: '',
    code: item.code,
    incompleteNote: reasonNoteForItem(item.name, reasons),
  }
}

function completedPlanRowWithoutRecord(item: PlanItemView): TodayRecordRow {
  return {
    id: item.id,
    name: item.name,
    result: '',
    time: '',
    completed: true,
    newPb: false,
    deltaLabel: null,
    kind: '',
    code: item.code,
    incompleteNote: null,
  }
}

function sortCompleted(rows: TodayRecordRow[]): TodayRecordRow[] {
  return [...rows].sort((left, right) => compareClock(left.time, right.time) || left.name.localeCompare(right.name, 'zh'))
}

export function headerPill(report: DailyReport, extraCount: number, hasRecords: boolean): TodayRecordsPill | null {
  if (report.planTotal > 0 && report.planDone >= report.planTotal) {
    return { tone: 'done', text: `✓ 计划 ${report.planDone}/${report.planTotal}` }
  }
  if (report.planTotal > 0 && report.planDone < report.planTotal) {
    return { tone: 'partial', text: `计划 ${report.planDone}/${report.planTotal}` }
  }
  if (report.planTotal === 0 && extraCount > 0) {
    return { tone: 'extra', text: `额外加练 ${extraCount} 项` }
  }
  if (report.planTotal === 0 && hasRecords) {
    return { tone: 'extra', text: `额外加练 ${extraCount || report.interests.length} 项` }
  }
  return null
}

export function buildTodayRecords(report: DailyReport): TodayRecordsView {
  const detailsUnavailable = !report.plan.detailsAvailable
  const interests = [...report.interests]
  const hasPlanItems = report.plan.items.length > 0

  if (!hasPlanItems) {
    const extraRows = sortCompleted(interests.map((item) => rowFromInterest(item)))
    const empty = extraRows.length === 0 && report.planTotal === 0
    return {
      pill: empty ? null : headerPill(report, extraRows.length, extraRows.length > 0),
      showPlanHeader: false,
      showExtraHeader: false,
      extraCount: extraRows.length,
      planRows: report.planTotal > 0 ? extraRows : [],
      extraRows: report.planTotal > 0 ? [] : extraRows,
      empty,
      detailsUnavailable,
    }
  }

  const remaining = [...interests].sort((left, right) => compareClock(left.time, right.time))
  const used = new Set<string>()
  const completedPlan: TodayRecordRow[] = []
  const incompletePlan: TodayRecordRow[] = []

  for (const item of report.plan.items) {
    const flagged = remaining.find((interest) => interest.planned === true && interestMatchesPlan(item, interest) && !used.has(interest.id))
    const match =
      flagged ??
      remaining.find((interest) => interest.planned !== false && interestMatchesPlan(item, interest) && !used.has(interest.id))
    if (match) {
      used.add(match.id)
      completedPlan.push(
        rowFromInterest(match, {
          id: item.id,
          name: item.name,
          completed: true,
        }),
      )
      continue
    }
    if (item.status === 'completed') {
      completedPlan.push(completedPlanRowWithoutRecord(item))
      continue
    }
    incompletePlan.push(incompletePlanRow(item, report.incompleteReasons))
  }

  const extraRows = sortCompleted(
    remaining.filter((interest) => !used.has(interest.id)).map((interest) => rowFromInterest(interest)),
  )
  const planRows = [...sortCompleted(completedPlan), ...incompletePlan]
  const bothGroups = planRows.length > 0 && extraRows.length > 0
  const empty = planRows.length === 0 && extraRows.length === 0 && report.planTotal === 0

  return {
    pill: empty ? null : headerPill(report, extraRows.length, planRows.length + extraRows.length > 0),
    showPlanHeader: bothGroups,
    showExtraHeader: bothGroups,
    extraCount: extraRows.length,
    planRows,
    extraRows,
    empty,
    detailsUnavailable,
  }
}
