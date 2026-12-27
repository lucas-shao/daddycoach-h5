import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'

async function loginAndRender(path = '/report') {
  const csrf = await fetchCsrf()
  session.setCsrf(csrf.csrfToken)
  const loggedIn = await login('family-demo')
  session.setCsrf(loggedIn.csrfToken)
  const snapshot = await fetchSession()
  session.applySession(snapshot!)
  await hydrateFamily()
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('历史切日与二级详情', () => {
  it('非法日期回退到今日日报', async () => {
    await loginAndRender('/report/2026-13-40')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
  })

  it('服务端今天禁用下一天，历史页可给当天留言', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '后一天' })).toBeDisabled()
    expect(screen.queryByText('· 历史日报 · 可直接给这天留言')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '前一天' }))
    expect(await screen.findByText('12 月 22 日')).toBeInTheDocument()
    expect(screen.getByText('· 历史日报 · 可直接给这天留言')).toBeInTheDocument()
    expect(screen.queryByText(/只读/)).not.toBeInTheDocument()
    expect(screen.queryByText(/发给今天或明天的她/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '给 12 月 22 日留句话' })).toBeInTheDocument()
  })

  it('日报页不再展示本周计划横条，周计划详情仍可直达并切日', async () => {
    await loginAndRender('/report')
    expect(await screen.findByText('今日记录')).toBeInTheDocument()
    expect(screen.queryByText('本周计划')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '查看本周计划' })).not.toBeInTheDocument()
  })

  it('周计划详情页仍可进入并切到对应日报', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report/2026-12-23/week')
    expect(await screen.findByText('休息日')).toBeInTheDocument()
    expect(screen.getAllByText('钢琴').length).toBeGreaterThan(0)
    expect(screen.getAllByText('舞蹈').length).toBeGreaterThan(0)
    expect(screen.getAllByText('颠球').length).toBeGreaterThan(0)
    expect(screen.queryByText('必打卡')).not.toBeInTheDocument()
    expect(screen.queryByText('选择池')).not.toBeInTheDocument()
    expect(screen.queryByText('选做')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /12 月 22 日/ }))
    expect(await screen.findByText('12 月 22 日')).toBeInTheDocument()
  })

  it('关闭态直访旧学科详情会回到同日日报', async () => {
    await loginAndRender('/report/2026-12-23/math/session-1')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.queryByText('数学辅导')).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
  })

  it('开启学科开关后仍可进入数学与英文详情', async () => {
    vi.stubEnv('VITE_FEATURE_LEARNING', 'true')
    const user = userEvent.setup()
    await loginAndRender('/report')
    expect(await screen.findByText('数学与今日挑战')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /数学与今日挑战/ }))
    await user.click(await screen.findByRole('button', { name: /彩笔分组/ }))
    expect(await screen.findByText(/老师把 24 盒彩笔/)).toBeInTheDocument()
    expect(screen.getByText('提示 2 次')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: '返回日报' }))
    await user.click(await screen.findByRole('button', { name: /英文跟读/ }))
    await user.click(await screen.findByRole('button', { name: /I usually get up at seven/ }))
    expect(await screen.findByText('本次没有可信分数。')).toBeInTheDocument()
    expect(screen.queryByText(/准确度/)).not.toBeInTheDocument()
  })
})
