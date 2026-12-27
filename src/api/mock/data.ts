import type {
  DadNoteDto,
  DeviceItem,
  EnglishReportDetail,
  FamilySettings,
  MathReportDetail,
  ReminderSettings,
  ReportDto,
  WeeklyPlan,
} from '../types'
import { addCalendarDays, mondayOfWeek } from '../dates'
import { isLearningEnabled } from '../../app/featureFlags'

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
  const report = buildCheckinMockReport(date)
  if (!report) return null
  return isLearningEnabled() ? attachLearningMock(report) : report
}

function buildCheckinMockReport(date: string): ReportDto | null {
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
        weekDone: 0,
        weekTotal: 0,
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
        planDone: 5,
        planTotal: 5,
      },
      weeklyPlanSummary: {
        weekDone: 9,
        weekTotal: 18,
        mustDone: 1,
        mustTotal: 1,
        mustItems: ['钢琴'],
        choiceDone: 1,
        choiceTotal: 1,
        choiceLabel: '舞蹈 → 跳绳',
        days: weekDays(date),
      },
      activitySummary: [
        { id: 'piano', kind: 'piano', name: '钢琴', result: '25 分钟', time: '18:28' },
        {
          id: 'jump-rope',
          kind: 'jump_rope',
          name: '跳绳',
          result: '128 个',
          time: '18:46',
          isBreakthrough: true,
          delta: 8,
        },
        { id: 'dance', kind: 'other', name: '舞蹈', result: '20 分钟', time: '19:05' },
      ],
      pbEvents: [{ id: 'pb-jump', activityId: 'jump-rope', label: '比上次多 8 个' }],
      optionalAssignmentSummary: { fromItem: '舞蹈', toItem: '跳绳', done: 1, total: 1 },
      incompleteReasons: [
        {
          id: 'reason-jump-rope',
          items: ['跳绳'],
          createdAt: '2026-12-23T18:40:00+08:00',
          transcript: '今天下课晚了，可能来不及跳绳。',
          reasonTag: 'late_class',
          hasVoice: true,
          durationSec: 5,
          completedLater: true,
          contentDeleted: false,
        },
      ],
      challengeSummary: null,
      mathSummary: null,
      englishSummary: null,
      attentionItems: ['跳绳刷新了最好成绩，可以问问她今天的节奏。'],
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
        planDone: 1,
        planTotal: 4,
      },
      weeklyPlanSummary: {
        weekDone: 4,
        weekTotal: 18,
        mustDone: 1,
        mustTotal: 1,
        mustItems: ['钢琴'],
        choiceDone: 0,
        choiceTotal: 1,
        choiceLabel: '舞蹈',
        days: weekDays(date),
      },
      activitySummary: [{ id: 'piano', kind: 'piano', name: '钢琴', result: '20 分钟', time: '18:10' }],
      pbEvents: [],
      optionalAssignmentSummary: { fromItem: '舞蹈', toItem: null, done: 0, total: 1 },
      incompleteReasons: [],
      challengeSummary: null,
      mathSummary: null,
      englishSummary: null,
      attentionItems: ['可以问问舞蹈练习卡在哪一步。'],
    }
  }

  if (date === '2026-12-21') {
    return {
      ...base,
      businessDate: date,
      checkInSummary: {
        status: 'checked_in',
        completedAt: '19:12',
        streakDays: 3,
        planDone: 3,
        planTotal: 3,
      },
      weeklyPlanSummary: {
        weekDone: 3,
        weekTotal: 18,
        mustDone: 1,
        mustTotal: 1,
        mustItems: ['钢琴'],
        choiceDone: 0,
        choiceTotal: 0,
        choiceLabel: '',
        days: weekDays(date),
      },
      activitySummary: [{ id: 'piano', kind: 'piano', name: '钢琴', result: '22 分钟', time: '18:05' }],
      pbEvents: [],
      optionalAssignmentSummary: null,
      incompleteReasons: [],
      challengeSummary: null,
      mathSummary: null,
      englishSummary: null,
      attentionItems: [],
    }
  }

  if (date === '2026-12-24') {
    return {
      ...base,
      businessDate: date,
      generatedAt: '2026-12-24T20:18:00+08:00',
      checkInSummary: {
        status: 'incomplete',
        completedAt: null,
        streakDays: 5,
        planDone: 2,
        planTotal: 5,
      },
      weeklyPlanSummary: {
        weekDone: 11,
        weekTotal: 18,
        mustDone: 2,
        mustTotal: 2,
        mustItems: ['英语', '阅读'],
        choiceDone: 0,
        choiceTotal: 0,
        choiceLabel: '',
        days: weekDays(date),
      },
      activitySummary: [
        {
          id: 'english-daily',
          kind: 'english_daily',
          code: 'english_daily',
          iconKey: 'english_daily',
          category: 'interest',
          metricType: 'minutes',
          name: '英语',
          value: 20,
          unit: '分钟',
          isBreakthrough: false,
          completedAt: '2026-12-24T18:20:00+08:00',
        },
        {
          id: 'reading',
          kind: 'reading',
          code: 'reading',
          iconKey: 'reading',
          category: 'interest',
          metricType: 'minutes',
          name: '阅读',
          value: 30,
          unit: '分钟',
          isBreakthrough: true,
          delta: 10,
          completedAt: '2026-12-24T19:05:00+08:00',
        },
      ],
      pbEvents: [{ id: 'pb-reading', activityId: 'reading', name: '阅读', previousValue: 20, newValue: 30, delta: 10, label: '比上次多 10 分钟' }],
      optionalAssignmentSummary: null,
      incompleteReasons: [],
      challengeSummary: null,
      mathSummary: null,
      englishSummary: null,
      attentionItems: ['今天英语练习了20分钟，阅读了30分钟。'],
    }
  }

  if (date === '2026-12-25') {
    return {
      ...base,
      businessDate: date,
      generatedAt: '2026-12-25T10:14:00+08:00',
      checkInSummary: {
        status: 'checked_in',
        completedAt: '09:56',
        streakDays: 1,
        planDone: 1,
        planTotal: 1,
      },
      weeklyPlanSummary: {
        weekDone: 12,
        weekTotal: 18,
        days: weekDays(date),
      },
      activitySummary: [
        {
          name: '跳绳',
          value: 86,
          unit: '个',
          isBreakthrough: false,
          completedAt: '2026-12-25T08:42:00+08:00',
        },
        {
          name: '跳绳',
          value: 120,
          unit: '个',
          isBreakthrough: false,
          completedAt: '2026-12-25T22:34:00+08:00',
        },
      ],
      pbEvents: [
        {
          name: '跳绳',
          previousValue: 86,
          newValue: 120,
          delta: 34,
          achievedAt: '2026-12-25T22:34:00+08:00',
        },
      ],
      optionalAssignmentSummary: { assigned: [], swapped: false, completed: 0 },
      incompleteReasons: [],
      challengeSummary: null,
      mathSummary: null,
      englishSummary: null,
      attentionItems: [],
    }
  }

  if (date === '2026-12-27') {
    return {
      ...base,
      businessDate: date,
      generatedAt: '2026-12-27T18:40:00+08:00',
      checkInSummary: {
        status: 'checked_in',
        completedAt: '10:22',
        streakDays: 6,
        planDone: 5,
        planTotal: 5,
      },
      weeklyPlanSummary: {
        weekDone: 17,
        weekTotal: 18,
        days: weekDays(date),
      },
      activitySummary: [
        {
          id: 'piano-27',
          kind: 'piano',
          code: 'piano',
          iconKey: 'piano',
          name: '钢琴',
          value: 25,
          unit: '分钟',
          completedAt: '2026-12-27T09:12:00+08:00',
        },
        {
          id: 'reading-27',
          kind: 'reading',
          code: 'reading',
          iconKey: 'reading',
          name: '阅读',
          value: 30,
          unit: '分钟',
          isBreakthrough: true,
          delta: 10,
          completedAt: '2026-12-27T09:28:00+08:00',
        },
        {
          id: 'rope-27',
          kind: 'jump_rope',
          code: 'rope',
          iconKey: 'rope',
          name: '跳绳',
          value: 128,
          unit: '个',
          isBreakthrough: true,
          delta: 48,
          completedAt: '2026-12-27T09:39:00+08:00',
        },
        {
          id: 'dance-27',
          kind: 'dance',
          code: 'dance',
          iconKey: 'dance',
          name: '舞蹈',
          value: 20,
          unit: '分钟',
          completedAt: '2026-12-27T10:05:00+08:00',
        },
        {
          id: 'juggle-27',
          kind: 'juggle',
          code: 'juggling',
          iconKey: 'juggling',
          name: '颠球',
          value: 36,
          unit: '个',
          completedAt: '2026-12-27T10:22:00+08:00',
        },
        {
          id: 'english-27',
          kind: 'english_daily',
          code: 'english_daily',
          iconKey: 'english_daily',
          name: '英语',
          value: 20,
          unit: '分钟',
          completedAt: '2026-12-27T18:20:00+08:00',
        },
      ],
      pbEvents: [
        { id: 'pb-reading-27', activityId: 'reading-27', name: '阅读', previousValue: 20, newValue: 30, delta: 10, label: '比上次多 10' },
        { id: 'pb-rope-27', activityId: 'rope-27', name: '跳绳', previousValue: 80, newValue: 128, delta: 48, label: '比上次多 48' },
      ],
      optionalAssignmentSummary: null,
      incompleteReasons: [],
      challengeSummary: null,
      mathSummary: null,
      englishSummary: null,
      attentionItems: [],
    }
  }

  return null
}

