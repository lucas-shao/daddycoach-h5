import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchDadNote, fetchSession, hydrateFamily, login, putDadNote } from '../src/api/resources'
import { session } from '../src/api/session'
import { seedMockNote } from '../src/api/mock/server'
import { toNoteDto } from '../src/api/mock/data'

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

describe('按天纯文字留言', () => {
  it('底部按钮绑定当前查看日期，历史日期也可打开弹窗', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report/2026-12-22')
    expect(await screen.findByRole('button', { name: '给 12 月 22 日留句话' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '给 12 月 22 日留句话' }))
    expect(await screen.findByRole('heading', { name: '给 12 月 22 日留句话' })).toBeInTheDocument()
    expect(screen.getByText('12 月 22 日 · 周二 · 打卡留言')).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: '今天' })).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: '明天' })).not.toBeInTheDocument()
    expect(screen.queryByText('给明天的她')).not.toBeInTheDocument()
  })

  it('提交只作用于当前查看日期，切日不会把草稿带到另一天', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    await user.click(await screen.findByRole('button', { name: '给 12 月 23 日留句话' }))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '今天立刻鼓励你')
    await user.click(screen.getByRole('button', { name: '发给她' }))
    expect(await screen.findByText('爸爸留的话')).toBeInTheDocument()
    expect(screen.getByText('今天立刻鼓励你')).toBeInTheDocument()

    const today = await fetchDadNote('2026-12-23')
    const yesterday = await fetchDadNote('2026-12-22')
    expect(today.content).toBe('今天立刻鼓励你')
    expect(today.version).toBe(1)
    expect(yesterday.published).toBe(false)

    await user.click(screen.getByRole('button', { name: '前一天' }))
    expect(await screen.findByRole('button', { name: '给 12 月 22 日留句话' })).toBeInTheDocument()
    expect(screen.queryByText('今天立刻鼓励你')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '给 12 月 22 日留句话' }))
    expect(screen.getByPlaceholderText('写几句想对她说的话')).toHaveValue('')
  })

  it('版本冲突不覆盖已保存内容，重新拉取后可再次修改', async () => {
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-23',
        version: 2,
        content: '今天服务端已更新',
        audioKey: null,
        durationSec: null,
      }),
    )
    const user = userEvent.setup()
    await loginAndRender('/report')
    expect(await screen.findByText('今天服务端已更新')).toBeInTheDocument()

    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-23',
        version: 3,
        content: '今天又被别处改过',
        audioKey: null,
        durationSec: null,
      }),
    )
    await user.click(screen.getByRole('button', { name: '✎ 修改' }))
    await user.clear(screen.getByPlaceholderText('写几句想对她说的话'))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '我的今日草稿')
    await user.click(screen.getByRole('button', { name: '保存留言' }))
    expect(await screen.findByText('内容已更新，请核对后再提交')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('写几句想对她说的话')).toHaveValue('我的今日草稿')
    expect(screen.getAllByText(/今天又被别处改过/).length).toBeGreaterThan(0)
    expect((await fetchDadNote('2026-12-23')).content).toBe('今天又被别处改过')
  })
})

describe('Mock 与 Real 都按 reportDate 读写留言', () => {
  it('Mock 允许今天留言的发布、编辑和冲突', async () => {
    const csrf = await fetchCsrf()
    session.setCsrf(csrf.csrfToken)
    const loggedIn = await login('family-demo')
    session.setCsrf(loggedIn.csrfToken)
    session.applySession((await fetchSession())!)

    const created = await putDadNote(
      '2026-12-23',
      { version: 0, content: '今日首发', keepAudio: true, transcribe: false },
      'today-1',
    )
    expect(created.targetDate).toBe('2026-12-23')
    const edited = await putDadNote(
      '2026-12-23',
      { version: 1, content: '今日修改', keepAudio: true, transcribe: false },
      'today-2',
    )
    expect(edited.content).toBe('今日修改')
    await expect(
      putDadNote('2026-12-23', { version: 1, content: '过期版本', keepAudio: true, transcribe: false }, 'today-conflict'),
    ).rejects.toMatchObject({ status: 409, code: 'VERSION_CONFLICT' })
  })

  it('Real 模式把当前日期打到对应路径并声明 keepAudio', async () => {
    vi.stubEnv('VITE_API_MODE', 'real')
    const calls: Array<{ url: string; body: string }> = []
    const original = globalThis.fetch
    session.setCsrf('csrf-real')
    globalThis.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      calls.push({ url, body: typeof init?.body === 'string' ? init.body : '' })
      const date = url.includes('2026-12-22') ? '2026-12-22' : '2026-12-23'
      return new Response(
        JSON.stringify({
          code: 'OK',
          message: 'ok',
          requestId: 'real-note',
          data: {
            note: {
              id: `note-${date}`,
              targetDate: date,
              contentType: 'TEXT',
              content: 'real',
              hasAudio: false,
              audioMediaId: null,
              durationSec: null,
              transcribe: false,
              transcriptAvailable: false,
              transcript: null,
              readAt: null,
              playedAt: null,
              version: 1,
              editable: true,
              savedAt: '2026-12-26T22:40:00+08:00',
            },
            serverBusinessDate: '2026-12-23',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    try {
      await putDadNote('2026-12-23', { version: 0, content: '今天', keepAudio: true, transcribe: false }, 'real-today')
      await putDadNote('2026-12-22', { version: 0, content: '历史', keepAudio: true, transcribe: false }, 'real-history')
      expect(calls.some((item) => item.url.includes('PUT') || item.url.includes('/dad-notes/2026-12-23'))).toBe(true)
      expect(calls.some((item) => item.url.includes('/dad-notes/2026-12-22'))).toBe(true)
      expect(calls.some((item) => item.body.includes('"keepAudio":true'))).toBe(true)
    } finally {
      globalThis.fetch = original
    }
  })
})

describe('日期切换时丢弃过期写入', () => {
  it('切换日期会取消进行中的提交，避免旧日期结果写回', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    await user.click(await screen.findByRole('button', { name: '给 12 月 23 日留句话' }))
    await screen.findByRole('heading', { name: '给 12 月 23 日留句话' })
    const originalPut = putDadNote
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const spy = vi.spyOn(await import('../src/api/resources'), 'putDadNote').mockImplementation(async (...args) => {
      await pending
      return originalPut(...args)
    })
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '未完成的提交')
    await user.click(screen.getByRole('button', { name: '发给她' }))
    await user.click(screen.getByRole('button', { name: '前一天' }))
    release?.()
    await waitFor(() => {
      expect(screen.getByText('12 月 22 日')).toBeInTheDocument()
    })
    expect(screen.queryByPlaceholderText('写几句想对她说的话')).not.toBeInTheDocument()
    spy.mockRestore()
  })
})
