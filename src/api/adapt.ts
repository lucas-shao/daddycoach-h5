import { addCalendarDays, formatClock, formatDateLabel, mondayOfWeek, weekdayLabel } from './dates'
import type {
  DailyReport,
  DadNote,
  DadNoteDto,
  FamilyConfig,
  FamilySettings,
  ReportDto,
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

export function adaptReport(dto: ReportDto): DailyReport {
  const monday = mondayOfWeek(dto.businessDate)
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = dto.weeklyPlanSummary.days[index]?.date ?? addCalendarDays(monday, index)
    return {
      date,
      weekdayLabel: weekdayLabel(date),
      dayOfMonth: Number(date.slice(-2)),
      selected: date === dto.businessDate,
    }
  })
  const pbByActivity = new Map(dto.pbEvents.map((event) => [event.activityId, event.label]))
  return {
    date: dto.businessDate,
    dateLabel: formatDateLabel(dto.businessDate),
    tomorrow: dto.tomorrow,
    checkInStatus: normalizeCheckInStatus(dto.checkInSummary.status),
    checkInLabel: CHECK_IN_LABEL[dto.checkInSummary.status] ?? '今天的安排',
    completedAt: dto.checkInSummary.completedAt ?? (dto.checkInSummary as { checkedInAt?: string | null }).checkedInAt ?? null,
    streakDays: dto.checkInSummary.streakDays,
    planDone: dto.checkInSummary.planDone ?? (dto.checkInSummary as { completedCount?: number }).completedCount ?? 0,
    planTotal: dto.checkInSummary.planTotal ?? (dto.checkInSummary as { plannedCount?: number }).plannedCount ?? 0,
    syncedAt: dto.generatedAt,
    sourceVersion: dto.sourceVersion,
    incompleteReasons: dto.incompleteReasons.map((reason) => ({
      id: reason.id,
      time: formatClock(reason.createdAt),
      itemName: reason.items.join('、') || '说明',
      statusLabel: reason.completedLater ? '后来完成了' : (reason.reasonTag ?? '已说明原因'),
      transcriptText: reason.contentDeleted ? '' : (reason.transcript ?? ''),
      hasVoice: reason.hasVoice && !reason.contentDeleted,
      durationSec: reason.durationSec,
      waveform: null,
      contentDeleted: reason.contentDeleted,
    })),
    weekDays,
    plan: {
      mustDone: dto.weeklyPlanSummary.mustDone,
      mustTotal: dto.weeklyPlanSummary.mustTotal,
      mustItems: dto.weeklyPlanSummary.mustItems,
      choiceDone: dto.weeklyPlanSummary.choiceDone,
      choiceTotal: dto.weeklyPlanSummary.choiceTotal,
      choiceLabel: dto.weeklyPlanSummary.choiceLabel,
      weekDone: dto.weeklyPlanSummary.weekDone,
      weekTotal: dto.weeklyPlanSummary.weekTotal,
    },
    interests: dto.activitySummary.map((item) => ({
      id: item.id,
      kind: item.kind,
      name: item.name,
      result: item.result,
      time: item.time,
      newPb: pbByActivity.has(item.id),
      deltaLabel: pbByActivity.get(item.id) ?? null,
    })),
    math: dto.mathSummary
      ? {
          tutoringCount: dto.mathSummary.tutoringCount ?? dto.mathSummary.sessions ?? dto.mathSummary.items?.length ?? 0,
          variantFirstTry: dto.mathSummary.variantFirstTry ?? dto.mathSummary.firstIndependentCorrectRate ?? null,
          stuckPoint: dto.mathSummary.stuckPoint ?? null,
          challengeDone: dto.challengeSummary?.done ?? (dto.challengeSummary as { completed?: number } | null)?.completed ?? 0,
          challengeTotal: dto.challengeSummary?.total ?? 0,
          firstTryCorrect: dto.challengeSummary?.firstTryCorrect ?? (dto.challengeSummary as { firstCorrect?: number } | null)?.firstCorrect ?? 0,
          newlyMastered: dto.challengeSummary?.newlyMastered ?? (dto.challengeSummary as { mastered?: number } | null)?.mastered ?? 0,
          masteredHint: dto.challengeSummary?.masteredHint ?? null,
          challengeRatio: dto.challengeSummary?.ratio ?? null,
          detail: dto.mathSummary.detail ?? null,
          sessions: (dto.mathSummary.items ?? []).map((item, index) => ({
            id: item.sessionId,
            title: item.title?.trim() || `辅导 ${index + 1}`,
          })),
        }
      : null,
    english: dto.englishSummary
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
    focusTips: dto.attentionItems.slice(0, 2),
    summary: dto.summary,
    aiNotice: aiNoticeFromReport(dto),
    dadNoteTranscriptionAvailable: dto.dadNoteTranscriptionAvailable,
  }
}
