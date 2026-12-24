import type { DadNoteDto, FamilySettings, ReportDto } from '../types'
import { addCalendarDays, mondayOfWeek } from '../dates'

export const MOCK_BUSINESS_DATE = '2026-12-23'
export const MOCK_TOMORROW = '2026-12-24'
export const MOCK_SYNCED_AT = '2026-12-23T21:29:00+08:00'

export const mockFamilySettings: FamilySettings = {
  settingsVersion: 1,
  privacyConfirmedAt: '2026-12-01T08:00:00+08:00',
  dadAvatar: null,
  dadPhotos: [],
  features: {
    whisperDeployed: false,
    dadNoteTranscriptionAvailable: false,
  },
}

function weekDays(selected: string) {
  const monday = mondayOfWeek(selected)
  return Array.from({ length: 7 }, (_, index) => ({ date: addCalendarDays(monday, index) }))
}

export function buildMockReport(date: string): ReportDto | null {
  const base = {
    serverBusinessDate: MOCK_BUSINESS_DATE,
    tomorrow: MOCK_TOMORROW,
    dadNote: null,
    tomorrowNote: null,
    aiService: { status: 'ok' as const },
    dadNoteTranscriptionAvailable: false,
    generatedAt: MOCK_SYNCED_AT,
    sourceVersion: 1,
    summary: null,
  }

  if (date === '2026-12-20') {
    return {
      ...base,
      businessDate: date,
      checkInSummary: {
        status: 'rest',
        completedAt: null,
        streakDays: 3,
        planDone: 0,
        planTotal: 0,
      },
      weeklyPlanSummary: {
        weekDone: 6,
        weekTotal: 9,
        mustDone: 0,
        mustTotal: 0,
        mustItems: [],
        choiceDone: 0,
        choiceTotal: 0,
        choiceLabel: '',
        days: weekDays(date),
      },
      activitySummary: [],
      pbEvents: [],
      optionalAssignmentSummary: null,
      incompleteReasons: [],
      challengeSummary: null,
      mathSummary: null,
      englishSummary: null,
      attentionItems: [],
    }
  }

  if (date === MOCK_BUSINESS_DATE) {
    return {
      ...base,
      businessDate: date,
      checkInSummary: {
        status: 'checked_in',
        completedAt: '19:46',
        streakDays: 5,
        planDone: 3,
        planTotal: 3,
      },
      weeklyPlanSummary: {
        weekDone: 8,
        weekTotal: 9,
        mustDone: 2,
        mustTotal: 2,
        mustItems: ['钢琴', '英文'],
        choiceDone: 1,
        choiceTotal: 1,
        choiceLabel: '舞蹈 → 跳绳',
        days: weekDays(date),
      },
      activitySummary: [
        { id: 'piano', kind: 'piano', name: '钢琴', result: '25 分钟', time: '18:28' },
        { id: 'jump-rope', kind: 'jump_rope', name: '跳绳', result: '128 个', time: '18:46' },
      ],
      pbEvents: [{ id: 'pb-jump', activityId: 'jump-rope', label: '比上次多 8 个' }],
      optionalAssignmentSummary: { fromItem: '舞蹈', toItem: '跳绳', done: 1, total: 1 },
      incompleteReasons: [
        {
          id: 'reason-jump-rope',
          items: ['跳绳'],
          createdAt: '2026-12-23T18:40:00+08:00',
          transcript: '今天下课晚了，可能来不及跳绳。',
          reasonTag: '已说明原因',
          hasVoice: true,
          durationSec: 5,
          completedLater: true,
          contentDeleted: false,
        },
      ],
      challengeSummary: {
        done: 1,
        total: 1,
        firstTryCorrect: 1,
        newlyMastered: 1,
        masteredHint: '「先求总量，再平均分」已攻克',
        ratio: '1/1',
      },
      mathSummary: {
        tutoringCount: 1,
        variantFirstTry: '1/1',
        stuckPoint: '先求总量，还是先平均分？',
        detail: '原题围绕彩笔分组。孩子先求出彩笔总数，再按小组平均分配，变式题首次独立答对。',
      },
      englishSummary: {
        sentenceCount: 3,
        retryWords: ['usually', 'eight'],
        detail: '三句跟读均已提交。usually 与 eight 重读后通过。',
      },
      attentionItems: ['听听她是怎么想到先求彩笔总数的。', '和她一起慢慢读一遍 usually。'],
    }
  }

  if (date === '2026-12-22') {
    return {
      ...base,
      businessDate: date,
      checkInSummary: {
        status: 'incomplete',
        completedAt: null,
        streakDays: 4,
        planDone: 2,
        planTotal: 3,
      },
      weeklyPlanSummary: {
        weekDone: 7,
        weekTotal: 9,
        mustDone: 2,
        mustTotal: 2,
        mustItems: ['钢琴', '英文'],
        choiceDone: 0,
        choiceTotal: 1,
        choiceLabel: '舞蹈',
        days: weekDays(date),
      },
      activitySummary: [{ id: 'piano', kind: 'piano', name: '钢琴', result: '20 分钟', time: '18:10' }],
      pbEvents: [],
      optionalAssignmentSummary: { fromItem: '舞蹈', toItem: null, done: 0, total: 1 },
      incompleteReasons: [],
      challengeSummary: {
        done: 0,
        total: 1,
        firstTryCorrect: 0,
        newlyMastered: 0,
        masteredHint: null,
        ratio: '0/1',
      },
      mathSummary: {
        tutoringCount: 0,
        variantFirstTry: null,
        stuckPoint: null,
        detail: '今日尚未开始数学辅导。',
      },
      englishSummary: {
        sentenceCount: 3,
        retryWords: [],
        detail: '三句跟读已完成。',
      },
      attentionItems: ['可以问问舞蹈练习卡在哪一步。'],
    }
  }

  return null
}

export function toNoteDto(input: {
  targetDate: string
  version: number
  content: string | null
  audioKey: string | null
  durationSec: number | null
}): DadNoteDto {
  const contentType = input.content && input.audioKey ? 'TEXT_VOICE' : input.audioKey ? 'VOICE' : 'TEXT'
  return {
    id: `note-${input.targetDate}`,
    targetDate: input.targetDate,
    contentType,
    content: input.content,
    hasAudio: Boolean(input.audioKey),
    audioMediaId: input.audioKey,
    durationSec: input.durationSec,
    transcribe: false,
    transcriptAvailable: false,
    transcript: null,
    readAt: null,
    playedAt: null,
    version: input.version,
    editable: true,
  }
}
