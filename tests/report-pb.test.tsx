import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { adaptReport } from '../src/api/adapt'
import { parseReport } from '../src/api/validate'
import { buildMockReport } from '../src/api/mock/data'
import { setMockReportOverride } from '../src/api/mock/server'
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

function ropeDayReport(overrides: Partial<ReportDto> = {}): ReportDto {
  const base = buildMockReport('2026-12-25') as ReportDto
  return {
    ...base,
    ...overrides,
    activitySummary: overrides.activitySummary ?? base.activitySummary,
    pbEvents: overrides.pbEvents ?? base.pbEvents,
  }
}

function interestSection() {
  return screen.getByText('今日记录').closest('section') as HTMLElement
}

describe('日报兴趣记录按自身突破标记展示', () => {
  it('同一活动多条记录时，非突破的跳绳 86 不套用同名 PB 事件', () => {
    const view = adaptReport(parseReport(ropeDayReport()))
    const rope86 = view.interests.find((item) => item.result === '86 个')
    const rope120 = view.interests.find((item) => item.result === '120 个')
    expect(rope86).toMatchObject({ newPb: false, deltaLabel: null })
    expect(rope120).toMatchObject({ newPb: false, deltaLabel: null })
    expect(view.interests.some((item) => item.newPb)).toBe(false)
  })

  it('仅自身 isBreakthrough 为 true 的记录展示对应增量', () => {
    const view = adaptReport(
      parseReport(
        ropeDayReport({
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
              isBreakthrough: true,
              delta: 34,
              completedAt: '2026-12-25T22:34:00+08:00',
            },
          ],
        }),
      ),
    )
    expect(view.interests.find((item) => item.result === '86 个')).toMatchObject({
      newPb: false,
      deltaLabel: null,
    })
    expect(view.interests.find((item) => item.result === '120 个')).toMatchObject({
      newPb: true,
      deltaLabel: '比上次多 34',
    })
  })

  it('两条都不是突破时，即使存在同名 PB 事件也不标记新 PB', async () => {
    await loginSession()
    setMockReportOverride('2026-12-23', ropeDayReport({ businessDate: '2026-12-23' }))
    renderApp('/report')
    expect(await screen.findByText('今日记录')).toBeInTheDocument()
    const section = interestSection()
    expect(within(section).getByText('86 个')).toBeInTheDocument()
    expect(within(section).getByText('120 个')).toBeInTheDocument()
    expect(within(section).queryByText('★ 新纪录')).not.toBeInTheDocument()
    expect(within(section).queryByText('新 PB')).not.toBeInTheDocument()
    expect(within(section).queryByText('比上次多 34')).not.toBeInTheDocument()
  })

  it('非突破记录不显示新 PB 或比上次多 34，突破记录只显示自己的增量', async () => {
    await loginSession()
    setMockReportOverride(
      '2026-12-23',
      ropeDayReport({
        businessDate: '2026-12-23',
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
            isBreakthrough: true,
            delta: 34,
            completedAt: '2026-12-25T22:34:00+08:00',
          },
        ],
      }),
    )
    renderApp('/report')
    expect(await screen.findByText('今日记录')).toBeInTheDocument()
    const section = interestSection()
    const rope86 = within(section).getByText('86 个').closest('[data-record-row]') as HTMLElement
    const rope120 = within(section).getByText('120 个').closest('[data-record-row]') as HTMLElement
    expect(within(rope86).queryByText('★ 新纪录')).not.toBeInTheDocument()
    expect(within(rope86).queryByText('新 PB')).not.toBeInTheDocument()
    expect(within(rope86).queryByText('比上次多 34')).not.toBeInTheDocument()
    expect(within(rope120).getByText('比上次多 34')).toBeInTheDocument()
    expect(within(section).getAllByText('比上次多 34')).toHaveLength(1)
    expect(within(section).getByText('★ 新纪录')).toBeInTheDocument()
  })
})
