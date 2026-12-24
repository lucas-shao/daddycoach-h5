import type { DadNote, DailyReport, FamilyConfig, SessionSnapshot } from '../types'
import { addCalendarDays, formatDateLabel, mondayOfWeek, weekdayLabel } from '../dates'

export const MOCK_BUSINESS_DATE = '2026-12-23'
export const MOCK_SYNCED_AT = '2026-12-23T21:29:00+08:00'

export const mockFamily: FamilyConfig = {
  dadAvatarUrl: '/dad.svg',
  childNickname: '孩子',
}

export const mockCapabilities = { whisper: false }

function weekDays(selected: string) {
  const monday = mondayOfWeek(selected)
  return Array.from({ length: 7 }, (_, index) => {
    const date = addCalendarDays(monday, index)
    return {
      date,
      weekdayLabel: weekdayLabel(date),
      dayOfMonth: Number(date.slice(-2)),
      selected: date === selected,
    }
  })
}

export function buildMockReport(date: string): DailyReport | null {
  if (date === '2026-12-20') {
    return {
      date,
      dateLabel: formatDateLabel(date),
      checkInStatus: 'rest',
      checkInLabel: '今天休息',
      completedAt: null,
      streakDays: 3,
      planDone: 0,
      planTotal: 0,
      syncedAt: MOCK_SYNCED_AT,
      incompleteReasons: [],
      weekDays: weekDays(date),
      plan: {
        mustDone: 0,
        mustTotal: 0,
        mustItems: [],
        choiceDone: 0,
        choiceTotal: 0,
        choiceLabel: '',
        weekDone: 6,
        weekTotal: 9,
      },
      interests: [],
      math: null,
      english: null,
      focusTips: [],
    }
  }

  if (date === MOCK_BUSINESS_DATE) {
    return {
      date,
      dateLabel: formatDateLabel(date),
      checkInStatus: 'checked_in',
      checkInLabel: '今天已打卡',
      completedAt: '19:46',
      streakDays: 5,
      planDone: 3,
      planTotal: 3,
      syncedAt: MOCK_SYNCED_AT,
      incompleteReasons: [
        {
          id: 'reason-jump-rope',
          time: '18:40',
          itemName: '跳绳',
          statusLabel: '后来完成了',
          transcriptText: '今天下课晚了，可能来不及跳绳。',
          hasVoice: true,
          durationSec: 5,
          waveform: [6, 33, 15, 25, 17, 13, 11, 6, 13, 7],
        },
      ],
      weekDays: weekDays(date),
      plan: {
        mustDone: 2,
        mustTotal: 2,
        mustItems: ['钢琴', '英文'],
        choiceDone: 1,
        choiceTotal: 1,
        choiceLabel: '舞蹈 → 跳绳',
        weekDone: 8,
        weekTotal: 9,
      },
      interests: [
        {
          id: 'piano',
          kind: 'piano',
          name: '钢琴',
          result: '25 分钟',
          time: '18:28',
          newPb: false,
          deltaLabel: null,
        },
        {
          id: 'jump-rope',
          kind: 'jump_rope',
          name: '跳绳',
          result: '128 个',
          time: '18:46',
          newPb: true,
          deltaLabel: '比上次多 8 个',
        },
      ],
      math: {
        tutoringCount: 1,
        variantFirstTry: '1/1',
        stuckPoint: '先求总量，还是先平均分？',
        challengeDone: 1,
        challengeTotal: 1,
        firstTryCorrect: 1,
        newlyMastered: 1,
        masteredHint: '「先求总量，再平均分」已攻克',
        detail: '原题围绕彩笔分组。孩子先求出彩笔总数，再按小组平均分配，变式题首次独立答对。',
      },
      english: {
        sentenceCount: 3,
        retryWords: ['usually', 'eight'],
        detail: '三句跟读均已提交。usually 与 eight 重读后通过。',
      },
      focusTips: ['听听她是怎么想到先求彩笔总数的。', '和她一起慢慢读一遍 usually。'],
    }
  }

  if (date === '2026-12-22') {
    return {
      date,
      dateLabel: formatDateLabel(date),
      checkInStatus: 'incomplete',
      checkInLabel: '今天未完成',
      completedAt: null,
      streakDays: 4,
      planDone: 2,
      planTotal: 3,
      syncedAt: MOCK_SYNCED_AT,
      incompleteReasons: [],
      weekDays: weekDays(date),
      plan: {
        mustDone: 2,
        mustTotal: 2,
        mustItems: ['钢琴', '英文'],
        choiceDone: 0,
        choiceTotal: 1,
        choiceLabel: '舞蹈',
        weekDone: 7,
        weekTotal: 9,
      },
      interests: [
        {
          id: 'piano',
          kind: 'piano',
          name: '钢琴',
          result: '20 分钟',
          time: '18:10',
          newPb: false,
          deltaLabel: null,
        },
      ],
      math: {
        tutoringCount: 0,
        variantFirstTry: '0/0',
        stuckPoint: null,
        challengeDone: 0,
        challengeTotal: 1,
        firstTryCorrect: 0,
        newlyMastered: 0,
        masteredHint: null,
        detail: '今日尚未开始数学辅导。',
      },
      english: {
        sentenceCount: 3,
        retryWords: [],
        detail: '三句跟读已完成。',
      },
      focusTips: ['可以问问舞蹈练习卡在哪一步。'],
    }
  }

  return null
}

export function emptyNote(targetDate: string): DadNote {
  return {
    targetDate,
    version: 0,
    contentType: null,
    content: null,
    audioKey: null,
    durationSec: null,
    transcript: null,
    published: false,
  }
}

export function mockSession(authenticated: boolean, csrfToken: string): SessionSnapshot {
  return {
    authenticated,
    csrfToken,
    businessDate: MOCK_BUSINESS_DATE,
    syncedAt: MOCK_SYNCED_AT,
    family: mockFamily,
    capabilities: mockCapabilities,
  }
}
