import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import * as probeHomeSessionModule from '../src/features/home/probeHomeSession'
import { sanitizeReturnPath } from '../src/app/safeRedirect'
import { isLearningEnabled } from '../src/app/featureFlags'
import {
  getMockRequestedPaths,
  setMockAuthenticated,
  setMockPathDelay,
} from '../src/api/mock/server'
import { HomePage } from '../src/features/home/HomePage'
import { FORBIDDEN_HOME_COPY, HOME_DESCRIPTION, HOME_TITLE } from '../src/features/home/homeCopy'
import { RELEASE_NOTES, type ReleaseNote } from '../src/features/home/releaseNotes'
import indexHtml from '../index.html?raw'
import manifestRaw from '../public/manifest.webmanifest?raw'
import appSource from '../src/app/App.tsx?raw'

function renderApp(path = '/') {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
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

function ctaLinks(name: string) {
  return screen.getAllByRole('link', { name })
}

function homepageText(): string {
  return document.body.textContent ?? ''
}

describe('公开产品主页', () => {
  it('未登录直达 / 立即渲染完整主页，主 CTA 为家长登录', async () => {
    renderApp('/')
    expect(screen.getByRole('heading', { name: '陪孩子，把每一天过成自己的计划' })).toBeInTheDocument()
    expect(screen.queryByText('正在确认登录状态…')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '孩子自己做，爸爸陪着看' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '更新日志' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '关于作者' })).toBeInTheDocument()
    expect(screen.getByText('今天，也给孩子留一句鼓励吧')).toBeInTheDocument()
    expect(ctaLinks('家长登录')).toHaveLength(3)
    for (const link of ctaLinks('家长登录')) {
      expect(link).toHaveAttribute('href', '/login')
    }
    await waitFor(() => {
      expect(ctaLinks('家长登录')).toHaveLength(3)
    })
    expect(screen.queryByRole('link', { name: '进入工作台' })).not.toBeInTheDocument()
  })

  it('已登录访问 / 停留主页，三处 CTA 切换为进入工作台', async () => {
    await loginSession()
    renderApp('/')
    expect(screen.getByRole('heading', { name: '陪孩子，把每一天过成自己的计划' })).toBeInTheDocument()
    await waitFor(() => {
      expect(ctaLinks('进入工作台')).toHaveLength(3)
    })
    for (const link of ctaLinks('进入工作台')) {
      expect(link).toHaveAttribute('href', '/report')
    }
    expect(screen.getByText('回到工作台，看看孩子今天的小进步。')).toBeInTheDocument()
  })

  it('会话确认缓慢时首屏不白屏，也不出现全屏鉴权等待', async () => {
    setMockAuthenticated(true)
    setMockPathDelay('/auth/session', 400)
    renderApp('/')
    expect(screen.getByRole('heading', { name: '陪孩子，把每一天过成自己的计划' })).toBeInTheDocument()
    expect(screen.queryByText('正在确认登录状态…')).not.toBeInTheDocument()
    expect(ctaLinks('家长登录')).toHaveLength(3)
    await waitFor(() => {
      expect(ctaLinks('进入工作台')).toHaveLength(3)
    })
  })

  it('会话探测失败时保持未登录主页，不跳转登录页', async () => {
    vi.spyOn(probeHomeSessionModule, 'probeHomeSession').mockRejectedValueOnce(new Error('network'))
    renderApp('/')
    expect(screen.getByRole('heading', { name: '陪孩子，把每一天过成自己的计划' })).toBeInTheDocument()
    await waitFor(() => {
      expect(ctaLinks('家长登录')).toHaveLength(3)
    })
    expect(screen.queryByLabelText('家庭口令')).not.toBeInTheDocument()
    expect(screen.queryByText('正在确认登录状态…')).not.toBeInTheDocument()
  })

  it('主页会话失效后切回家长登录，且不离开主页', async () => {
    await loginSession()
    renderApp('/')
    await waitFor(() => {
      expect(ctaLinks('进入工作台')).toHaveLength(3)
    })
    session.expire()
    await waitFor(() => {
      expect(ctaLinks('家长登录')).toHaveLength(3)
    })
    expect(screen.getByRole('heading', { name: '陪孩子，把每一天过成自己的计划' })).toBeInTheDocument()
  })

  it('点击家长登录进入登录页，成功后进入工作台', async () => {
    const user = userEvent.setup()
    renderApp('/')
    await user.click(ctaLinks('家长登录')[0]!)
    const input = await screen.findByLabelText('家庭口令')
    await user.type(input, 'family-demo')
    await user.click(screen.getByRole('button', { name: '进入日报' }))
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
  })

  it('更新日志默认展开 v0.1.0，并可收起再展开', async () => {
    const user = userEvent.setup()
    renderApp('/')
    const toggle = screen.getByRole('button', { name: /DaddyCoach v0.1.0 发布日志/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('最新版本')).toBeInTheDocument()
    expect(screen.getByText('2026-12-28')).toBeInTheDocument()
    expect(screen.getByText('大家好，我是卢卡斯少，一个四年级女孩的爸爸。')).toBeVisible()
    expect(screen.getAllByText('—— 卢卡斯少').length).toBeGreaterThan(0)
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('展开全文')).toBeInTheDocument()
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('收起全文')).toBeInTheDocument()
  })

  it('多版本按日期与版本倒序，最新展开、旧版折叠，页脚版本同步', () => {
    const notes: ReleaseNote[] = [
      {
        version: 'v0.1.0',
        date: '2026-12-28',
        title: 'DaddyCoach v0.1.0 发布日志',
        author: '卢卡斯少',
        content: '旧版本正文甲。\n\n—— 卢卡斯少\n',
      },
      {
        version: 'v0.1.1',
        date: '2026-12-28',
        title: 'DaddyCoach v0.1.1 发布日志',
        author: '卢卡斯少',
        content: '同日较新版本正文。\n\n—— 卢卡斯少\n',
      },
      {
        version: 'v0.2.0',
        date: '2026-12-30',
        title: 'DaddyCoach v0.2.0 发布日志',
        author: '卢卡斯少',
        content: '最新版本正文乙。\n\n—— 卢卡斯少\n',
      },
    ]
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage releaseNotes={notes} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const toggles = screen.getAllByRole('button', { name: /发布日志/ })
    expect(toggles.map((node) => node.textContent)).toEqual([
      expect.stringContaining('v0.2.0'),
      expect.stringContaining('v0.1.1'),
      expect.stringContaining('v0.1.0'),
    ])
    expect(toggles[0]).toHaveAttribute('aria-expanded', 'true')
    expect(toggles[1]).toHaveAttribute('aria-expanded', 'false')
    expect(toggles[2]).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('最新版本正文乙。')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'v0.2.0' })).toHaveAttribute('href', '/#release-notes')
  })

  it('发布日志正文覆盖 v0.1.0 原文关键段落与分端能力', () => {
    renderApp('/')
    const article = screen.getByRole('heading', { name: '更新日志' }).closest('section')
    expect(article).not.toBeNull()
    const notes = within(article as HTMLElement)
    expect(notes.getByText(/做 DaddyCoach 的初衷很简单/)).toBeInTheDocument()
    expect(notes.getByRole('heading', { name: 'iPad 孩子端' })).toBeInTheDocument()
    expect(notes.getByRole('heading', { name: 'H5 家长端' })).toBeInTheDocument()
    expect(notes.getByRole('heading', { name: '性能与体验' })).toBeInTheDocument()
    expect(notes.getByText(/预设项目和自定义项目都可以新增、编辑、删除/)).toBeInTheDocument()
    expect(notes.getByText(/过去的打卡记录和个人最佳依然保留/)).toBeInTheDocument()
    expect(notes.getByText(/生成有效期为 10 分钟的配对码/)).toBeInTheDocument()
    expect(notes.getByRole('link', { name: 'daddycoach.me' })).toHaveAttribute(
      'href',
      'https://daddycoach.me',
    )
    expect(RELEASE_NOTES[0]?.content).toContain('今天，DaddyCoach 的第一个版本正式发布。')
  })

  it('功能介绍只把项目管理放在孩子端，家长端仅描述查看与设备管理', () => {
    renderApp('/')
    expect(screen.getByRole('heading', { name: '我的项目' })).toBeInTheDocument()
    expect(screen.getByText(/预设和自定义项目都能新增、编辑、删除/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '查看每日记录' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '写下鼓励' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '查看周计划' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '管理学习设备' })).toBeInTheDocument()
    expect(screen.getByText(/生成有效期为 10 分钟的配对码，或撤销设备/)).toBeInTheDocument()
    expect(screen.queryByText(/安排或编辑周计划/)).not.toBeInTheDocument()
    expect(screen.queryByText(/素材管理/)).not.toBeInTheDocument()
  })

  it('页面文案、替代文本与发布日志不含已下线学科名称', () => {
    renderApp('/')
    const text = homepageText()
    for (const phrase of FORBIDDEN_HOME_COPY) {
      expect(text).not.toContain(phrase)
    }
    expect(document.title).toBe(HOME_TITLE)
    for (const phrase of FORBIDDEN_HOME_COPY) {
      expect(document.title).not.toContain(phrase)
      expect(HOME_DESCRIPTION).not.toContain(phrase)
    }
    const images = [...document.querySelectorAll('img')]
    for (const image of images) {
      expect(image.getAttribute('alt') ?? '').not.toMatch(/数学教练|英文跟读/)
    }
  })

  it('作者博客在新窗口打开并带 noopener noreferrer', () => {
    renderApp('/')
    const blog = screen.getByRole('link', { name: '访问卢卡斯少的个人博客，在新窗口打开' })
    expect(blog).toHaveAttribute('href', 'https://lucasshao.com')
    expect(blog).toHaveAttribute('target', '_blank')
    expect(blog).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('主页不请求日报、周计划、留言或设备等私有数据', async () => {
    renderApp('/')
    expect(screen.getByRole('heading', { name: '陪孩子，把每一天过成自己的计划' })).toBeInTheDocument()
    await waitFor(() => {
      expect(getMockRequestedPaths().some((path) => path === '/auth/session')).toBe(true)
    })
    const paths = getMockRequestedPaths()
    expect(paths.some((path) => path.startsWith('/reports'))).toBe(false)
    expect(paths.some((path) => path.startsWith('/dad-notes'))).toBe(false)
    expect(paths.some((path) => path.startsWith('/devices'))).toBe(false)
    expect(paths.some((path) => path.startsWith('/weekly-plans'))).toBe(false)
    expect(paths.some((path) => path === '/family/settings')).toBe(false)
    expect(paths.some((path) => path.includes('/media/'))).toBe(false)
  })

  it('移动端菜单可打开，选择锚点后收起', async () => {
    const user = userEvent.setup()
    renderApp('/')
    const menuButton = document.querySelector('button[aria-controls="home-mobile-nav"]')
    expect(menuButton).not.toBeNull()
    await user.click(menuButton as HTMLButtonElement)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    expect(menuButton).toHaveAttribute('aria-label', '关闭导航')
    const mobileNav = document.getElementById('home-mobile-nav')
    expect(mobileNav).not.toBeNull()
    await user.click(within(mobileNav as HTMLElement).getByRole('link', { name: '功能介绍', hidden: true }))
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
    expect(menuButton).toHaveAttribute('aria-label', '打开导航')
    expect(document.getElementById('features')).not.toBeNull()
  })
})

