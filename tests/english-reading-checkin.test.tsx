import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchReport, fetchSession, fetchWeeklyPlan, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { adaptReport, resolveActivityKind } from '../src/api/adapt'
import { parseReport } from '../src/api/validate'
import { filterReportDto, filterWeeklyPlan } from '../src/api/learningFilter'
import { isLearningActivity, LEARNING_COPY_RE } from '../src/app/featureFlags'
import { sanitizeReturnPath } from '../src/app/safeRedirect'
import { buildMockReport, toNoteDto } from '../src/api/mock/data'
import { getMockRequestedPaths, seedMockNote, setMockReportOverride, setMockWeeklyPlanOverride } from '../src/api/mock/server'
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

function baseSample(overrides: Partial<ReportDto> = {}): ReportDto {
  const report = buildMockReport('2026-12-24') as ReportDto
  return {
    ...report,
    mathSummary: null,
    englishSummary: null,
    challengeSummary: null,
    ...overrides,
  }
}

function englishReadingItem(
  id: string,
  name: string,
  code: string,
  status: WeeklyPlanItem['status'],
  displayOrder: number,
): WeeklyPlanItem {
  return {
    id,
    activityTypeId: `type-${code}`,
    code,
    name,
    category: 'interest',
    requirementType: 'MANDATORY',
    displayOrder,
    status,
    locked: status === 'completed',
  }
}

function englishReadingWeek(
  businessDate: string,
  englishStatus: WeeklyPlanItem['status'],
  readingStatus: WeeklyPlanItem['status'],
): WeeklyPlan {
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
        isRestDay: false,
        items: [
          englishReadingItem('p-en', '英语', 'english_daily', englishStatus, 1),
          englishReadingItem('p-rd', '阅读', 'reading', readingStatus, 2),
        ],
        mandatoryCount: 2,
        poolCount: 0,
        expectedDrawCount: 0,
      },
    ],
  }
}

function pendingEnglishReading(businessDate = '2026-12-23'): ReportDto {
  return baseSample({
    businessDate,
    checkInSummary: {
      status: 'incomplete',
      completedAt: null,
      streakDays: 5,
      planDone: 0,
      planTotal: 2,
    },
    weeklyPlanSummary: {
      ...(buildMockReport('2026-12-24') as ReportDto).weeklyPlanSummary,
      mustDone: 0,
      mustTotal: 2,
      mustItems: ['英语', '阅读'],
    },
    activitySummary: [],
    pbEvents: [],
    attentionItems: [],
  })
}

