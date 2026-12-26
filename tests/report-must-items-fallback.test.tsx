import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchReport, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { adaptReport, mergeWeeklyPlanIntoReport } from '../src/api/adapt'
import { parseReport } from '../src/api/validate'
import { filterReportDto } from '../src/api/learningFilter'
import { buildMockReport } from '../src/api/mock/data'
import {
  getMockRequestedPaths,
  setMockReportOverride,
  setMockWeeklyPlanFailure,
  setMockWeeklyPlanOverride,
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
): WeeklyPlanItem {
  return {
    id,
    activityTypeId: `type-${code}`,
    code,
    name,
    category: code === 'math' || code === 'english' ? 'learning' : 'interest',
    requirementType,
    displayOrder: 1,
    status,
    locked: true,
  }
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
    optionalAssignmentSummary: null,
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

function weekPlanForDec26(extraItems: WeeklyPlanItem[] = []): WeeklyPlan {
  return {
    weekStart: '2026-12-21',
    weekEnd: '2026-12-27',
    status: 'saved',
    version: 2,
    editable: false,
    days: [
      {
        businessDate: '2026-12-26',
        editable: false,
        isRestDay: false,
        items: [
          planItem('p-26-english-daily', '英语', 'english_daily', 'MANDATORY'),
          planItem('p-26-reading', '阅读', 'reading', 'MANDATORY'),
          ...extraItems,
        ],
        mandatoryCount: 2 + extraItems.filter((item) => item.requirementType === 'MANDATORY').length,
        poolCount: extraItems.filter((item) => item.requirementType === 'OPTIONAL_POOL').length,
        expectedDrawCount: extraItems.some((item) => item.requirementType === 'OPTIONAL_POOL') ? 1 : 0,
      },
    ],
  }
}

describe('真实后端缺 mustItems 时的日报必打卡回填', () => {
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

  it('GET /reports 缺 mustItems 且进度 2/2 时补拉周计划并渲染英语阅读', async () => {
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport())
    setMockWeeklyPlanOverride('2026-12-21', weekPlanForDec26())
    const report = await fetchReport('2026-12-26')
    expect(getMockRequestedPaths()).toContain('/weekly-plans/2026-12-21')
    expect(report.plan.mustItems).toEqual(['英语', '阅读'])
    expect(report.plan.mustDone).toBe(2)
    expect(report.plan.mustTotal).toBe(2)
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('12 月 26 日 · 今天已打卡')).toBeInTheDocument()
    expect(screen.getByText('今日计划').parentElement).toHaveTextContent('2/2')
    expect(screen.getByText('英语、阅读')).toBeInTheDocument()
    expect(screen.getByText('必打卡')).toBeInTheDocument()
    expect(screen.getAllByText('2/2').length).toBeGreaterThan(0)
    expect(screen.queryByText('今天没有必打卡安排。')).not.toBeInTheDocument()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
    expect(screen.queryByText('usually')).not.toBeInTheDocument()
  })

  it('周计划合并写入可见必打卡，并在选择池缺摘要时保持选择口径', () => {
    const dto = parseReport(
      realBackendReport({
        optionalAssignmentSummary: null,
        weeklyPlanSummary: {
          ...realBackendReport().weeklyPlanSummary,
        },
      }),
    )
    const view = adaptReport(filterReportDto(dto))
    const plan = weekPlanForDec26([
      planItem('p-26-piano', '钢琴', 'piano', 'MANDATORY'),
      planItem('p-26-rope', '跳绳', 'rope', 'MANDATORY'),
      planItem('p-26-custom', '手工', 'custom-craft', 'MANDATORY'),
      planItem('p-26-math', '数学', 'math', 'MANDATORY'),
      planItem('p-26-old-en', '英文', 'english', 'MANDATORY'),
      planItem('p-26-dance', '舞蹈', 'dance', 'OPTIONAL_POOL', 'pending'),
    ])
    const merged = mergeWeeklyPlanIntoReport(view, plan, dto)
    expect(merged.plan.mustItems).toEqual(['英语', '阅读', '钢琴', '跳绳', '手工'])
    expect(merged.plan.mustTotal).toBe(5)
    expect(merged.plan.mustDone).toBe(5)
    expect(merged.plan.choiceTotal).toBe(1)
    expect(merged.plan.choiceDone).toBe(0)
    expect(merged.plan.choiceLabel).toBe('舞蹈')
    expect(merged.planDone).toBe(5)
    expect(merged.planTotal).toBe(6)
  })

  it('学习过滤去掉旧学科后，顶部进度与下方可见项保持一致', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-26',
      realBackendReport({
        weeklyPlanSummary: {
          ...realBackendReport().weeklyPlanSummary,
          mustDone: 2,
          mustTotal: 2,
          mustItems: ['数学', '英文'],
          choiceDone: 0,
          choiceTotal: 0,
        },
      }),
    )
    setMockWeeklyPlanOverride(
      '2026-12-21',
      weekPlanForDec26([
        planItem('p-26-math', '数学', 'math', 'MANDATORY'),
        planItem('p-26-old-en', '英文', 'english', 'MANDATORY'),
      ]),
    )
    const report = await fetchReport('2026-12-26')
    expect(report.plan.mustItems).toEqual(['英语', '阅读'])
    expect(report.plan.mustTotal).toBe(2)
    expect(report.planDone).toBe(2)
    expect(report.planTotal).toBe(2)

    renderApp('/report/2026-12-26')
    expect(await screen.findByText('今日计划')).toBeInTheDocument()
    expect(screen.getByText('今日计划').parentElement).toHaveTextContent('2/2')
    expect(screen.getByText('英语、阅读')).toBeInTheDocument()
    expect(screen.queryByText('今天没有必打卡安排。')).not.toBeInTheDocument()
    expect(screen.queryByText('数学')).not.toBeInTheDocument()
    expect(screen.queryByText('英文')).not.toBeInTheDocument()
  })

  it('补拉周计划失败且 planTotal > 0 时不出现顶部进度与空态文案矛盾', async () => {
    await loginSession()
    setMockReportOverride('2026-12-26', realBackendReport())
    setMockWeeklyPlanFailure('2026-12-21')
    renderApp('/report/2026-12-26')
    expect(await screen.findByText('12 月 26 日 · 今天已打卡')).toBeInTheDocument()
    expect(screen.getByText('今日计划').parentElement).toHaveTextContent('2/2')
    expect(screen.queryByText('今天没有必打卡安排。')).not.toBeInTheDocument()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
  })

  it('关闭态继续隐藏数学与 AI 英文跟读卡片', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-24',
      {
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
      },
    )
    renderApp('/report/2026-12-24')
    expect(await screen.findByText('英语 20 分钟')).toBeInTheDocument()
    expect(screen.getByText('英语、阅读')).toBeInTheDocument()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
    expect(screen.queryByText(/开始跟读|继续学习|今日挑战/)).not.toBeInTheDocument()
  })
})
