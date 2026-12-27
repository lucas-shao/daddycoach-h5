import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import {
  clearAvatarPlaybackCache,
  ensureSessionReady,
  fetchCsrf,
  fetchReport,
  fetchSession,
  hydrateFamily,
  login,
  logout,
} from '../src/api/resources'
import { session } from '../src/api/session'
import {
  getMockRequestEvents,
  getMockRequestedPaths,
  setMockAuthenticated,
  setMockDadAvatar,
  setMockPathDelay,
} from '../src/api/mock/server'

function count(path: string) {
  return getMockRequestedPaths().filter((item) => item === path).length
}

function playbackCount() {
  return getMockRequestedPaths().filter((item) => item === '/media/dad-avatar/playback').length
}

function NavButtons() {
  const navigate = useNavigate()
  return (
    <div>
      <button type="button" onClick={() => navigate('/settings')}>
        go-settings
      </button>
      <button type="button" onClick={() => navigate('/report')}>
        go-report
      </button>
      <button type="button" onClick={() => navigate('/report/2026-12-23/week')}>
        go-week
      </button>
    </div>
  )
}

function renderApp(path: string) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <NavButtons />
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

async function loginSession() {
  const csrf = await fetchCsrf()
  session.setCsrf(csrf.csrfToken)
  const loggedIn = await login('family-demo')
  session.setCsrf(loggedIn.csrfToken)
  const snapshot = await fetchSession()
  session.applySession(snapshot!)
  await hydrateFamily()
}

function startedTogether(first: string, second: string) {
  return getMockRequestEvents().some(
    (event) => event.type === 'start' && event.path === second && event.active.includes(first),
  )
}

