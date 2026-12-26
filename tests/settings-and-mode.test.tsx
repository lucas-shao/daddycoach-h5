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
  it('展示家庭配置、设备、提醒边界和隐私确认时间', async () => {
    const user = userEvent.setup()
    await loginAndRender('/settings')
    expect(await screen.findByText('学习设备')).toBeInTheDocument()
    expect(await screen.findByText('学习 iPad')).toBeInTheDocument()
    expect(screen.getByText(/配置版本/)).toBeInTheDocument()
    expect(screen.getByText(/自动转写 未开启/)).toBeInTheDocument()
    expect(await screen.findByText(/Mock 示例状态/)).toBeInTheDocument()
    expect(screen.getByText(/已于 2026-12-01T08:00:00\+08:00 确认隐私说明/)).toBeInTheDocument()
    expect(
      screen.getByText('爸爸留言语音从目标日起保留 30 天。女儿未完成说明语音从首次确认起保留 30 天，修改不延长。'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/英文录音/)).not.toBeInTheDocument()
    expect(screen.queryByText(/学习详情/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '生成 10 分钟配对码' }))
    expect(await screen.findByText(/仅展示一次/)).toBeInTheDocument()
    expect(screen.getByText(/480001/)).toBeInTheDocument()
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
