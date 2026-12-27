import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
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

describe('日期切换与日报渲染', () => {
  it('渲染 05 样稿核心卡片，且不出现占位昵称', async () => {
    await loginAndRender('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.getByText('她想告诉你')).toBeInTheDocument()
    expect(screen.getByText('后来完成了')).toBeInTheDocument()
    expect(screen.getByText('下课晚了')).toBeInTheDocument()
    expect(screen.getByText('“今天下课晚了，可能来不及跳绳。”')).toBeInTheDocument()
    expect(screen.queryByText('late_class')).not.toBeInTheDocument()
    expect(screen.queryByText('“”')).not.toBeInTheDocument()
    expect(screen.queryByText('本周计划')).not.toBeInTheDocument()
    expect(screen.getByText('今日记录')).toBeInTheDocument()
    expect(screen.getByText('✓ 计划 5/5')).toBeInTheDocument()
    expect(screen.getByText('钢琴')).toBeInTheDocument()
    expect(screen.getByText('25 分钟')).toBeInTheDocument()
    expect(screen.getByText('舞蹈')).toBeInTheDocument()
    expect(screen.getByText('20 分钟')).toBeInTheDocument()
    expect(screen.getByText('跳绳')).toBeInTheDocument()
    expect(screen.getByText('128 个')).toBeInTheDocument()
    expect(screen.queryByText('必打卡')).not.toBeInTheDocument()
    expect(screen.queryByText('今日选择')).not.toBeInTheDocument()
    expect(screen.queryByText('选择池')).not.toBeInTheDocument()
    expect(screen.getByText('★ 新纪录')).toBeInTheDocument()
    expect(screen.queryByText('新 PB')).not.toBeInTheDocument()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
    expect(screen.queryByText('英文跟读')).not.toBeInTheDocument()
    expect(screen.queryByText('今日关注')).not.toBeInTheDocument()
    expect(screen.queryByText('跳绳刷新了最好成绩，可以问问她今天的节奏。')).not.toBeInTheDocument()
    expect(document.querySelector('[data-icon="message"]')).not.toBeNull()
    expect(screen.queryByText('小满')).not.toBeInTheDocument()
    expect(screen.queryByText('自动转写')).not.toBeInTheDocument()
  })

  it('切到前一天时展示该日状态，不以旧日内容占位', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '前一天' }))
    expect(await screen.findByText('12 月 22 日')).toBeInTheDocument()
    expect(screen.queryByText('12 月 23 日')).not.toBeInTheDocument()
    expect(screen.queryByText('她想告诉你')).not.toBeInTheDocument()
    expect(screen.queryByText('今天没有新的说明。')).not.toBeInTheDocument()
    expect(screen.queryByText('今日关注')).not.toBeInTheDocument()
    expect(screen.queryByText('今天暂无额外关注建议。')).not.toBeInTheDocument()
    expect(screen.queryByText('数学与今日挑战')).not.toBeInTheDocument()
  })
})
