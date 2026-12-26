import { addCalendarDays, formatClock, formatDateLabel, mondayOfWeek, weekdayLabel } from './dates'
import { filterLearningCopy, filterLearningNames, isLearningActivity, isLearningEnabled } from '../app/featureFlags'
import type {
  DailyReport,
  DadNote,
  DadNoteDto,
  FamilyConfig,
  FamilySettings,
  PlaybackTicket,
  ReportDto,
  WeeklyPlan,
} from './types'
import { DEFAULT_DAD_AVATAR } from './types'

const CHECK_IN_LABEL: Record<string, string> = {
  checked_in: '今天已打卡',
  completed: '今天已打卡',
  incomplete: '今天未完成',
  pending: '今天未完成',
  partial: '今天未完成',
  explained: '今天已说明',
  rest: '今天休息',
  unscheduled: '还没有安排',
  unplanned: '还没有安排',
}

export function aiNoticeFromReport(report: ReportDto): string | null {
  if (report.ai?.status === 'degraded') {
    if (report.aiService.status === 'login_required') return 'AI 服务需要重新登录'
    if (report.aiService.status === 'quota_reached') return 'AI 订阅已达限额，请稍后再试'
    return 'AI 服务暂不可用'
  }
  if (report.aiService.status === 'login_required') return 'AI 服务需要重新登录'
  if (report.aiService.status === 'quota_reached') return 'AI 订阅已达限额，请稍后再试'
  if (report.aiService.status === 'unavailable') return 'AI 服务暂不可用'
  return null
}

export function adaptFamilySettings(settings: FamilySettings, avatarUrl: string | null): FamilyConfig {
  return {
    dadAvatarUrl: avatarUrl,
    childNickname: null,
    settingsVersion: settings.settingsVersion,
    dadNoteTranscriptionAvailable: settings.features.dadNoteTranscriptionAvailable,
  }
}

export function defaultAvatarUrl(): string {
  return DEFAULT_DAD_AVATAR
}

function normalizeCheckInStatus(status: string): DailyReport['checkInStatus'] {
  if (status === 'completed' || status === 'checked_in') return 'checked_in'
  if (status === 'rest') return 'rest'
  if (status === 'unscheduled' || status === 'unplanned') return 'unscheduled'
  return 'incomplete'
}

function displayClock(value: string | null | undefined): string | null {
  if (!value) return null
  if (/^\d{2}:\d{2}$/.test(value)) return value
  const clock = formatClock(value)
  return clock || value
}

const KIND_BY_IDENTITY: Record<string, DailyReport['interests'][number]['kind']> = {
  piano: 'piano',
  rope: 'jump_rope',
  jump_rope: 'jump_rope',
  english_daily: 'english_daily',
  reading: 'reading',
}

function identityToken(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? ''
}

function isCustomIdentity(item: ReportDto['activitySummary'][number]): boolean {
  const code = identityToken(item.code)
  const kind = identityToken(item.kind)
  return code === 'custom' || code.startsWith('custom-') || kind === 'custom'
}

export function resolveActivityKind(
  item: ReportDto['activitySummary'][number],
): DailyReport['interests'][number]['kind'] {
  if (isCustomIdentity(item)) return 'other'

  const code = identityToken(item.code)
  if (code && KIND_BY_IDENTITY[code]) return KIND_BY_IDENTITY[code]

  const iconKey = identityToken(item.iconKey ?? item.icon_key)
  if (iconKey && KIND_BY_IDENTITY[iconKey]) return KIND_BY_IDENTITY[iconKey]

  if (
    item.kind === 'piano' ||
    item.kind === 'jump_rope' ||
    item.kind === 'english_daily' ||
    item.kind === 'reading' ||
    item.kind === 'other'
  ) {
    return item.kind
  }

  const name = item.name.trim()
  if (name === '英语') return 'english_daily'
  if (name === '阅读') return 'reading'
  if (name.includes('钢琴')) return 'piano'
  if (name.includes('跳绳')) return 'jump_rope'
  return 'other'
}

function activityResult(item: ReportDto['activitySummary'][number]): string {
  if (item.result?.trim()) return item.result
  if (item.value == null || item.value === '') return ''
  return item.unit ? `${item.value} ${item.unit}` : String(item.value)
}

function formatRate(value: string | number | null | undefined): string | null {
  if (value == null || value === '') return null
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    return `${Math.round(value * 100)}%`
  }
  return value
}

