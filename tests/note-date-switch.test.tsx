import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchDadNote, fetchSession, hydrateFamily, login, putDadNote } from '../src/api/resources'
import { session } from '../src/api/session'
import { seedMockNote, setMockDateRollover } from '../src/api/mock/server'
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

describe('爸爸留言今天 / 明天切换', () => {
  it('默认明天，切换后展示对应日期、星期和送达说明，并拉取该日留言', async () => {
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-23',
        version: 1,
        content: '今天也要加油',
        audioKey: null,
        durationSec: null,
      }),
    )
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-24',
        version: 1,
        content: '明天继续加油',
        audioKey: null,
        durationSec: null,
      }),
    )
    const user = userEvent.setup()
    await loginAndRender('/report')
    await user.click(await screen.findByRole('button', { name: '给明天的她说几句' }))
    expect(screen.getByRole('radio', { name: '明天' })).toHaveAttribute('aria-checked', 'true')
    expect(await screen.findByText('2026-12-24 · 星期四 · 明天送达 · 已发布')).toBeInTheDocument()
    expect(screen.getByDisplayValue('明天继续加油')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: '今天' }))
    expect(screen.getByRole('radio', { name: '今天' })).toHaveAttribute('aria-checked', 'true')
    expect(await screen.findByText('2026-12-23 · 星期三 · 今天送达 · 已发布')).toBeInTheDocument()
    expect(screen.getByDisplayValue('今天也要加油')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('明天继续加油')).not.toBeInTheDocument()
  })

  it('提交只作用于当前选中日期，切日不会把草稿带到另一天', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    await user.click(await screen.findByRole('button', { name: '给明天的她说几句' }))
    expect(await screen.findByText('2026-12-24 · 星期四 · 明天送达 · 未发布')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: '今天' }))
    expect(await screen.findByText('2026-12-23 · 星期三 · 今天送达 · 未发布')).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '今天立刻鼓励你')
    await user.click(screen.getByRole('button', { name: '发布' }))
    expect(await screen.findByText('2026-12-23 · 星期三 · 今天送达 · 已发布')).toBeInTheDocument()

    const today = await fetchDadNote('2026-12-23')
    const tomorrow = await fetchDadNote('2026-12-24')
    expect(today.content).toBe('今天立刻鼓励你')
    expect(today.version).toBe(1)
    expect(tomorrow.published).toBe(false)

    await user.click(screen.getByRole('radio', { name: '明天' }))
    expect(await screen.findByText('2026-12-24 · 星期四 · 明天送达 · 未发布')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('写几句想对她说的话')).toHaveValue('')
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '明天的草稿')
    await user.click(screen.getByRole('radio', { name: '今天' }))
    expect(await screen.findByDisplayValue('今天立刻鼓励你')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('明天的草稿')).not.toBeInTheDocument()
  })

  it('今天的版本冲突只刷新今天的留言，不影响明天', async () => {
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
    await user.click(await screen.findByRole('button', { name: '给明天的她说几句' }))
    await user.click(screen.getByRole('radio', { name: '今天' }))
    expect(await screen.findByDisplayValue('今天服务端已更新')).toBeInTheDocument()

    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-23',
        version: 3,
        content: '今天又被别处改过',
        audioKey: null,
        durationSec: null,
      }),
    )
    await user.clear(screen.getByPlaceholderText('写几句想对她说的话'))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '我的今日草稿')
    await user.click(screen.getByRole('button', { name: '保存修改' }))
    expect(await screen.findByText('内容已在别处更新，请核对后再决定。')).toBeInTheDocument()
    expect(screen.getByText('今天又被别处改过')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '加载最新内容' }))
    expect(await screen.findByDisplayValue('今天又被别处改过')).toBeInTheDocument()
    expect((await fetchDadNote('2026-12-24')).published).toBe(false)
  })

  it('跨日恢复仍停留在当前选择的日期', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    await user.click(await screen.findByRole('button', { name: '给明天的她说几句' }))
    await user.click(screen.getByRole('radio', { name: '今天' }))
    expect(await screen.findByText(/2026-12-23/)).toBeInTheDocument()
    setMockDateRollover(true)
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '跨日前提交')
    await user.click(screen.getByRole('button', { name: '发布' }))
    expect(await screen.findByText('已经跨日了。留言仍按当前选择的日期保存，不会自动改期覆盖。请确认日期后再编辑。')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '今天' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText(/2026-12-23 · 星期三 · 今天送达/)).toBeInTheDocument()
  })
})