describe('会话初始化与路由切换', () => {
  it('未登录访问日报会回到登录页', async () => {
    renderApp('/report')
    expect(await screen.findByLabelText('家庭口令')).toBeInTheDocument()
    expect(count('/family/settings')).toBe(0)
    expect(playbackCount()).toBe(0)
  })

  it('已登录后切换日期、周计划和设置不再重复请求 session 与头像票据', async () => {
    const user = userEvent.setup()
    setMockDadAvatar({ id: 'dad', mediaId: 'dad-avatar' })
    renderApp('/login')
    const input = await screen.findByLabelText('家庭口令')
    await user.type(input, 'family-demo')
    await user.click(screen.getByRole('button', { name: '进入日报' }))
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(session.family.dadAvatarUrl).toContain('ticket=mock-')

    const sessionAfterLogin = count('/auth/session')
    const playbackAfterLogin = playbackCount()
    const settingsAfterLogin = count('/family/settings')

    await user.click(screen.getByRole('button', { name: '前一天' }))
    expect(await screen.findByText('12 月 22 日')).toBeInTheDocument()
    expect(count('/auth/session')).toBe(sessionAfterLogin)
    expect(count('/family/settings')).toBe(settingsAfterLogin)
    expect(playbackCount()).toBe(playbackAfterLogin)

    await user.click(screen.getByRole('button', { name: 'go-week' }))
    expect(await screen.findByText('本周计划')).toBeInTheDocument()
    expect(count('/auth/session')).toBe(sessionAfterLogin)
    expect(playbackCount()).toBe(playbackAfterLogin)

    await user.click(screen.getByRole('button', { name: 'go-settings' }))
    expect(await screen.findByText('学习设备')).toBeInTheDocument()
    expect(count('/auth/session')).toBe(sessionAfterLogin)
    expect(count('/family/settings')).toBe(settingsAfterLogin)
    expect(playbackCount()).toBe(playbackAfterLogin)

    await user.click(screen.getByRole('button', { name: 'go-report' }))
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(count('/auth/session')).toBe(sessionAfterLogin)
    expect(count('/family/settings')).toBe(settingsAfterLogin)
    expect(playbackCount()).toBe(playbackAfterLogin)
    expect(session.family.dadAvatarUrl).toContain(`ticket=mock-${playbackAfterLogin}`)
  })

  it('并发初始化只发送一轮 csrf / session / settings', async () => {
    setMockAuthenticated(true)
    setMockDadAvatar({ id: 'dad', mediaId: 'dad-avatar' })
    const [first, second] = await Promise.all([ensureSessionReady(), ensureSessionReady()])
    expect(first).toBe(true)
    expect(second).toBe(true)
    expect(count('/auth/csrf')).toBe(1)
    expect(count('/auth/session')).toBe(1)
    expect(count('/family/settings')).toBe(1)
    expect(playbackCount()).toBe(1)
  })

  it('会话 401 失效后回到登录页，且不会继续展示旧会话', async () => {
    const user = userEvent.setup()
    await loginSession()
    renderApp('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    setMockAuthenticated(false)
    await user.click(screen.getByRole('button', { name: '前一天' }))
    expect(await screen.findByLabelText('家庭口令')).toBeInTheDocument()
    expect(session.authenticated).toBe(false)
    expect(session.familyHydrated).toBe(false)
  })
})

describe('爸爸头像 playback 缓存', () => {
  it('票据有效期内复用同一 URL，过期后重新换票', async () => {
    setMockDadAvatar({ id: 'dad', mediaId: 'dad-avatar' })
    await loginSession()
    const firstUrl = session.family.dadAvatarUrl
    expect(firstUrl).toContain('ticket=mock-1')
    expect(playbackCount()).toBe(1)

    await hydrateFamily()
    expect(session.family.dadAvatarUrl).toBe(firstUrl)
    expect(playbackCount()).toBe(1)

    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now + 4.6 * 60 * 1000)
    await hydrateFamily()
    expect(session.family.dadAvatarUrl).toContain('ticket=mock-2')
    expect(session.family.dadAvatarUrl).not.toBe(firstUrl)
    expect(playbackCount()).toBe(2)
  })

  it('401 失效或登出后清理缓存，再次进入会重新换票', async () => {
    setMockDadAvatar({ id: 'dad', mediaId: 'dad-avatar' })
    await loginSession()
    expect(playbackCount()).toBe(1)
    const firstUrl = session.family.dadAvatarUrl

    setMockAuthenticated(false)
    await expect(hydrateFamily()).rejects.toMatchObject({ status: 401 })
    expect(session.authenticated).toBe(false)
    expect(session.family.dadAvatarUrl).toBeNull()

    setMockAuthenticated(true)
    session.resetExpireLock()
    await loginSession()
    expect(playbackCount()).toBe(2)
    expect(session.family.dadAvatarUrl).not.toBe(firstUrl)

    await logout()
    clearAvatarPlaybackCache()
    session.markLoggedOut()
    await loginSession()
    expect(playbackCount()).toBe(3)
  })
})

describe('可并行的初始化与日报请求', () => {
  it('csrf 与 session 并行探测，登录后 session 与 family settings 并行拉取', async () => {
    const user = userEvent.setup()
    setMockPathDelay('/auth/csrf', 40)
    setMockPathDelay('/auth/session', 40)
    setMockPathDelay('/family/settings', 40)
    renderApp('/login')
    expect(await screen.findByLabelText('家庭口令')).toBeInTheDocument()
    expect(startedTogether('/auth/csrf', '/auth/session') || startedTogether('/auth/session', '/auth/csrf')).toBe(
      true,
    )

    const input = screen.getByLabelText('家庭口令')
    await user.type(input, 'family-demo')
    await user.click(screen.getByRole('button', { name: '进入日报' }))
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(
      startedTogether('/auth/session', '/family/settings') || startedTogether('/family/settings', '/auth/session'),
    ).toBe(true)
  })

  it('日报与周计划并行拉取，明细仍能合并进日报', async () => {
    await loginSession()
    setMockPathDelay('/reports/2026-12-23', 40)
    setMockPathDelay('/weekly-plans/2026-12-21', 40)
    const report = await fetchReport('2026-12-23')
    expect(report.plan.items.length).toBeGreaterThan(0)
    expect(
      startedTogether('/reports/2026-12-23', '/weekly-plans/2026-12-21') ||
        startedTogether('/weekly-plans/2026-12-21', '/reports/2026-12-23'),
    ).toBe(true)
  })
})