function attentionText(item: ReportDto['attentionItems'][number]): string | null {
  if (typeof item === 'string') return item.trim() || null
  if (item && typeof item === 'object' && typeof item.text === 'string') return item.text.trim() || null
  return null
}

function pbLabel(event: ReportDto['pbEvents'][number]): string | null {
  if (event.label?.trim()) return event.label.trim()
  if (typeof event.delta === 'number') return `比上次多 ${event.delta}`
  return event.name?.trim() || null
}

function activityNumericValue(item: ReportDto['activitySummary'][number]): number | null {
  if (typeof item.value === 'number' && Number.isFinite(item.value)) return item.value
  if (typeof item.value === 'string' && item.value.trim() !== '') {
    const parsed = Number(item.value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function takeRecordPbEvent(
  item: ReportDto['activitySummary'][number],
  itemId: string,
  events: ReportDto['pbEvents'],
  used: Set<number>,
): ReportDto['pbEvents'][number] | null {
  const unused = events
    .map((event, index) => ({ event, index }))
    .filter(({ index, event }) => !used.has(index) && Boolean(pbLabel(event)))

  const byRecord = unused.find(({ event }) => {
    if (event.recordId && item.id && event.recordId === item.id) return true
    if (event.activityId && (event.activityId === item.id || event.activityId === itemId)) return true
    return false
  })
  if (byRecord) {
    used.add(byRecord.index)
    return byRecord.event
  }

  const value = activityNumericValue(item)
  if (value == null) return null
  const byValue = unused.filter(({ event }) => event.name === item.name && event.newValue === value)
  if (byValue.length !== 1) return null
  used.add(byValue[0]!.index)
  return byValue[0]!.event
}

function interestBreakthrough(
  item: ReportDto['activitySummary'][number],
  itemId: string,
  events: ReportDto['pbEvents'],
  used: Set<number>,
): { newPb: boolean; deltaLabel: string | null } {
  if (item.isBreakthrough !== true) {
    return { newPb: false, deltaLabel: null }
  }
  const event = takeRecordPbEvent(item, itemId, events, used)
  const deltaLabel =
    (event ? pbLabel(event) : null) ?? (item.delta != null ? `比上次多 ${item.delta}` : null)
  return { newPb: true, deltaLabel }
}

export function sameOriginMediaUrl(ticket: Pick<PlaybackTicket, 'url' | 'audioUrl'>): string {
  const raw = ticket.url || ticket.audioUrl
  if (!raw) return raw
  try {
    const base = typeof window === 'undefined' ? 'http://127.0.0.1' : window.location.origin
    const parsed = new URL(raw, base)
    if (parsed.pathname.startsWith('/api/v1/media/')) {
      return `${parsed.pathname}${parsed.search}`
    }
  } catch {
    return raw
  }
  return raw
}

export function adaptNote(note: DadNoteDto | null, targetDate: string): DadNote {
  if (!note) {
    return {
      id: null,
      targetDate,
      version: 0,
      contentType: null,
      content: null,
      audioKey: null,
      durationSec: null,
      transcript: null,
      published: false,
      editable: true,
    }
  }
  const transcript = note.transcript?.trim() ? note.transcript.trim() : null
  return {
    id: note.id,
    targetDate: note.targetDate,
    version: note.version,
    contentType: note.contentType,
    content: note.content,
    audioKey: note.audioMediaId,
    durationSec: note.durationSec,
    transcript,
    published: true,
    editable: note.editable,
  }
}

function mergeChoiceProgress(
  report: DailyReport,
  dto: ReportDto,
  today: WeeklyPlan['days'][number],
  visibleItems: WeeklyPlan['days'][number]['items'],
): Pick<DailyReport['plan'], 'choiceDone' | 'choiceTotal' | 'choiceLabel'> {
  const assignment = dto.optionalAssignmentSummary
  if (assignment) {
    const assigned = filterLearningNames(assignment.assigned ?? [])
    return {
      choiceDone: assignment.completed ?? assignment.done ?? report.plan.choiceDone,
      choiceTotal: assignment.total ?? (assigned.length > 0 ? assigned.length : report.plan.choiceTotal),
      choiceLabel: assigned.length > 0 ? assigned.join('、') : report.plan.choiceLabel,
    }
  }
  if (report.plan.choiceTotal > 0 || report.plan.choiceLabel) {
    return {
      choiceDone: report.plan.choiceDone,
      choiceTotal: report.plan.choiceTotal,
      choiceLabel: report.plan.choiceLabel,
    }
  }
  const pool = visibleItems.filter((item) => item.requirementType === 'OPTIONAL_POOL')
  if (pool.length === 0) {
    return { choiceDone: 0, choiceTotal: 0, choiceLabel: '' }
  }
  const draw = today.expectedDrawCount > 0 ? today.expectedDrawCount : pool.length
  return {
    choiceDone: Math.min(pool.filter((item) => item.status === 'completed').length, draw),
    choiceTotal: draw,
    choiceLabel: pool.map((item) => item.name).join('、'),
  }
}

export function mergeWeeklyPlanIntoReport(report: DailyReport, plan: WeeklyPlan, dto: ReportDto): DailyReport {
  const today = plan.days.find((day) => day.businessDate === report.date)
  if (!today) return report
  const visibleItems = isLearningEnabled() ? today.items : today.items.filter((item) => !isLearningActivity(item))
  const mandatory = visibleItems.filter((item) => item.requirementType === 'MANDATORY')
  const mustDone = mandatory.filter((item) => item.status === 'completed').length
  const mustTotal = mandatory.length
  const mustItems = mandatory.map((item) => item.name)
  const choice = mergeChoiceProgress(report, dto, today, visibleItems)
  const visibleDone = mustDone + choice.choiceDone
  const visibleTotal = mustTotal + choice.choiceTotal
  return {
    ...report,
    planDone: visibleTotal > 0 ? visibleDone : report.planDone,
    planTotal: visibleTotal > 0 ? visibleTotal : report.planTotal,
    plan: {
      ...report.plan,
      mustDone,
      mustTotal,
      mustItems,
      ...choice,
    },
  }
}

export function adaptReport(dto: ReportDto): DailyReport {
  const monday = mondayOfWeek(dto.businessDate)
  const summaryDays = dto.weeklyPlanSummary?.days ?? []
  const learningEnabled = isLearningEnabled()
  const checkIn = dto.checkInSummary ?? {
    status: 'unscheduled',
    completedAt: null,
    streakDays: 0,
    planDone: 0,
    planTotal: 0,
  }
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const day = summaryDays[index]
    const date = day?.date ?? day?.businessDate ?? addCalendarDays(monday, index)
    return {
      date,
      weekdayLabel: weekdayLabel(date),
      dayOfMonth: Number(date.slice(-2)),
      selected: date === dto.businessDate,
    }
  })
  const pbEvents = dto.pbEvents ?? []
  const usedPbEvents = new Set<number>()
  const assignment = dto.optionalAssignmentSummary
  const assigned = filterLearningNames(assignment?.assigned ?? [])
  const mustItems = filterLearningNames(dto.weeklyPlanSummary?.mustItems ?? [])
  const rawChoiceLabel = dto.weeklyPlanSummary?.choiceLabel ?? assigned.join('、')
  const choiceLabel = learningEnabled
    ? rawChoiceLabel
    : filterLearningNames(rawChoiceLabel.split(/\s*(?:→|、)\s*/).filter(Boolean)).join(
        rawChoiceLabel.includes('→') ? ' → ' : '、',
      )
  const mustTotal = learningEnabled
    ? (dto.weeklyPlanSummary?.mustTotal ?? 0)
    : Array.isArray(dto.weeklyPlanSummary?.mustItems)
      ? mustItems.length
      : (dto.weeklyPlanSummary?.mustTotal ?? 0)
  const mustDone = Math.min(dto.weeklyPlanSummary?.mustDone ?? 0, mustTotal)
  const choiceDone = dto.weeklyPlanSummary?.choiceDone ?? assignment?.done ?? assignment?.completed ?? 0
  const choiceTotal = dto.weeklyPlanSummary?.choiceTotal ?? assignment?.total ?? assigned.length
  return {
    date: dto.businessDate,
    dateLabel: formatDateLabel(dto.businessDate),
    tomorrow: dto.tomorrow,
    checkInStatus: normalizeCheckInStatus(checkIn.status),
    checkInLabel: CHECK_IN_LABEL[checkIn.status] ?? '今天的安排',
    completedAt: displayClock(
      checkIn.completedAt ?? (checkIn as { checkedInAt?: string | null }).checkedInAt ?? null,
    ),
    streakDays: checkIn.streakDays ?? 0,
    planDone: checkIn.planDone ?? (checkIn as { completedCount?: number }).completedCount ?? 0,
    planTotal: checkIn.planTotal ?? (checkIn as { plannedCount?: number }).plannedCount ?? 0,
    syncedAt: dto.generatedAt,
    sourceVersion: dto.sourceVersion,
    incompleteReasons: (dto.incompleteReasons ?? []).map((reason) => ({
      id: reason.id,
      time: formatClock(reason.createdAt),
      itemName: filterLearningNames(reason.items).join('、') || '说明',
      statusLabel: reason.completedLater ? '后来完成了' : (reason.reasonTag ?? '已说明原因'),
      transcriptText: reason.contentDeleted ? '' : (reason.transcript ?? ''),
      hasVoice: reason.hasVoice && !reason.contentDeleted,
      durationSec: reason.durationSec,
      waveform: null,
      contentDeleted: reason.contentDeleted,
    })),
    weekDays,
    plan: {
      mustDone: Number.isFinite(mustDone) ? mustDone : 0,
      mustTotal,
      mustItems,
      choiceDone,
      choiceTotal,
      choiceLabel,
      weekDone: dto.weeklyPlanSummary?.weekDone ?? dto.weeklyPlanSummary?.completedToDate ?? 0,
      weekTotal: dto.weeklyPlanSummary?.weekTotal ?? dto.weeklyPlanSummary?.plannedToDate ?? 0,
    },
    interests: (dto.activitySummary ?? [])
      .filter((item) => learningEnabled || !isLearningActivity(item))
      .map((item, index) => {
      const id = item.id ?? `${item.name}-${item.completedAt ?? index}`
      const breakthrough = interestBreakthrough(item, id, pbEvents, usedPbEvents)
      return {
        id,
        kind: resolveActivityKind(item),
        name: item.name,
        result: activityResult(item),
        time: displayClock(item.time ?? item.completedAt) ?? '',
        newPb: breakthrough.newPb,
        deltaLabel: breakthrough.deltaLabel,
      }
    }),
    math:
      learningEnabled && dto.mathSummary
        ? {
            tutoringCount: dto.mathSummary.tutoringCount ?? dto.mathSummary.sessions ?? dto.mathSummary.items?.length ?? 0,
            variantFirstTry: formatRate(dto.mathSummary.variantFirstTry ?? dto.mathSummary.firstIndependentCorrectRate ?? null),
            stuckPoint: dto.mathSummary.stuckPoint ?? null,
            challengeDone: dto.challengeSummary?.done ?? (dto.challengeSummary as { completed?: number } | null)?.completed ?? 0,
            challengeTotal: dto.challengeSummary?.total ?? 0,
            firstTryCorrect:
              dto.challengeSummary?.firstTryCorrect ?? (dto.challengeSummary as { firstCorrect?: number } | null)?.firstCorrect ?? 0,
            newlyMastered:
              dto.challengeSummary?.newlyMastered ?? (dto.challengeSummary as { mastered?: number } | null)?.mastered ?? 0,
            masteredHint: dto.challengeSummary?.masteredHint ?? null,
            challengeRatio: dto.challengeSummary?.ratio ?? null,
            detail: dto.mathSummary.detail ?? null,
            sessions: (dto.mathSummary.items ?? []).map((item, index) => ({
              id: item.sessionId,
              title: item.title?.trim() || `辅导 ${index + 1}`,
            })),
          }
        : null,
    english:
      learningEnabled && dto.englishSummary
        ? {
            sentenceCount: dto.englishSummary.sentenceCount ?? dto.englishSummary.distinctSentences ?? 0,
            retryWords: dto.englishSummary.retryWords ?? dto.englishSummary.focusWords ?? [],
            detail: dto.englishSummary.detail ?? null,
            sessions: (dto.englishSummary.items ?? []).map((item, index) => ({
              id: item.sessionId,
              title: item.title?.trim() || `跟读 ${index + 1}`,
            })),
          }
        : null,
    focusTips: filterLearningCopy(
      (dto.attentionItems ?? []).map(attentionText).filter((item): item is string => Boolean(item)),
    ).slice(0, 2),
    summary: dto.summary,
    aiNotice: aiNoticeFromReport(dto),
    dadNoteTranscriptionAvailable: dto.dadNoteTranscriptionAvailable,
  }
}