describe('Mock 与 Real 都按 targetDate 读写今天和明天', () => {
  it('Mock 允许今天留言的发布、编辑、删除和冲突', async () => {
    const csrf = await fetchCsrf()
    session.setCsrf(csrf.csrfToken)
    const loggedIn = await login('family-demo')
    session.setCsrf(loggedIn.csrfToken)
    session.applySession((await fetchSession())!)

    const created = await putDadNote('2026-12-23', { version: 0, content: '今日首发', transcribe: false }, 'today-1')
    expect(created.targetDate).toBe('2026-12-23')
    const edited = await putDadNote('2026-12-23', { version: 1, content: '今日修改', transcribe: false }, 'today-2')
    expect(edited.content).toBe('今日修改')
    await expect(
      putDadNote('2026-12-23', { version: 1, content: '过期版本', transcribe: false }, 'today-conflict'),
    ).rejects.toMatchObject({ status: 409, code: 'VERSION_CONFLICT' })
    const { deleteDadNote } = await import('../src/api/resources')
    await deleteDadNote('2026-12-23', 2, 'today-del')
    expect((await fetchDadNote('2026-12-23')).published).toBe(false)
    expect((await fetchDadNote('2026-12-24')).published).toBe(false)
  })

  it('Real 模式把今天和明天分别打到对应路径', async () => {
    vi.stubEnv('VITE_API_MODE', 'real')
    const calls: string[] = []
    const original = globalThis.fetch
    session.setCsrf('csrf-real')
    globalThis.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      calls.push(`${(init?.method ?? 'GET').toUpperCase()} ${url}`)
      const date = url.includes('2026-12-23') ? '2026-12-23' : '2026-12-24'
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
            },
            serverBusinessDate: '2026-12-23',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    try {
      await putDadNote('2026-12-23', { version: 0, content: '今天', transcribe: false }, 'real-today')
      await putDadNote('2026-12-24', { version: 0, content: '明天', transcribe: false }, 'real-tomorrow')
      expect(calls.some((item) => item.includes('PUT /api/v1/dad-notes/2026-12-23'))).toBe(true)
      expect(calls.some((item) => item.includes('PUT /api/v1/dad-notes/2026-12-24'))).toBe(true)
    } finally {
      globalThis.fetch = original
    }
  })

  it('上传 WAV 时使用 note.wav 文件名', async () => {
    vi.stubEnv('VITE_API_MODE', 'real')
    const original = globalThis.fetch
    session.setCsrf('csrf-real')
    let filename = ''
    globalThis.fetch = async (_input, init) => {
      const file = init?.body instanceof FormData ? init.body.get('file') : null
      if (file instanceof File) filename = file.name
      return new Response(
        JSON.stringify({
          code: 'OK',
          message: 'ok',
          requestId: 'real-audio',
          data: { audioKey: 'a1', mediaId: 'a1', durationSec: 1.5, status: 'ready' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    try {
      const { uploadDadNoteAudio } = await import('../src/api/resources')
      await uploadDadNoteAudio('2026-12-23', new Blob(['wav'], { type: 'audio/wav' }), 'wav-upload')
      expect(filename).toBe('note.wav')
    } finally {
      globalThis.fetch = original
    }
  })
})

describe('日期切换时丢弃过期写入', () => {
  it('切换日期会取消进行中的提交，避免旧日期结果写回', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    await user.click(await screen.findByRole('button', { name: '给明天的她说几句' }))
    await screen.findByText('2026-12-24 · 星期四 · 明天送达 · 未发布')
    const originalPut = putDadNote
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    const spy = vi.spyOn(await import('../src/api/resources'), 'putDadNote').mockImplementation(async (...args) => {
      await pending
      return originalPut(...args)
    })
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '明天未完成的提交')
    await user.click(screen.getByRole('button', { name: '发布' }))
    await user.click(screen.getByRole('radio', { name: '今天' }))
    release?.()
    await waitFor(() => {
      expect(screen.getByText('2026-12-23 · 星期三 · 今天送达 · 未发布')).toBeInTheDocument()
    })
    expect(screen.getByPlaceholderText('写几句想对她说的话')).toHaveValue('')
    spy.mockRestore()
  })
})