describe('英语阅读过滤规则', () => {
  it('LEARNING_COPY_RE 删除英语并保留旧学习特征词', () => {
    expect(LEARNING_COPY_RE.test('英语')).toBe(false)
    expect(LEARNING_COPY_RE.test('今天英语练习了20分钟')).toBe(false)
    expect(LEARNING_COPY_RE.test('数学')).toBe(true)
    expect(LEARNING_COPY_RE.test('英文')).toBe(true)
    expect(LEARNING_COPY_RE.test('跟读')).toBe(true)
    expect(LEARNING_COPY_RE.test('错题')).toBe(true)
    expect(LEARNING_COPY_RE.test('今日挑战')).toBe(true)
    expect(LEARNING_COPY_RE.test('单词')).toBe(true)
    expect(LEARNING_COPY_RE.test('做题')).toBe(true)
  })

  it('english_daily 与 reading 放行，math/english/learning 继续拦截', () => {
    expect(isLearningActivity({ code: 'english_daily', name: '英语', category: 'interest' })).toBe(false)
    expect(isLearningActivity({ code: 'reading', name: '阅读', category: 'interest' })).toBe(false)
    expect(isLearningActivity({ name: '英语' })).toBe(false)
    expect(isLearningActivity({ name: '阅读' })).toBe(false)
    expect(isLearningActivity({ code: 'math', name: '数学' })).toBe(true)
    expect(isLearningActivity({ code: 'english', name: '英文' })).toBe(true)
    expect(isLearningActivity({ code: 'english', name: '英语' })).toBe(true)
    expect(isLearningActivity({ name: '数学' })).toBe(true)
    expect(isLearningActivity({ name: '英文' })).toBe(true)
    expect(isLearningActivity({ code: 'custom-phonics', name: '拼音', category: 'learning' })).toBe(true)
    expect(isLearningActivity({ name: '口算', metricType: 'learning' })).toBe(true)
  })

  it('周计划与日报过滤保留英语阅读，并继续丢掉旧学科项', () => {
    const plan: WeeklyPlan = {
      weekStart: '2026-12-21',
      weekEnd: '2026-12-27',
      status: 'saved',
      version: 1,
      editable: false,
      days: [
        {
          businessDate: '2026-12-24',
          editable: false,
          isRestDay: false,
          items: [
            {
              id: 'i-en',
              activityTypeId: 't-en',
              code: 'english_daily',
              name: '英语',
              category: 'interest',
              requirementType: 'MANDATORY',
              displayOrder: 1,
              status: 'pending',
              locked: false,
            },
            {
              id: 'i-rd',
              activityTypeId: 't-rd',
              code: 'reading',
              name: '阅读',
              category: 'interest',
              requirementType: 'OPTIONAL_POOL',
              displayOrder: 2,
              status: 'pending',
              locked: false,
            },
            {
              id: 'i-math',
              activityTypeId: 't-math',
              code: 'math',
              name: '数学',
              category: 'learning',
              requirementType: 'MANDATORY',
              displayOrder: 3,
              status: 'pending',
              locked: false,
            },
            {
              id: 'i-old',
              activityTypeId: 't-old',
              code: 'english',
              name: '英文',
              category: 'learning',
              requirementType: 'MANDATORY',
              displayOrder: 4,
              status: 'pending',
              locked: false,
            },
          ],
          mandatoryCount: 3,
          poolCount: 1,
          expectedDrawCount: 1,
        },
      ],
    }
    const filteredPlan = filterWeeklyPlan(plan)
    expect(filteredPlan.days[0]?.items.map((item) => item.name)).toEqual(['英语', '阅读'])
    expect(filteredPlan.days[0]?.mandatoryCount).toBe(2)
    expect(filteredPlan.days[0]?.poolCount).toBe(0)

    const filteredReport = filterReportDto(
      baseSample({
        weeklyPlanSummary: {
          ...(buildMockReport('2026-12-24') as ReportDto).weeklyPlanSummary,
          mustItems: ['英语', '阅读', '数学', '英文'],
          mustTotal: 4,
          choiceLabel: '阅读 → 英文',
        },
        optionalAssignmentSummary: { assigned: ['阅读', '数学'], fromItem: '英语', toItem: '英文', done: 0, total: 1 },
        incompleteReasons: [
          {
            id: 'reason-mix',
            items: ['英语', '数学'],
            createdAt: '2026-12-24T18:00:00+08:00',
            transcript: '英语还没练完',
            reasonTag: '已说明原因',
            hasVoice: false,
            durationSec: null,
            completedLater: false,
            contentDeleted: false,
          },
        ],
        activitySummary: [
          { name: '英语', code: 'english_daily', value: 20, unit: '分钟' },
          { name: '阅读', code: 'reading', value: 30, unit: '分钟' },
          { name: '英文', code: 'english', value: 3, unit: '句' },
          { name: '数学', code: 'math', value: 1, unit: '题' },
        ],
        mathSummary: { tutoringCount: 1 },
        englishSummary: { sentenceCount: 4, retryWords: ['usually'] },
        challengeSummary: { done: 1, total: 1, firstTryCorrect: 1, newlyMastered: 0, masteredHint: null, ratio: '1/1' },
      }),
    )
    expect(filteredReport.weeklyPlanSummary.mustItems).toEqual(['英语', '阅读'])
    expect(filteredReport.weeklyPlanSummary.choiceLabel).toBe('阅读')
    expect(filteredReport.optionalAssignmentSummary?.assigned).toEqual(['阅读'])
    expect(filteredReport.optionalAssignmentSummary?.fromItem).toBe('英语')
    expect(filteredReport.optionalAssignmentSummary?.toItem).toBeNull()
    expect(filteredReport.incompleteReasons[0]?.items).toEqual(['英语'])
    expect(filteredReport.activitySummary.map((item) => item.name)).toEqual(['英语', '阅读'])
    expect(filteredReport.mathSummary).toBeNull()
    expect(filteredReport.englishSummary).toBeNull()
    expect(filteredReport.challengeSummary).toBeNull()
  })
})

