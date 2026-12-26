import { describe, expect, it, vi } from 'vitest'
import { adaptReport, mapReasonTag, mergeWeeklyPlanIntoReport, sameOriginMediaUrl } from '../src/api/adapt'
import { parseEnglishDetail, parseMathDetail, parseReport } from '../src/api/validate'
import type { ReportDto, WeeklyPlan } from '../src/api/types'

const realReport = {
  businessDate: '2026-12-24',
  serverBusinessDate: '2026-12-24',
  tomorrow: '2026-12-25',
  checkInSummary: {
    status: 'explained',
    plannedCount: 4,
    completedCount: 2,
    streakDays: 0,
  },
  weeklyPlanSummary: {
    weekStart: '2026-12-21',
    completedToDate: 2,
    plannedToDate: 4,
    days: [
      { status: 'rest', businessDate: '2026-12-21' },
      { status: 'rest', businessDate: '2026-12-22' },
      { status: 'rest', businessDate: '2026-12-23' },
      { status: 'explained', businessDate: '2026-12-24' },
      { status: 'future', businessDate: '2026-12-25' },
      { status: 'future', businessDate: '2026-12-26' },
      { status: 'future', businessDate: '2026-12-27' },
    ],
    saved: true,
  },
  activitySummary: [
    {
      name: '钢琴',
      value: 25,
      unit: '分钟',
      isBreakthrough: false,
      completedAt: '2026-12-24T23:38:36+08:00',
    },
  ],
  pbEvents: [],
  optionalAssignmentSummary: { completed: 0, swapped: false, assigned: ['跳绳'] },
  incompleteReasons: [
    {
      id: 'reason-1',
      items: ['数学', '英文'],
      createdAt: '2026-12-24T23:38:36+08:00',
      transcript: '今天下课晚了',
      hasVoice: true,
      durationSec: 0,
      completedLater: false,
      contentDeleted: false,
    },
  ],
  challengeSummary: { firstCorrect: 0, mastered: 0, total: 0, completed: 0 },
  mathSummary: { sessions: 1, items: [{ sessionId: 'math-1' }] },
  englishSummary: { distinctSentences: 1, rereads: 0, focusWords: ['usually'], items: [{ sessionId: 'eng-1' }] },
  summary: '今天按计划完成了练习',
  attentionItems: [{ text: '可以再看看今天的数学卡点。', factRefs: [1] }],
  dadNote: null,
  tomorrowNote: null,
  aiService: { status: 'ok' },
  dadNoteTranscriptionAvailable: false,
  generatedAt: '2026-12-24T23:38:36+08:00',
  sourceVersion: 7,
} as unknown as ReportDto

