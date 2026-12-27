import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { adaptReport } from '../src/api/adapt'
import { parseReport } from '../src/api/validate'
import { buildMockReport, toNoteDto } from '../src/api/mock/data'
import { getMockRequestedPaths, seedMockNote, setMockReportOverride } from '../src/api/mock/server'
import type { ReportDto } from '../src/api/types'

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

function closedReport(overrides: Partial<ReportDto> = {}): ReportDto {
  return {
    ...(buildMockReport('2026-12-23') as ReportDto),
    mathSummary: null,
    englishSummary: null,
    challengeSummary: null,
    ...overrides,
  }
}

describe('MVP 关闭态日报兼容', () => {
  it('null 摘要样例可渲染且不出现学科块', async () => {
    await loginSession()
    setMockReportOverride('2026-12-23', closedReport())
    renderApp('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.getByText('她想告诉你')).toBeInTheDocument()
    expect(screen.getByText('今日记录')).toBeInTheDocument()
    expect(screen.queryByText('本周计划')).not.toBeInTheDocument()
    expect(screen.queryByText(/数学|英文|跟读|错题|今日挑战|单词|做题/)).not.toBeInTheDocument()
  })

  it('缺字段样例可渲染', async () => {
    await loginSession()
    const missing = { ...closedReport() } as Record<string, unknown>
    delete missing.mathSummary
    delete missing.englishSummary
    delete missing.challengeSummary
    setMockReportOverride('2026-12-23', missing)
    renderApp('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
  })

  it('旧响应含学科对象时关闭态忽略且不生成 retryWords', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-23',
      closedReport({
        mathSummary: { tutoringCount: 1, items: [{ sessionId: 'math-1' }] },
        englishSummary: { sentenceCount: 2, retryWords: ['usually'], items: [{ sessionId: 'eng-1' }] },
        challengeSummary: {
          done: 1,
          total: 1,
          firstTryCorrect: 1,
          newlyMastered: 1,
          masteredHint: '已攻克',
          ratio: '1/1',
        },
        attentionItems: ['可以再看看今天的数学卡点。'],
      }),
    )
    const view = adaptReport(
      parseReport(
        closedReport({
          mathSummary: { tutoringCount: 1, items: [{ sessionId: 'math-1' }] },
          englishSummary: { sentenceCount: 2, retryWords: ['usually'], items: [{ sessionId: 'eng-1' }] },
        }),
      ),
    )
    expect(view.math).toBeNull()
    expect(view.english).toBeNull()
    renderApp('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.queryByText('usually')).not.toBeInTheDocument()
    expect(screen.queryByText(/数学|英文|跟读|今日挑战/)).not.toBeInTheDocument()
  })

  it('休息日可展示爸爸留言且无报错', async () => {
    await loginSession()
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-20',
        version: 1,
        content: '休息日也想你',
        audioKey: null,
        durationSec: null,
      }),
    )
    renderApp('/report/2026-12-20')
    expect(await screen.findByText('12 月 20 日')).toBeInTheDocument()
    expect(screen.getByText('爸爸留的话')).toBeInTheDocument()
    expect(screen.getByText('休息日也想你')).toBeInTheDocument()
    expect(screen.getByText(/连续打卡 \d+ 天 · 计划 0\/0/)).toBeInTheDocument()
    expect(screen.queryByText('今天没有必打卡安排。')).not.toBeInTheDocument()
    expect(screen.queryByText('计划明细暂不可用')).not.toBeInTheDocument()
    expect(screen.queryByText('必打卡')).not.toBeInTheDocument()
    expect(screen.queryByText(/数学|英文|跟读/)).not.toBeInTheDocument()
  })
})

describe('MVP 关闭态路由守卫', () => {
  it('已登录直访旧数学详情回到同日日报且不请求旧接口', async () => {
    await loginSession()
    renderApp('/report/2026-12-23/math/session-1')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.queryByText('数学辅导')).not.toBeInTheDocument()
    expect(getMockRequestedPaths().some((path) => path.includes('/math/') || path.includes('/english/'))).toBe(false)
  })

  it('未登录直访旧英文详情，登录后回到同日日报', async () => {
    const user = userEvent.setup()
    renderApp('/report/2026-12-22/english/eng-school')
    const input = await screen.findByLabelText('家庭口令')
    await user.type(input, 'family-demo')
    await user.click(screen.getByRole('button', { name: '进入日报' }))
    expect(await screen.findByText('12 月 22 日')).toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
  })

  it('无效日期的旧详情链接回默认日报', async () => {
    await loginSession()
    renderApp('/report/2026-13-40/math/session-1')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
  })
})

describe('MVP 关闭态设置与周计划', () => {
  it('设置页不再展示隐私文案，也不含学科词', async () => {
    await loginSession()
    renderApp('/settings')
    expect(await screen.findByText('学习设备')).toBeInTheDocument()
    expect(screen.queryByText('隐私与数据期限')).not.toBeInTheDocument()
    expect(
      screen.queryByText('爸爸留言语音从目标日起保留 30 天。女儿未完成说明语音从首次确认起保留 30 天，修改不延长。'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/数学|英文|跟读|错题|今日挑战|单词|做题/)).not.toBeInTheDocument()
  })

  it('周计划只展示兴趣运动和自定义项', async () => {
    await loginSession()
    renderApp('/report/2026-12-23/week')
    expect(await screen.findByText('本周计划')).toBeInTheDocument()
    expect(screen.getAllByText('钢琴').length).toBeGreaterThan(0)
    expect(screen.getAllByText('舞蹈').length).toBeGreaterThan(0)
    expect(screen.getAllByText('跳绳').length).toBeGreaterThan(0)
    expect(screen.getAllByText('颠球').length).toBeGreaterThan(0)
    expect(screen.getByText('手工')).toBeInTheDocument()
    expect(screen.getAllByText('英语').length).toBeGreaterThan(0)
    expect(screen.getAllByText('阅读').length).toBeGreaterThan(0)
    expect(screen.queryByText(/数学|英文|跟读|错题|今日挑战|单词|做题/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /保存|编辑/ })).not.toBeInTheDocument()
  })
})