describe('图标映射优先级', () => {
  it('可靠 code、iconKey 或明确 kind 优先', () => {
    expect(resolveActivityKind({ name: '晨读', code: 'english_daily' })).toBe('english_daily')
    expect(resolveActivityKind({ name: '课外书', iconKey: 'reading' })).toBe('reading')
    expect(resolveActivityKind({ name: '练习', kind: 'english_daily' })).toBe('english_daily')
    expect(resolveActivityKind({ name: '钢琴课', code: 'piano' })).toBe('piano')
  })

  it('缺少身份字段时精确匹配英语阅读作为展示回退', () => {
    expect(resolveActivityKind({ name: '英语' })).toBe('english_daily')
    expect(resolveActivityKind({ name: '阅读' })).toBe('reading')
    expect(resolveActivityKind({ name: '英语口语' })).toBe('other')
  })

  it('已知 custom 项目保留自定义图标，不按名称改写身份', () => {
    expect(resolveActivityKind({ name: '英语', code: 'custom' })).toBe('other')
    expect(resolveActivityKind({ name: '阅读', code: 'custom-book' })).toBe('other')
    expect(resolveActivityKind({ name: '英语', kind: 'custom' })).toBe('other')
  })

  it('仅凭名称不推断单位、PB 或学习详情链接', () => {
    const view = adaptReport(
      parseReport(
        baseSample({
          activitySummary: [{ name: '英语', value: 3, unit: '次', isBreakthrough: false }],
          pbEvents: [],
          englishSummary: { sentenceCount: 5, retryWords: ['usually'] },
        }),
      ),
    )
    expect(view.interests[0]).toMatchObject({
      kind: 'english_daily',
      name: '英语',
      result: '3 次',
      newPb: false,
    })
    expect(view.english).toBeNull()
  })
})

describe('英语阅读联调样例', () => {
  it('英语阅读均未完成时今日计划显示两项且进度 0/2', async () => {
    await loginSession()
    setMockReportOverride('2026-12-23', pendingEnglishReading())
    setMockWeeklyPlanOverride('2026-12-21', englishReadingWeek('2026-12-23', 'pending', 'pending'))
    renderApp('/report')
    expect(await screen.findByText('计划 0/2')).toBeInTheDocument()
    expect(screen.getByText('英语')).toBeInTheDocument()
    expect(screen.getByText('阅读')).toBeInTheDocument()
    expect(screen.getAllByText('未完成')).toHaveLength(2)
    expect(screen.getByText(/连续打卡 .* 计划 0\/2/)).toBeInTheDocument()
    expect(screen.queryByText('必打卡')).not.toBeInTheDocument()
  })

  it('英语 20 分钟完成后今日计划 1/2 且活动区显示英语 20 分钟', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-23',
      baseSample({
        businessDate: '2026-12-23',
        checkInSummary: {
          status: 'incomplete',
          completedAt: null,
          streakDays: 5,
          planDone: 1,
          planTotal: 2,
        },
        weeklyPlanSummary: {
          ...(buildMockReport('2026-12-24') as ReportDto).weeklyPlanSummary,
          mustDone: 1,
          mustTotal: 2,
          mustItems: ['英语', '阅读'],
        },
        activitySummary: [
          {
            id: 'english-daily',
            code: 'english_daily',
            iconKey: 'english_daily',
            name: '英语',
            value: 20,
            unit: '分钟',
            completedAt: '2026-12-23T18:20:00+08:00',
          },
        ],
        pbEvents: [],
      }),
    )
    setMockWeeklyPlanOverride('2026-12-21', englishReadingWeek('2026-12-23', 'completed', 'pending'))
    renderApp('/report')
    expect(await screen.findByText('20 分钟')).toBeInTheDocument()
    expect(screen.getByText('英语')).toBeInTheDocument()
    expect(screen.getByText('计划 1/2')).toBeInTheDocument()
    expect(document.querySelector('[data-icon="english_daily"]')).not.toBeNull()
  })

  it('阅读 30 分钟完成并突破后今日计划 2/2 且显示新 PB', async () => {
    await loginSession()
    setMockReportOverride('2026-12-23', { ...baseSample(), businessDate: '2026-12-23' })
    setMockWeeklyPlanOverride('2026-12-21', englishReadingWeek('2026-12-23', 'completed', 'completed'))
    renderApp('/report')
    expect(await screen.findByText('30 分钟')).toBeInTheDocument()
    expect(screen.getByText('✓ 计划 2/2')).toBeInTheDocument()
    const interest = screen.getByText('今日记录').closest('section') as HTMLElement
    expect(within(interest).getByText('★ 新纪录')).toBeInTheDocument()
    expect(within(interest).getByText('比上次多 10 分钟')).toBeInTheDocument()
    expect(document.querySelector('[data-icon="reading"]')).not.toBeNull()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
  })

  it('返回非空 englishSummary 时关闭态仍不展示 AI 英文跟读', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-23',
      baseSample({
        businessDate: '2026-12-23',
        englishSummary: {
          sentenceCount: 4,
          retryWords: ['usually'],
          detail: '四句跟读已提交',
          items: [{ sessionId: 'eng-usually', title: 'I usually get up at seven.' }],
        },
        mathSummary: { tutoringCount: 1, items: [{ sessionId: 'math-1' }] },
        challengeSummary: {
          done: 1,
          total: 1,
          firstTryCorrect: 1,
          newlyMastered: 1,
          masteredHint: '已攻克',
          ratio: '1/1',
        },
      }),
    )
    const view = adaptReport(parseReport(filterReportDto(baseSample({ englishSummary: { sentenceCount: 4 } }))))
    expect(view.english).toBeNull()
    expect(view.math).toBeNull()
    setMockWeeklyPlanOverride('2026-12-21', englishReadingWeek('2026-12-23', 'completed', 'completed'))
    renderApp('/report')
    expect(await screen.findByText('20 分钟')).toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
    expect(screen.queryByText('usually')).not.toBeInTheDocument()
    expect(screen.queryByText(/开始跟读|继续学习|今日挑战/)).not.toBeInTheDocument()
  })

  it('英语未完成说明与爸爸留言并存，留言内容不受过滤', async () => {
    const user = userEvent.setup()
    await loginSession()
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-23',
        version: 1,
        content: '今天英语也要坚持练一会儿',
        audioKey: null,
        durationSec: null,
      }),
    )
    setMockReportOverride(
      '2026-12-23',
      {
        ...pendingEnglishReading('2026-12-23'),
        incompleteReasons: [
          {
            id: 'reason-english',
            items: ['英语'],
            createdAt: '2026-12-23T18:40:00+08:00',
            transcript: '今天英语作业有点多，还没练完。',
            reasonTag: '已说明原因',
            hasVoice: false,
            durationSec: null,
            completedLater: false,
            contentDeleted: false,
          },
        ],
        attentionItems: ['可以问问英语练习卡在哪一段。'],
      },
    )
    setMockWeeklyPlanOverride('2026-12-21', englishReadingWeek('2026-12-23', 'pending', 'pending'))
    renderApp('/report')
    expect(await screen.findByText('“今天英语作业有点多，还没练完。”')).toBeInTheDocument()
    expect(screen.getByText(/英语 · 已说明原因/)).toBeInTheDocument()
    expect(screen.queryByText('可以问问英语练习卡在哪一段。')).not.toBeInTheDocument()
    expect(screen.queryByText('今日关注')).not.toBeInTheDocument()
    expect(screen.getByText('爸爸留的话')).toBeInTheDocument()
    expect(screen.getByText('今天英语也要坚持练一会儿')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '✎ 修改' }))
    expect(await screen.findByDisplayValue('今天英语也要坚持练一会儿')).toBeInTheDocument()
  })
})