describe('真实后端契约适配', () => {
  it('把 daddycoach-server 日报字段映射到页面模型', () => {
    const view = adaptReport(parseReport(realReport))
    expect(view.checkInLabel).toBe('今天已说明')
    expect(view.planDone).toBe(2)
    expect(view.planTotal).toBe(4)
    expect(view.plan.weekDone).toBe(2)
    expect(view.plan.weekTotal).toBe(4)
    expect(view.plan.items).toEqual([])
    expect(view.plan.detailsAvailable).toBe(false)
    expect(view.weekDays[0]?.date).toBe('2026-12-21')
    expect(view.interests[0]?.result).toBe('25 分钟')
    expect(view.interests[0]?.kind).toBe('piano')
    expect(view.focusTips).toEqual([])
    expect(view.math).toBeNull()
    expect(view.english).toBeNull()
    expect(view.incompleteReasons[0]?.itemName).toBe('说明')
    expect(view.incompleteReasons[0]?.hasVoice).toBe(true)
    expect(view.incompleteReasons[0]?.transcriptText).toBe('今天下课晚了')
    expect(view.incompleteReasons[0]?.reasonTagLabel).toBeNull()
  })

  it('把英文 reasonTag 映射为中文标签，并保留已是中文的标签', () => {
    expect(mapReasonTag('late_class')).toBe('下课晚了')
    expect(mapReasonTag('lots_of_homework')).toBe('作业多')
    expect(mapReasonTag('tired')).toBe('有点累')
    expect(mapReasonTag('下课晚了')).toBe('下课晚了')
    expect(mapReasonTag('作业多')).toBe('作业多')
    expect(mapReasonTag('有点累')).toBe('有点累')
    expect(mapReasonTag('已说明原因')).toBe('已说明原因')
    expect(mapReasonTag('unknown_code')).toBeNull()
    expect(mapReasonTag('  late_class  ')).toBe('下课晚了')
    expect(mapReasonTag(null)).toBeNull()
    expect(mapReasonTag('')).toBeNull()
  })

  it('适配未完成原因时不把英文标签代码带到页面模型', () => {
    const tagged = {
      ...realReport,
      incompleteReasons: [
        {
          id: 'reason-tag',
          items: ['跳绳'],
          createdAt: '2026-12-24T23:38:36+08:00',
          transcript: null,
          reasonTag: 'late_class',
          hasVoice: false,
          durationSec: null,
          completedLater: false,
          contentDeleted: false,
        },
      ],
    } as unknown as ReportDto
    const view = adaptReport(parseReport(tagged))
    expect(view.incompleteReasons[0]?.statusLabel).toBe('下课晚了')
    expect(view.incompleteReasons[0]?.reasonTagLabel).toBe('下课晚了')
    expect(view.incompleteReasons[0]?.transcriptText).toBe('')
    expect(JSON.stringify(view.incompleteReasons[0])).not.toContain('late_class')
  })

  it('后来完成时保留状态，并单独映射中文标签', () => {
    const later = {
      ...realReport,
      incompleteReasons: [
        {
          id: 'reason-later',
          items: ['跳绳'],
          createdAt: '2026-12-24T23:38:36+08:00',
          transcript: '  ',
          reasonTag: 'tired',
          hasVoice: false,
          durationSec: null,
          completedLater: true,
          contentDeleted: false,
        },
      ],
    } as unknown as ReportDto
    const view = adaptReport(parseReport(later))
    expect(view.incompleteReasons[0]?.statusLabel).toBe('后来完成了')
    expect(view.incompleteReasons[0]?.reasonTagLabel).toBe('有点累')
    expect(view.incompleteReasons[0]?.transcriptText).toBe('')
  })

  it('内容已删除时清空原文、标签和语音', () => {
    const deleted = {
      ...realReport,
      incompleteReasons: [
        {
          id: 'reason-deleted',
          items: ['跳绳'],
          createdAt: '2026-12-24T23:38:36+08:00',
          transcript: '今天下课晚了',
          reasonTag: 'lots_of_homework',
          hasVoice: true,
          durationSec: 8,
          completedLater: true,
          contentDeleted: true,
        },
      ],
    } as unknown as ReportDto
    const view = adaptReport(parseReport(deleted))
    expect(view.incompleteReasons[0]?.statusLabel).toBe('后来完成了')
    expect(view.incompleteReasons[0]?.reasonTagLabel).toBeNull()
    expect(view.incompleteReasons[0]?.transcriptText).toBe('')
    expect(view.incompleteReasons[0]?.hasVoice).toBe(false)
    expect(view.incompleteReasons[0]?.contentDeleted).toBe(true)
  })

  it('开启学科开关时仍映射旧摘要字段', () => {
    vi.stubEnv('VITE_FEATURE_LEARNING', 'true')
    const view = adaptReport(parseReport(realReport))
    expect(view.focusTips).toEqual(['可以再看看今天的数学卡点。'])
    expect(view.english?.retryWords).toEqual(['usually'])
    expect(view.math?.sessions[0]?.id).toBe('math-1')
  })

  it('用周计划补齐今日全部可见计划项', () => {
    const view = adaptReport(parseReport(realReport))
    const plan: WeeklyPlan = {
      weekStart: '2026-12-21',
      weekEnd: '2026-12-27',
      status: 'saved',
      version: 1,
      editable: true,
      days: [
        {
          businessDate: '2026-12-24',
          editable: true,
          isRestDay: false,
          items: [
            {
              id: 'i1',
              activityTypeId: 't1',
              code: 'piano',
              name: '钢琴',
              requirementType: 'MANDATORY',
              displayOrder: 1,
              status: 'completed',
              locked: false,
            },
            {
              id: 'i2',
              activityTypeId: 't2',
              code: 'math',
              name: '数学',
              requirementType: 'MANDATORY',
              displayOrder: 2,
              status: 'pending',
              locked: false,
            },
            {
              id: 'i3',
              activityTypeId: 't3',
              code: 'rope',
              name: '跳绳',
              requirementType: 'OPTIONAL_POOL',
              displayOrder: 3,
              status: 'candidate',
              locked: false,
            },
          ],
          mandatoryCount: 2,
          poolCount: 1,
          expectedDrawCount: 1,
        },
      ],
    }
    const merged = mergeWeeklyPlanIntoReport(view, plan)
    expect(merged.plan.items.map((item) => item.name)).toEqual(['钢琴', '跳绳'])
    expect(merged.plan.items.map((item) => item.status)).toEqual(['completed', 'pending'])
    expect(merged.planDone).toBe(1)
    expect(merged.planTotal).toBe(2)
    expect(merged.plan.detailsAvailable).toBe(true)
  })

  it('数学详情接受 sessionId，英文详情把 attempts 归到 target', () => {
    const math = parseMathDetail({
      sessionId: 'math-1',
      businessDate: '2026-12-24',
      questionText: '6 盒彩笔',
      hintCount: 0,
      unlocked: true,
      solution: { problemRestate: '彩笔', steps: [], finalAnswer: '18', unit: '支', check: null },
    })
    expect(math.id).toBe('math-1')
    const english = parseEnglishDetail({
      sessionId: 'eng-1',
      businessDate: '2026-12-24',
      confirmedText: 'I usually get up at seven.',
      targets: [{ id: 'tgt-1', text: 'I usually get up at seven.' }],
      attempts: [
        {
          id: 'att-1',
          targetId: 'tgt-1',
          recognizedText: 'I usual get up at seven',
          recordingId: 'media-1',
          durationMs: 2000,
          accuracy: null,
        },
      ],
    })
    expect(english.id).toBe('eng-1')
    expect(english.targets[0]?.attempts[0]?.recordingMediaId).toBe('media-1')
    expect(english.targets[0]?.attempts[0]?.durationSec).toBe(2)
  })

  it('把后端绝对播放地址改写成同源路径', () => {
    expect(
      sameOriginMediaUrl({
        url: 'https://daddycoach.me/api/v1/media/abc/content?ticket=xyz',
        audioUrl: 'https://daddycoach.me/api/v1/media/abc/content?ticket=xyz',
      }),
    ).toBe('/api/v1/media/abc/content?ticket=xyz')
  })
})