describe('工作台返回主页与既有路由回归', () => {
  it('今日日报顶栏品牌文字链回主页', async () => {
    await loginSession()
    renderApp('/report')
    const brand = await screen.findByRole('link', { name: '返回 DaddyCoach 主页' })
    expect(brand).toHaveTextContent('daddycoach.me')
    expect(brand).toHaveAttribute('href', '/')
    expect(screen.queryByLabelText('设置')).not.toBeInTheDocument()
    expect(screen.queryByText('本周计划')).not.toBeInTheDocument()
    fireEvent.click(brand)
    expect(await screen.findByRole('heading', { name: '陪孩子，把每一天过成自己的计划' })).toBeInTheDocument()
    await waitFor(() => {
      expect(ctaLinks('进入工作台')).toHaveLength(3)
    })
  })

  it('历史日报顶栏同样链回主页', async () => {
    await loginSession()
    renderApp('/report/2026-12-22')
    const brand = await screen.findByRole('link', { name: '返回 DaddyCoach 主页' })
    expect(brand).toHaveAttribute('href', '/')
    expect(await screen.findByText('12 月 22 日')).toBeInTheDocument()
  })

  it('未登录访问受保护路由仍跳转登录页', async () => {
    renderApp('/report')
    expect(await screen.findByLabelText('家庭口令')).toBeInTheDocument()
  })

  it('未知路径仍回落到日报守卫', async () => {
    renderApp('/not-a-page')
    expect(await screen.findByLabelText('家庭口令')).toBeInTheDocument()
  })

  it('登录回跳白名单不含主页，非法地址回 /report', () => {
    expect(sanitizeReturnPath('/')).toBe('/report')
    expect(sanitizeReturnPath('/#features')).toBe('/report')
    expect(sanitizeReturnPath('https://evil.example')).toBe('/report')
    expect(sanitizeReturnPath('//evil.example')).toBe('/report')
    expect(sanitizeReturnPath('/login')).toBe('/report')
    expect(sanitizeReturnPath('/report?from=/')).toBe('/report')
  })

  it('PWA start_url 与 scope 保持不变，条件学习路由默认关闭', () => {
    const manifest = JSON.parse(manifestRaw) as { start_url: string; scope: string }
    expect(manifest.start_url).toBe('/report')
    expect(manifest.scope).toBe('/')
    expect(isLearningEnabled()).toBe(false)
  })

  it('初始 HTML 提供主页 Meta，并保留收录与来源策略', () => {
    expect(indexHtml).toContain(`<title>${HOME_TITLE}</title>`)
    expect(indexHtml).toContain(HOME_DESCRIPTION)
    expect(indexHtml).toContain('DaddyCoach｜陪孩子，把每一天过成自己的计划')
    expect(indexHtml).toContain('property="og:url" content="https://daddycoach.me/"')
    expect(indexHtml).toContain('property="og:image" content="https://daddycoach.me/dad-avatar.png"')
    expect(indexHtml).toContain('name="robots" content="noindex, nofollow"')
    expect(indexHtml).toContain('name="referrer" content="no-referrer"')
    expect(indexHtml).toContain('name="theme-color" content="#FAF8F3"')
    expect(indexHtml).toContain('/favicon-32x32.png?v=2')
    expect(indexHtml).toContain('/manifest.webmanifest')
  })

  it('首页头像使用 WebP 优先与防 CLS 属性，工作台路由按需懒加载', () => {
    renderApp('/')
    const images = [...document.querySelectorAll('img')]
    expect(images.length).toBeGreaterThan(0)
    for (const image of images) {
      expect(image.getAttribute('src')).toBe('/dad-avatar.png')
      expect(image.getAttribute('width')).toBeTruthy()
      expect(image.getAttribute('height')).toBeTruthy()
      expect(image.getAttribute('decoding')).toBe('async')
    }
    const prioritized = images.filter(
      (image) =>
        image.getAttribute('fetchpriority') === 'high' || image.getAttribute('fetchPriority') === 'high',
    )
    expect(prioritized.length).toBeGreaterThan(0)
    expect(document.querySelector('source[type="image/webp"]')).toHaveAttribute('srcset', '/dad-avatar.webp')
    expect(appSource).toContain('lazy(() =>')
    expect(appSource).toContain("import('../features/auth/LoginPage')")
    expect(appSource).toContain("import('../features/report/ReportPage')")
    expect(appSource).toContain("import('../features/week/WeekPlanPage')")
    expect(appSource).toContain("import('../features/settings/SettingsPage')")
    expect(appSource).not.toContain('import { LoginPage }')
    expect(appSource).not.toContain('import { ReportPage }')
    expect(appSource).not.toContain('import { WeekPlanPage }')
    expect(appSource).not.toContain('import { SettingsPage }')
  })
})