function attachLearningMock(report: ReportDto): ReportDto {
  if (report.businessDate === '2026-12-23') {
    return {
      ...report,
      checkInSummary: { ...report.checkInSummary, planDone: 6, planTotal: 6 },
      weeklyPlanSummary: {
        ...report.weeklyPlanSummary,
        weekDone: 12,
        weekTotal: 21,
        mustDone: 2,
        mustTotal: 2,
        mustItems: ['钢琴', '英文'],
      },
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
        items: [{ sessionId: 'math-pencils', title: '彩笔分组' }],
      },
      englishSummary: {
        sentenceCount: 3,
        retryWords: ['usually', 'eight'],
        detail: '三句跟读均已提交。usually 与 eight 重读后通过。',
        items: [
          { sessionId: 'eng-usually', title: 'I usually get up at seven.' },
          { sessionId: 'eng-eight', title: 'I eat breakfast at eight.' },
        ],
      },
      attentionItems: ['听听她是怎么想到先求彩笔总数的。', '和她一起慢慢读一遍 usually。'],
    }
  }
  if (report.businessDate === '2026-12-22') {
    return {
      ...report,
      checkInSummary: { ...report.checkInSummary, planDone: 2, planTotal: 5 },
      weeklyPlanSummary: {
        ...report.weeklyPlanSummary,
        weekDone: 6,
        weekTotal: 21,
        mustDone: 2,
        mustTotal: 2,
        mustItems: ['钢琴', '英文'],
      },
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
        items: [],
      },
      englishSummary: {
        sentenceCount: 3,
        retryWords: [],
        detail: '三句跟读已完成。',
        items: [{ sessionId: 'eng-school', title: 'I go to school by bus.' }],
      },
    }
  }
  if (report.businessDate === '2026-12-21') {
    return {
      ...report,
      weeklyPlanSummary: {
        ...report.weeklyPlanSummary,
        weekDone: 4,
        weekTotal: 21,
        mustDone: 2,
        mustTotal: 2,
        mustItems: ['钢琴', '英文'],
      },
      englishSummary: {
        sentenceCount: 2,
        retryWords: [],
        detail: '两句跟读已完成。',
        items: [{ sessionId: 'eng-school', title: 'I go to school by bus.' }],
      },
    }
  }
  return report
}

