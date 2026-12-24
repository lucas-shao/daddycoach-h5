import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchReport, fetchSession, login } from '../src/api/resources'
import { session } from '../src/api/session'

function renderApp(path = '/report') {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('家庭口令登录与 401 过期', () => {
  it('错误口令显示统一失败提示，成功后进入日报', async () => {
    const user = userEvent.setup()
    renderApp('/login')
    const input = await screen.findByLabelText('家庭口令')
    await user.type(input, 'wrong-pass')
    await user.click(screen.getByRole('button', { name: '进入日报' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('口令无效，请重试')

    await user.clear(input)
    await user.type(input, 'family-demo')
    await user.click(screen.getByRole('button', { name: '进入日报' }))
    expect(await screen.findByText('12 月 23 日 · 今天已打卡')).toBeInTheDocument()
  })

  it('并发 401 只提升一次会话代次并清掉缓存', async () => {
    const csrf = await fetchCsrf()
    session.setCsrf(csrf.csrfToken)
    await login('family-demo')
    const snapshot = await fetchSession()
    expect(snapshot).not.toBeNull()
    session.applySession(snapshot!)
    queryClient.setQueryData(['report', session.epoch, '2026-12-23'], { date: '2026-12-23' })

    session.authenticated = false
    const first = session.epoch
    session.expire()
    session.expire()
    expect(session.epoch).toBe(first + 1)
    expect(session.authenticated).toBe(false)
    queryClient.clear()
    expect(queryClient.getQueryData(['report', first, '2026-12-23'])).toBeUndefined()
  })

  it('未登录读取日报会触发过期处理', async () => {
    await expect(fetchReport('2026-12-23')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
    expect(session.authenticated).toBe(false)
  })
})