describe('英语阅读关闭边界', () => {
  it('fetchReport 与 fetchWeeklyPlan 放行英语阅读并拦截旧学科', async () => {
    await loginSession()
    const report = await fetchReport('2026-12-24')
    expect(report.plan.items.map((item) => item.name)).toEqual(['钢琴', '颠球', '手工', '英语', '阅读'])
    expect(report.interests.map((item) => item.kind)).toEqual(['english_daily', 'reading'])
    expect(report.english).toBeNull()
    expect(report.math).toBeNull()
    const plan = await fetchWeeklyPlan('2026-12-21')
    const names = plan.days.flatMap((day) => day.items.map((item) => item.name))
    expect(names).toContain('英语')
    expect(names).toContain('阅读')
    expect(names).not.toContain('数学')
    expect(names).not.toContain('英文')
  })

  it('旧详情路由与登录回跳白名单继续拦截', async () => {
    await loginSession()
    renderApp('/report/2026-12-24/english/eng-usually')
    expect(await screen.findByText('12 月 24 日')).toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
    expect(getMockRequestedPaths().some((path) => path.includes('/math/') || path.includes('/english/'))).toBe(false)
    expect(sanitizeReturnPath('/report/2026-12-24/english/eng-usually')).toBe('/report/2026-12-24')
    expect(sanitizeReturnPath('/report/2026-12-24/math/math-pencils')).toBe('/report/2026-12-24')
  })

  it('周计划页只读展示英语阅读且不含编辑保存入口', async () => {
    await loginSession()
    renderApp('/report/2026-12-23/week')
    expect(await screen.findByText('本周计划')).toBeInTheDocument()
    expect(screen.getAllByText('英语').length).toBeGreaterThan(0)
    expect(screen.getAllByText('阅读').length).toBeGreaterThan(0)
    expect(screen.queryByText('必打卡')).not.toBeInTheDocument()
    expect(screen.queryByText('选择池')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /保存|编辑本周|安排好啦/ })).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
    expect(screen.queryByText('数学')).not.toBeInTheDocument()
  })
})