export function toNoteDto(input: {
  targetDate: string
  version: number
  content: string | null
  audioKey: string | null
  durationSec: number | null
  savedAt?: string | null
}): DadNoteDto {
  const contentType = input.content && input.audioKey ? 'TEXT_VOICE' : input.audioKey ? 'VOICE' : 'TEXT'
  const savedAt = input.savedAt ?? '2026-12-23T21:29:00+08:00'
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
    editable: input.targetDate <= MOCK_TOMORROW,
    savedAt,
    publishedAt: savedAt,
    updatedAt: savedAt,
    createdAt: savedAt,
  }
}

function planItem(
  id: string,
  name: string,
  code: string,
  requirementType: 'MANDATORY' | 'OPTIONAL_POOL',
  status: 'pending' | 'completed' | 'candidate' | 'removed',
  locked: boolean,
  displayOrder: number,
) {
  return {
    id,
    activityTypeId: `type-${code}`,
    code,
    name,
    category: code === 'math' || code === 'english' ? 'learning' : 'interest',
    metricType: code === 'math' || code === 'english' ? 'learning' : code === 'rope' || code === 'juggling' ? 'count' : 'minutes',
    iconKey: code,
    requirementType,
    displayOrder,
    status,
    locked,
  }
}

function withEnglishReading(
  dayItems: ReturnType<typeof planItem>[],
  dateKey: string,
  status: 'pending' | 'completed',
  locked: boolean,
) {
  const nextOrder = dayItems.reduce((max, item) => Math.max(max, item.displayOrder), 0)
  return [
    ...dayItems,
    planItem(`p-${dateKey}-english-daily`, '英语', 'english_daily', 'MANDATORY', status, locked, nextOrder + 1),
    planItem(`p-${dateKey}-reading`, '阅读', 'reading', 'MANDATORY', status, locked, nextOrder + 2),
  ]
}

