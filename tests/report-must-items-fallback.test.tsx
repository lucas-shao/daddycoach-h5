import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchReport, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { adaptReport, mergeWeeklyPlanIntoReport } from '../src/api/adapt'
import { parseReport } from '../src/api/validate'
import { filterReportDto, filterWeeklyPlan } from '../src/api/learningFilter'
import { buildMockReport } from '../src/api/mock/data'
import {
  getMockRequestedPaths,
  setMockReportOverride,
  setMockWeeklyPlanFailure,
  setMockWeeklyPlanOverride,
  setMockWeeklyPlanSequence,
} from '../src/api/mock/server'
import type { ReportDto, WeeklyPlan, WeeklyPlanItem } from '../src/api/types'

async function loginSession() {
  const csrf = await fetchCsrf()
  session.setCsrf(csrf.csrfToken)
  const loggedIn = await login('family-demo')
  session.setCsrf(loggedIn.csrfToken)
  const snapshot = await fetchSession()
  session.applySession(snapshot!)
  await hydrateFamily()
}

function renderApp(path: string) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function planItem(
  id: string,
  name: string,
  code: string,
  requirementType: WeeklyPlanItem['requirementType'],
  status: WeeklyPlanItem['status'] = 'completed',
  displayOrder = 1,
): WeeklyPlanItem {
  return {
    id,
    activityTypeId: `type-${code}`,
    code,
    name,
    category: code === 'math' || code === 'english' ? 'learning' : 'interest',
    requirementType,
    displayOrder,
    status,
    locked: status === 'completed',
  }
}

function weeklyPlanCount(weekStart = '2026-12-21') {
  return getMockRequestedPaths().filter((path) => path === `/weekly-plans/${weekStart}`).length
}

function expectNoLegacyPlanCopy() {
  expect(screen.queryByText('必打卡')).not.toBeInTheDocument()
  expect(screen.queryByText('今日选择')).not.toBeInTheDocument()
  expect(screen.queryByText('选择池')).not.toBeInTheDocument()
  expect(screen.queryByText('选做')).not.toBeInTheDocument()
  expect(screen.queryByText('今天没有必打卡安排。')).not.toBeInTheDocument()
  expect(screen.queryByText('换一换')).not.toBeInTheDocument()
  expect(screen.queryByText('从你的选择池抽到')).not.toBeInTheDocument()
}

function realBackendReport(overrides: Partial<ReportDto> = {}): ReportDto {
  const weeklyPlanSummary = {
    weekStart: '2026-12-21',
    completedToDate: 8,
    plannedToDate: 10,
    days: [
      { status: 'explained', businessDate: '2026-12-21' },
      { status: 'explained', businessDate: '2026-12-22' },
      { status: 'checked_in', businessDate: '2026-12-23' },
      { status: 'checked_in', businessDate: '2026-12-24' },
      { status: 'checked_in', businessDate: '2026-12-25' },
      { status: 'checked_in', businessDate: '2026-12-26' },
      { status: 'future', businessDate: '2026-12-27' },
    ],
    saved: true,
  }
  return {
    businessDate: '2026-12-26',
    serverBusinessDate: '2026-12-23',
    tomorrow: '2026-12-24',
    checkInSummary: {
      status: 'checked_in',
      completedAt: '19:40',
      streakDays: 6,
      planDone: 2,
      planTotal: 2,
    },
    weeklyPlanSummary,
    activitySummary: [
      {
        id: 'english-daily',
        code: 'english_daily',
        name: '英语',
        value: 20,
        unit: '分钟',
        completedAt: '2026-12-26T18:20:00+08:00',
      },
      {
        id: 'reading',
        code: 'reading',
        name: '阅读',
        value: 30,
        unit: '分钟',
        completedAt: '2026-12-26T19:05:00+08:00',
      },
    ],
    pbEvents: [],
    optionalAssignmentSummary: { assigned: [], swapped: false, completed: 0 },
    incompleteReasons: [],
    challengeSummary: {
      done: 1,
      total: 1,
      firstTryCorrect: 1,
      newlyMastered: 1,
      masteredHint: '已攻克',
      ratio: '1/1',
    },
    mathSummary: { tutoringCount: 1, items: [{ sessionId: 'math-1' }] },
    englishSummary: { sentenceCount: 4, retryWords: ['usually'], items: [{ sessionId: 'eng-1' }] },
    summary: '今天按计划完成了英语和阅读',
    attentionItems: [],
    dadNote: null,
    tomorrowNote: null,
    aiService: { status: 'ok' },
    dadNoteTranscriptionAvailable: false,
    generatedAt: '2026-12-26T20:18:00+08:00',
    sourceVersion: 3,
    ...overrides,
  }
}

