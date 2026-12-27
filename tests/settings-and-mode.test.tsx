import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { resolveApiMode, shouldUseMock } from '../src/api/mockMode'
import { getMockRequestedPaths } from '../src/api/mock/server'

async function loginAndRender(path = '/settings') {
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

describe('H02 设置页', () => {
  it('只展示学习设备、配对码和退出登录，且不再请求家庭配置与提醒', async () => {
    const user = userEvent.setup()
    await loginAndRender('/settings')
    expect(await screen.findByText('学习设备')).toBeInTheDocument()
    expect(await screen.findByText('学习 iPad')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回日报' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '设置' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '退出登录' })).toBeInTheDocument()
    expect(screen.queryByText('家庭会话')).not.toBeInTheDocument()
    expect(screen.queryByText(/配置版本/)).not.toBeInTheDocument()
    expect(screen.queryByText('提醒设置')).not.toBeInTheDocument()
    expect(screen.queryByText('隐私与数据期限')).not.toBeInTheDocument()
    expect(screen.queryByText('清空家庭数据')).not.toBeInTheDocument()
    expect(screen.queryByText(/Mock 示例状态/)).not.toBeInTheDocument()
    expect(screen.queryByText(/确认隐私说明/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '生成 10 分钟配对码' }))
    expect(await screen.findByText(/仅展示一次/)).toBeInTheDocument()
    expect(screen.getByText(/480001/)).toBeInTheDocument()
    expect(getMockRequestedPaths().filter((path) => path === '/devices').length).toBeGreaterThan(0)
    expect(getMockRequestedPaths().filter((path) => path === '/family/settings')).toHaveLength(1)
    expect(getMockRequestedPaths()).not.toContain('/settings/reminders')
  })
})

describe('Mock / Real 模式切换', () => {
  it('显式 mock 与 real 不会互相回退', () => {
    vi.stubEnv('VITE_API_MODE', 'mock')
    expect(resolveApiMode()).toBe('mock')
    expect(shouldUseMock()).toBe(true)
    vi.stubEnv('VITE_API_MODE', 'real')
    expect(resolveApiMode()).toBe('real')
    expect(shouldUseMock()).toBe(false)
  })
})