export function buildMockWeeklyPlan(weekStart: string): WeeklyPlan | null {
  const plan = buildCheckinMockWeeklyPlan(weekStart) ?? buildPreviousMockWeeklyPlan(weekStart)
  if (!plan) return null
  return isLearningEnabled() ? attachLearningMockPlan(plan) : plan
}

function emptyPlanDay(businessDate: string, isRestDay: boolean): WeeklyPlan['days'][number] {
  return {
    businessDate,
    editable: false,
    isRestDay,
    items: [],
    mandatoryCount: 0,
    poolCount: 0,
    expectedDrawCount: 0,
  }
}

function buildPreviousMockWeeklyPlan(weekStart: string): WeeklyPlan | null {
  if (weekStart !== '2026-12-14') return null
  return {
    weekStart,
    weekEnd: '2026-12-20',
    status: 'archived',
    version: 1,
    editable: false,
    days: [
      emptyPlanDay('2026-12-14', false),
      emptyPlanDay('2026-12-15', false),
      emptyPlanDay('2026-12-16', false),
      emptyPlanDay('2026-12-17', false),
      emptyPlanDay('2026-12-18', false),
      emptyPlanDay('2026-12-19', false),
      emptyPlanDay('2026-12-20', true),
    ],
  }
}

function attachLearningMockPlan(plan: WeeklyPlan): WeeklyPlan {
  return {
    ...plan,
    days: plan.days.map((day) => {
      if (day.businessDate === '2026-12-21') {
        return {
          ...day,
          items: [...day.items, planItem('p-21-english', '英文', 'english', 'MANDATORY', 'completed', true, 2)],
          mandatoryCount: 2,
        }
      }
      if (day.businessDate === '2026-12-22') {
        return {
          ...day,
          items: [
            day.items[0]!,
            planItem('p-22-english', '英文', 'english', 'MANDATORY', 'completed', true, 2),
            ...day.items.slice(1),
          ],
          mandatoryCount: 2,
        }
      }
      if (day.businessDate === '2026-12-23') {
        return {
          ...day,
          items: [
            day.items[0]!,
            planItem('p-23-english', '英文', 'english', 'MANDATORY', 'completed', true, 2),
            ...day.items.slice(1),
          ],
          mandatoryCount: 2,
        }
      }
      if (day.businessDate === '2026-12-24') {
        return {
          ...day,
          items: [day.items[0]!, planItem('p-24-math', '数学', 'math', 'MANDATORY', 'pending', false, 2)],
          mandatoryCount: 2,
          poolCount: 0,
        }
      }
      if (day.businessDate === '2026-12-25') {
        return {
          ...day,
          items: [
            ...day.items,
            planItem('p-25-english', '英文', 'english', 'MANDATORY', 'pending', false, 2),
          ],
          mandatoryCount: 2,
        }
      }
      return day
    }),
  }
}