function weekPlanForDate(businessDate: string, items: WeeklyPlanItem[]): WeeklyPlan {
  return {
    weekStart: '2026-12-21',
    weekEnd: '2026-12-27',
    status: 'saved',
    version: 2,
    editable: false,
    days: [
      {
        businessDate,
        editable: false,
        isRestDay: items.length === 0,
        items,
        mandatoryCount: items.length,
        poolCount: 0,
        expectedDrawCount: 0,
      },
    ],
  }
}

function weekPlanForDec26(extraItems: WeeklyPlanItem[] = []): WeeklyPlan {
  return weekPlanForDate('2026-12-26', [
    planItem('p-26-english-daily', '英语', 'english_daily', 'MANDATORY', 'completed', 1),
    planItem('p-26-reading', '阅读', 'reading', 'MANDATORY', 'completed', 2),
    ...extraItems,
  ])
}

describe('真实后端日报扁平计划明细', () => {
  it('filterReportDto 在 mustItems 缺省时保持 undefined，数组时仍过滤旧学科并放行英语阅读', () => {
    const missing = filterReportDto(
      realBackendReport({
        weeklyPlanSummary: {
          ...realBackendReport().weeklyPlanSummary,
          mustTotal: 2,
        },
      }),
    )
    expect(missing.weeklyPlanSummary.mustItems).toBeUndefined()
    expect(missing.weeklyPlanSummary.mustTotal).toBe(2)

    const filtered = filterReportDto(
      realBackendReport({
        weeklyPlanSummary: {
          ...realBackendReport().weeklyPlanSummary,
          mustItems: ['英语', '阅读', '数学', '英文'],
          mustTotal: 4,
        },
      }),
    )
    expect(filtered.weeklyPlanSummary.mustItems).toEqual(['英语', '阅读'])
    expect(filtered.weeklyPlanSummary.mustTotal).toBe(2)
  })

  it('GET /reports 缺 mustItems 时仍拉取一次周计划并渲染扁平英语阅读', async () => {
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport())
    setMockWeeklyPlanOverride('2026-12-21', weekPlanForDec26())
    const report = await fetchReport('2026-12-26')
    expect(weeklyPlanCount()).toBe(1)
    expect(report.plan.detailsAvailable).toBe(true)
    expect(report.plan.items.map((item) => item.name)).toEqual(['英语', '阅读'])
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('12 月 26 日')).toBeInTheDocument()
    expect(screen.getByText('✓ 计划 2/2')).toBeInTheDocument()
    expect(screen.getByText('英语')).toBeInTheDocument()
    expect(screen.getByText('20 分钟')).toBeInTheDocument()
    expect(screen.getByText('阅读')).toBeInTheDocument()
    expect(screen.getByText('30 分钟')).toBeInTheDocument()
    expectNoLegacyPlanCopy()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
    expect(screen.queryByText('usually')).not.toBeInTheDocument()
  })

  it('mustItems 为空数组时仍按周计划列出全部可见项', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-26',
      realBackendReport({
        weeklyPlanSummary: {
          ...realBackendReport().weeklyPlanSummary,
          mustItems: [],
        },
      }),
    )
    setMockWeeklyPlanOverride('2026-12-21', weekPlanForDec26())
    const report = await fetchReport('2026-12-26')
    expect(weeklyPlanCount()).toBe(1)
    expect(report.plan.items.map((item) => item.name)).toEqual(['英语', '阅读'])
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)
  })

  it('mustItems 非空但不完整时仍以周计划全量可见项为准', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-26',
      realBackendReport({
        weeklyPlanSummary: {
          ...realBackendReport().weeklyPlanSummary,
          mustItems: ['英语'],
          mustTotal: 1,
        },
      }),
    )
    setMockWeeklyPlanOverride('2026-12-21', weekPlanForDec26())
    const report = await fetchReport('2026-12-26')
    expect(report.plan.items.map((item) => item.name)).toEqual(['英语', '阅读'])
    expect(report.planTotal).toBe(2)

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('✓ 计划 2/2')).toBeInTheDocument()
    expect(screen.getByText('30 分钟')).toBeInTheDocument()
    expectNoLegacyPlanCopy()
  })

  it('周计划合并写入全部可见项，含旧 OPTIONAL_POOL，并按 displayOrder、id 去重排序', () => {
    const dto = parseReport(realBackendReport())
    const view = adaptReport(filterReportDto(dto))
    const plan = weekPlanForDec26([
      planItem('p-26-piano', '钢琴', 'piano', 'MANDATORY', 'completed', 4),
      planItem('p-26-rope', '跳绳', 'rope', 'OPTIONAL_POOL', 'completed', 3),
      planItem('p-26-custom', '手工', 'custom-craft', 'MANDATORY', 'completed', 5),
      planItem('p-26-math', '数学', 'math', 'MANDATORY', 'completed', 6),
      planItem('p-26-old-en', '英文', 'english', 'MANDATORY', 'completed', 7),
      planItem('p-26-dance', '舞蹈', 'dance', 'OPTIONAL_POOL', 'candidate', 8),
      planItem('p-26-rope', '跳绳重复', 'rope', 'OPTIONAL_POOL', 'pending', 9),
    ])
    const merged = mergeWeeklyPlanIntoReport(view, plan)
    expect(merged.plan.items.map((item) => item.name)).toEqual(['英语', '阅读', '跳绳', '钢琴', '手工', '舞蹈'])
    expect(merged.plan.items.find((item) => item.name === '舞蹈')?.status).toBe('pending')
    expect(merged.planDone).toBe(5)
    expect(merged.planTotal).toBe(6)
    expect(merged.plan.detailsAvailable).toBe(true)
  })

  it('12-25 即使 mustItems 为空且跳绳为 OPTIONAL_POOL 也显示 1/1', async () => {
    await loginSession()
    const reportDto = {
      ...(buildMockReport('2026-12-25') as ReportDto),
      weeklyPlanSummary: {
        ...(buildMockReport('2026-12-25') as ReportDto).weeklyPlanSummary,
        mustItems: [],
      },
    }
    setMockReportOverride('2026-12-25', reportDto)
    setMockWeeklyPlanOverride(
      '2026-12-21',
      weekPlanForDate('2026-12-25', [planItem('p-25-rope', '跳绳', 'rope', 'OPTIONAL_POOL', 'completed', 1)]),
    )
    const report = await fetchReport('2026-12-25')
    expect(report.plan.items).toEqual([
      expect.objectContaining({ id: 'p-25-rope', name: '跳绳', status: 'completed' }),
    ])
    expect(report.planDone).toBe(1)
    expect(report.planTotal).toBe(1)

    renderApp('/report/2026-12-25')
    expect(await screen.findByText('12 月 25 日')).toBeInTheDocument()
    expect(screen.getByText('✓ 计划 1/1')).toBeInTheDocument()
    expect(screen.getByText('86 个')).toBeInTheDocument()
    expect(screen.getAllByText('跳绳').length).toBeGreaterThan(0)
    expectNoLegacyPlanCopy()
  })

  it('多个 candidate 项按待完成计入分母，完成数只统计 completed', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-26',
      realBackendReport({
        checkInSummary: {
          status: 'incomplete',
          completedAt: null,
          streakDays: 6,
          planDone: 1,
          planTotal: 3,
        },
      }),
    )
    setMockWeeklyPlanOverride(
      '2026-12-21',
      weekPlanForDate('2026-12-26', [
        planItem('p-26-rope', '跳绳', 'rope', 'OPTIONAL_POOL', 'completed', 1),
        planItem('p-26-dance', '舞蹈', 'dance', 'OPTIONAL_POOL', 'candidate', 2),
        planItem('p-26-juggle', '颠球', 'juggling', 'OPTIONAL_POOL', 'candidate', 3),
      ]),
    )
    const report = await fetchReport('2026-12-26')
    expect(report.plan.items.map((item) => [item.name, item.status])).toEqual([
      ['跳绳', 'completed'],
      ['舞蹈', 'pending'],
      ['颠球', 'pending'],
    ])
    expect(report.planDone).toBe(1)
    expect(report.planTotal).toBe(3)

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('计划 1/3')).toBeInTheDocument()
    expect(screen.getByText('跳绳')).toBeInTheDocument()
    expect(screen.getByText('舞蹈')).toBeInTheDocument()
    expect(screen.getByText('颠球')).toBeInTheDocument()
    expect(screen.getAllByText('未完成').length).toBeGreaterThanOrEqual(2)
    expectNoLegacyPlanCopy()
  })

  it('学习过滤去掉旧学科和 removed 后，顶部进度与下方可见项保持一致', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-26',
      realBackendReport({
        weeklyPlanSummary: {
          ...realBackendReport().weeklyPlanSummary,
          mustDone: 2,
          mustTotal: 2,
          mustItems: ['数学', '英文'],
        },
      }),
    )
    setMockWeeklyPlanOverride(
      '2026-12-21',
      weekPlanForDec26([
        planItem('p-26-math', '数学', 'math', 'MANDATORY', 'completed', 3),
        planItem('p-26-old-en', '英文', 'english', 'MANDATORY', 'completed', 4),
        planItem('p-26-removed', '钢琴', 'piano', 'MANDATORY', 'removed', 5),
      ]),
    )
    const filtered = filterWeeklyPlan(weekPlanForDec26([planItem('p-26-removed', '钢琴', 'piano', 'MANDATORY', 'removed', 5)]))
    expect(filtered.days[0]?.items.map((item) => item.name)).toEqual(['英语', '阅读'])

    const report = await fetchReport('2026-12-26')
    expect(report.plan.items.map((item) => item.name)).toEqual(['英语', '阅读'])
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('✓ 计划 2/2')).toBeInTheDocument()
    expect(screen.getByText('20 分钟')).toBeInTheDocument()
    expect(screen.getByText('30 分钟')).toBeInTheDocument()
    expect(screen.queryByText('数学')).not.toBeInTheDocument()
    expect(screen.queryByText('英文')).not.toBeInTheDocument()
    expect(screen.queryByText('钢琴')).not.toBeInTheDocument()
    expectNoLegacyPlanCopy()
  })

  it('补拉周计划失败时保留日报事实和当日进度，并提示计划明细暂不可用', async () => {
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport())
    setMockWeeklyPlanFailure('2026-12-21')
    const report = await fetchReport('2026-12-26')
    expect(report.plan.detailsAvailable).toBe(false)
    expect(report.plan.items).toEqual([])
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)
    expect(report.summary).toBe('今天按计划完成了英语和阅读')

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('12 月 26 日')).toBeInTheDocument()
    expect(screen.getByText('✓ 计划 2/2')).toBeInTheDocument()
    expect(screen.getByText('计划明细暂不可用')).toBeInTheDocument()
    expect(screen.getByText('20 分钟')).toBeInTheDocument()
    expect(screen.getByText('30 分钟')).toBeInTheDocument()
    expect(screen.queryByText('今天休息')).not.toBeInTheDocument()
    expectNoLegacyPlanCopy()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
  })

  it('周计划缺少当日时保留日报进度并提示计划明细暂不可用', async () => {
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport())
    setMockWeeklyPlanOverride('2026-12-21', weekPlanForDate('2026-12-25', [planItem('p-25-rope', '跳绳', 'rope', 'OPTIONAL_POOL')]))
    const report = await fetchReport('2026-12-26')
    expect(weeklyPlanCount()).toBe(2)
    expect(report.plan.detailsAvailable).toBe(false)
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)
  })

  it('日报有进度但周计划当日为空时重试一次，成功后展示明细', async () => {
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport())
    setMockWeeklyPlanSequence('2026-12-21', [weekPlanForDate('2026-12-26', []), weekPlanForDec26()])
    const report = await fetchReport('2026-12-26')
    expect(weeklyPlanCount()).toBe(2)
    expect(report.plan.detailsAvailable).toBe(true)
    expect(report.plan.items.map((item) => item.name)).toEqual(['英语', '阅读'])
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)
  })

  it('日报有进度但周计划重试后仍缺项时保留摘要并标明明细不可用', async () => {
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport())
    setMockWeeklyPlanOverride('2026-12-21', weekPlanForDate('2026-12-26', []))
    const report = await fetchReport('2026-12-26')
    expect(weeklyPlanCount()).toBe(2)
    expect(report.plan.detailsAvailable).toBe(false)
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('✓ 计划 2/2')).toBeInTheDocument()
    expect(screen.getByText('计划明细暂不可用')).toBeInTheDocument()
    expect(screen.queryByText('今天休息')).not.toBeInTheDocument()
  })

  it('周计划成功且当日为空、日报无进度时按休息日清零进度', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-26',
      realBackendReport({
        checkInSummary: {
          status: 'rest',
          completedAt: null,
          streakDays: 6,
          planDone: 0,
          planTotal: 0,
        },
      }),
    )
    setMockWeeklyPlanOverride('2026-12-21', weekPlanForDate('2026-12-26', []))
    const report = await fetchReport('2026-12-26')
    expect(weeklyPlanCount()).toBe(1)
    expect(report.plan.detailsAvailable).toBe(true)
    expect(report.plan.items).toEqual([])
    expect(report.planDone).toBe(0)
    expect(report.planTotal).toBe(0)

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('12 月 26 日')).toBeInTheDocument()
    expect(screen.getByText(/连续打卡 \d+ 天 · 计划 0\/0/)).toBeInTheDocument()
    expect(screen.queryByText('计划明细暂不可用')).not.toBeInTheDocument()
  })

  it('切日时旧周计划响应不会覆盖新日期状态', async () => {
    const user = userEvent.setup()
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport())
    setMockWeeklyPlanOverride('2026-12-21', {
      ...weekPlanForDec26(),
      days: [
        ...weekPlanForDec26().days,
        {
          businessDate: '2026-12-25',
          editable: false,
          isRestDay: false,
          items: [planItem('p-25-rope', '跳绳', 'rope', 'OPTIONAL_POOL', 'completed', 1)],
          mandatoryCount: 1,
          poolCount: 0,
          expectedDrawCount: 0,
        },
      ],
    })
    renderApp('/report/2026-12-26')
    expect(await screen.findByText('12 月 26 日')).toBeInTheDocument()
    expect(screen.getByText('20 分钟')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '前一天' }))
    expect(await screen.findByText('12 月 25 日')).toBeInTheDocument()
    expect(screen.getByText('86 个')).toBeInTheDocument()
    expect(screen.getByText('✓ 计划 1/1')).toBeInTheDocument()
    expect(screen.queryByText('12 月 26 日')).not.toBeInTheDocument()
    expect(screen.queryByText('20 分钟')).not.toBeInTheDocument()
  })

  it('迟到的低 sourceVersion 日报不会覆盖更新快照', async () => {
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport({ sourceVersion: 5 }))
    setMockWeeklyPlanOverride('2026-12-21', weekPlanForDec26())
    const fresh = await fetchReport('2026-12-26')
    expect(fresh.sourceVersion).toBe(5)

    setMockReportOverride(
      '2026-12-26',
      realBackendReport({
        sourceVersion: 4,
        summary: '过期摘要',
        checkInSummary: {
          status: 'incomplete',
          completedAt: null,
          streakDays: 1,
          planDone: 0,
          planTotal: 2,
        },
      }),
    )
    const stale = await fetchReport('2026-12-26')
    expect(stale.sourceVersion).toBe(5)
    expect(stale.summary).toBe('今天按计划完成了英语和阅读')
    expect(stale.planDone).toBe(2)
  })

  it('关闭态继续隐藏数学与 AI 英文跟读卡片', async () => {
    await loginSession()
    setMockReportOverride('2026-12-24', {
      ...(buildMockReport('2026-12-24') as ReportDto),
      mathSummary: { tutoringCount: 1, items: [{ sessionId: 'math-1' }] },
      englishSummary: { sentenceCount: 4, retryWords: ['usually'], items: [{ sessionId: 'eng-1' }] },
      challengeSummary: {
        done: 1,
        total: 1,
        firstTryCorrect: 1,
        newlyMastered: 1,
        masteredHint: '已攻克',
        ratio: '1/1',
      },
    })
    renderApp('/report/2026-12-24')
    expect(await screen.findByText('20 分钟')).toBeInTheDocument()
    expect(screen.getByText('英语')).toBeInTheDocument()
    expect(screen.getByText('30 分钟')).toBeInTheDocument()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
    expect(screen.queryByText(/开始跟读|继续学习|今日挑战/)).not.toBeInTheDocument()
  })
})