function buildCheckinMockWeeklyPlan(weekStart: string): WeeklyPlan | null {
  if (weekStart !== '2026-12-21') return null
  return {
    weekStart,
    weekEnd: '2026-12-27',
    status: 'saved',
    version: 2,
    editable: false,
    days: [
      {
        businessDate: '2026-12-21',
        editable: false,
        isRestDay: false,
        items: withEnglishReading(
          [planItem('p-21-piano', '钢琴', 'piano', 'MANDATORY', 'completed', true, 1)],
          '21',
          'completed',
          true,
        ),
        mandatoryCount: 3,
        poolCount: 0,
        expectedDrawCount: 0,
      },
      {
        businessDate: '2026-12-22',
        editable: false,
        isRestDay: false,
        items: withEnglishReading(
          [
            planItem('p-22-piano', '钢琴', 'piano', 'MANDATORY', 'completed', true, 1),
            planItem('p-22-dance', '舞蹈', 'dance', 'OPTIONAL_POOL', 'candidate', true, 2),
          ],
          '22',
          'pending',
          true,
        ),
        mandatoryCount: 3,
        poolCount: 1,
        expectedDrawCount: 1,
      },
      {
        businessDate: '2026-12-23',
        editable: false,
        isRestDay: false,
        items: withEnglishReading(
          [
            planItem('p-23-piano', '钢琴', 'piano', 'MANDATORY', 'completed', true, 1),
            planItem('p-23-dance', '舞蹈', 'dance', 'OPTIONAL_POOL', 'completed', true, 2),
            planItem('p-23-rope', '跳绳', 'rope', 'OPTIONAL_POOL', 'completed', true, 3),
          ],
          '23',
          'completed',
          true,
        ),
        mandatoryCount: 3,
        poolCount: 2,
        expectedDrawCount: 1,
      },
      {
        businessDate: '2026-12-24',
        editable: true,
        isRestDay: false,
        items: withEnglishReading(
          [
            planItem('p-24-piano', '钢琴', 'piano', 'MANDATORY', 'pending', false, 1),
            planItem('p-24-juggle', '颠球', 'juggling', 'OPTIONAL_POOL', 'candidate', false, 2),
            planItem('p-24-custom', '手工', 'custom-craft', 'OPTIONAL_POOL', 'pending', false, 3),
          ],
          '24',
          'completed',
          false,
        ),
        mandatoryCount: 3,
        poolCount: 2,
        expectedDrawCount: 1,
      },
      {
        businessDate: '2026-12-25',
        editable: true,
        isRestDay: false,
        items: [planItem('p-25-rope', '跳绳', 'rope', 'OPTIONAL_POOL', 'completed', true, 1)],
        mandatoryCount: 1,
        poolCount: 0,
        expectedDrawCount: 0,
      },
      {
        businessDate: '2026-12-26',
        editable: true,
        isRestDay: true,
        items: [],
        mandatoryCount: 0,
        poolCount: 0,
        expectedDrawCount: 0,
      },
      {
        businessDate: '2026-12-27',
        editable: true,
        isRestDay: false,
        items: [
          planItem('p-27-piano', '钢琴', 'piano', 'MANDATORY', 'completed', true, 1),
          planItem('p-27-dance', '舞蹈', 'dance', 'OPTIONAL_POOL', 'completed', true, 2),
          planItem('p-27-rope', '跳绳', 'rope', 'OPTIONAL_POOL', 'completed', true, 3),
          planItem('p-27-juggle', '颠球', 'juggling', 'OPTIONAL_POOL', 'completed', true, 4),
          planItem('p-27-reading', '阅读', 'reading', 'MANDATORY', 'completed', true, 5),
        ],
        mandatoryCount: 2,
        poolCount: 3,
        expectedDrawCount: 3,
      },
    ],
  }
}

export const mockMathDetails: Record<string, MathReportDetail> = {
  'math-pencils': {
    id: 'math-pencils',
    businessDate: '2026-12-23',
    questionText: '老师把 24 盒彩笔平均分给 6 个小组，每盒 8 支。每个小组分到多少支？',
    stuckPoint: '先求总量，还是先平均分？',
    hintCount: 2,
    status: 'COMPLETED',
    unlocked: true,
    solution: {
      problemRestate: '先求彩笔一共有多少支，再平均分给 6 个小组。',
      steps: [
        { expression: '24 × 8 = 192', reason: '先求出彩笔总数', unit: '支' },
        { expression: '192 ÷ 6 = 32', reason: '再按小组平均分', unit: '支' },
      ],
      finalAnswer: '32',
      unit: '支',
      check: '32 × 6 = 192（支）',
    },
    variants: [{ id: 'var-pencils-1', question: '18 盒彩笔平均分给 3 个小组，每盒 6 支。每组分到多少支？', firstTryCorrect: true, verdict: 'correct' }],
  },
}

export const mockEnglishDetails: Record<string, EnglishReportDetail> = {
  'eng-usually': {
    id: 'eng-usually',
    businessDate: '2026-12-23',
    confirmedText: 'I usually get up at seven.',
    targets: [
      {
        id: 'tgt-usually',
        text: 'I usually get up at seven.',
        attempts: [
          {
            id: 'att-usually-1',
            recognizedText: 'I usual get up at seven',
            comparison: [
              { target: 'I', recognized: 'I', match: true },
              { target: 'usually', recognized: 'usual', match: false },
              { target: 'get', recognized: 'get', match: true },
              { target: 'up', recognized: 'up', match: true },
              { target: 'at', recognized: 'at', match: true },
              { target: 'seven', recognized: 'seven', match: true },
            ],
            accuracy: null,
            previousAccuracy: null,
            recordingMediaId: 'eng-rec-usually',
            durationSec: 4,
            recordingDeleted: false,
          },
        ],
      },
    ],
  },
  'eng-eight': {
    id: 'eng-eight',
    businessDate: '2026-12-23',
    confirmedText: 'I eat breakfast at eight.',
    targets: [
      {
        id: 'tgt-eight',
        text: 'I eat breakfast at eight.',
        attempts: [
          {
            id: 'att-eight-1',
            recognizedText: 'I eat breakfast at eight',
            comparison: [
              { target: 'I', recognized: 'I', match: true },
              { target: 'eat', recognized: 'eat', match: true },
              { target: 'breakfast', recognized: 'breakfast', match: true },
              { target: 'at', recognized: 'at', match: true },
              { target: 'eight', recognized: 'eight', match: true },
            ],
            accuracy: 92,
            previousAccuracy: 80,
            recordingMediaId: 'eng-rec-eight',
            durationSec: 3,
            recordingDeleted: false,
          },
        ],
      },
    ],
  },
  'eng-school': {
    id: 'eng-school',
    businessDate: '2026-12-22',
    confirmedText: 'I go to school by bus.',
    targets: [
      {
        id: 'tgt-school',
        text: 'I go to school by bus.',
        attempts: [
          {
            id: 'att-school-1',
            recognizedText: 'I go to school by bus',
            comparison: [
              { target: 'I', recognized: 'I', match: true },
              { target: 'go', recognized: 'go', match: true },
              { target: 'to', recognized: 'to', match: true },
              { target: 'school', recognized: 'school', match: true },
              { target: 'by', recognized: 'by', match: true },
              { target: 'bus', recognized: 'bus', match: true },
            ],
            accuracy: null,
            previousAccuracy: null,
            recordingMediaId: null,
            durationSec: null,
            recordingDeleted: true,
          },
        ],
      },
    ],
  },
}

export const mockDevices: DeviceItem[] = [
  {
    id: 'device-ipad-1',
    deviceName: '学习 iPad',
    boundAt: '2026-12-20T20:00:00+08:00',
    lastSeenAt: '2026-12-23T21:10:00+08:00',
    revokedAt: null,
  },
]

export const mockReminders: ReminderSettings = {
  enabled: true,
  firstTime: '18:30',
  secondEnabled: false,
  secondTime: null,
  timezone: 'Asia/Shanghai',
  version: 1,
}
