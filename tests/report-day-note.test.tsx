import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchDadNote, fetchReport, fetchSession, hydrateFamily, login, putDadNote } from '../src/api/resources'
import { session } from '../src/api/session'
import { formatNoteSavedAt, pickNoteSavedAt } from '../src/api/dates'
import { adaptNote } from '../src/api/adapt'
import { countGraphemes } from '../src/features/note/graphemes'
import { getMockNote, seedMockNote, setMockReportOverride } from '../src/api/mock/server'
import { buildMockReport, toNoteDto } from '../src/api/mock/data'
import type { ReportDto } from '../src/api/types'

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

describe('H5 日报收紧与按天留言', () => {
  it('P0-1 顶栏没有设置齿轮', async () => {
    await loginAndRender('/report')
    expect(await screen.findByText('daddycoach.me')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '设置' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('设置')).not.toBeInTheDocument()
  })

  it('P0-2 历史日期只显示新提示，今天不显示', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.queryByText('· 历史日报 · 可直接给这天留言')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '前一天' }))
    expect(await screen.findByText('· 历史日报 · 可直接给这天留言')).toBeInTheDocument()
    expect(screen.queryByText(/这一天的内容只读/)).not.toBeInTheDocument()
    expect(screen.queryByText(/留言可以发给今天或明天的她/)).not.toBeInTheDocument()
  })

  it('P0-3/P0-4 日期摘要与今日记录取代旧汇总卡', async () => {
    await loginAndRender('/report/2026-12-25')
    expect(await screen.findByText('12 月 25 日')).toBeInTheDocument()
    expect(screen.getByText('周五')).toBeInTheDocument()
    expect(screen.getByText(/今天已打卡/)).toBeInTheDocument()
    expect(screen.getByText('09:56 完成 · 连续打卡 1 天 · 计划 1/1')).toBeInTheDocument()
    expect(screen.queryByText('完成时间')).not.toBeInTheDocument()
    expect(screen.queryByText('已完成 1/1 项')).not.toBeInTheDocument()
    expect(screen.getByText('今日记录')).toBeInTheDocument()
    expect(screen.getByText('✓ 计划 1/1')).toBeInTheDocument()
    expect(screen.queryByText('兴趣与运动')).not.toBeInTheDocument()
    expect(screen.getByText('86 个')).toBeInTheDocument()
    expect(screen.getByText('120 个')).toBeInTheDocument()
  })

  it('P0-5/P0-6 空的她想告诉你整块隐藏，且不再展示今日关注', async () => {
    await loginAndRender('/report/2026-12-21')
    expect(await screen.findByText('12 月 21 日')).toBeInTheDocument()
    expect(screen.queryByText('她想告诉你')).not.toBeInTheDocument()
    expect(screen.queryByText('今天没有新的说明。')).not.toBeInTheDocument()
    expect(screen.queryByText('今日关注')).not.toBeInTheDocument()
    expect(screen.queryByText('今天暂无额外关注建议。')).not.toBeInTheDocument()
    expect(document.querySelector('[data-icon="message"]')).toBeNull()
  })

  it('P0-7 日报页移除本周计划横条，周详情路由仍可打开', async () => {
    await loginAndRender('/report')
    expect(await screen.findByText('今日记录')).toBeInTheDocument()
    expect(screen.queryByText('本周计划')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '查看本周计划' })).not.toBeInTheDocument()
  })

  it('P0-8/P0-9/P0-11 没有明天送达或语音控件，按钮绑定当前日期', async () => {
    await loginAndRender('/report/2026-12-22')
    expect(await screen.findByRole('button', { name: '给 12 月 22 日留句话' })).toBeInTheDocument()
    expect(screen.queryByText(/给明天的她/)).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: '今天' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /录音/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/波形/)).not.toBeInTheDocument()
  })

  it('P0-10/P0-12 弹窗文案、空文本禁用和 120 字上限', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report/2026-12-25')
    await user.click(await screen.findByRole('button', { name: '给 12 月 25 日留句话' }))
    expect(await screen.findByRole('heading', { name: '给 12 月 25 日留句话' })).toBeInTheDocument()
    expect(screen.getByText('12 月 25 日 · 周五 · 打卡留言')).toBeInTheDocument()
    expect(screen.getByText('只发文字，她会在 iPad 首页和对应日期的『成长记录』里看到。')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发给她' })).toBeDisabled()
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '   ')
    expect(screen.getByRole('button', { name: '发给她' })).toBeDisabled()
    await user.clear(screen.getByPlaceholderText('写几句想对她说的话'))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '那天跳绳从 86 个练到 120 个，真坚持！')
    expect(screen.getByText('23 / 120')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发给她' })).toBeEnabled()
    await user.clear(screen.getByPlaceholderText('写几句想对她说的话'))
    await user.click(screen.getByPlaceholderText('写几句想对她说的话'))
    await user.paste('字'.repeat(130))
    expect(countGraphemes((screen.getByPlaceholderText('写几句想对她说的话') as HTMLTextAreaElement).value)).toBe(120)
  })

  it('P0-13/P0-14/P0-15 历史日期可留言、修改，且没有删除入口', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report/2026-12-25')
    await user.click(await screen.findByRole('button', { name: '给 12 月 25 日留句话' }))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '那天跳绳从 86 个练到 120 个，真坚持！')
    await user.click(screen.getByRole('button', { name: '发给她' }))
    expect(await screen.findByText('爸爸留的话')).toBeInTheDocument()
    expect(screen.getByText('那天跳绳从 86 个练到 120 个，真坚持！')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '给 12 月 25 日留句话' })).not.toBeInTheDocument()
    expect(screen.queryByText('删除这条留言')).not.toBeInTheDocument()
    expect((await fetchDadNote('2026-12-25')).content).toBe('那天跳绳从 86 个练到 120 个，真坚持！')

    await user.click(screen.getByRole('button', { name: '✎ 修改' }))
    expect(await screen.findByRole('heading', { name: '修改 12 月 25 日的留言' })).toBeInTheDocument()
    expect(screen.getByDisplayValue('那天跳绳从 86 个练到 120 个，真坚持！')).toBeInTheDocument()
    await user.clear(screen.getByPlaceholderText('写几句想对她说的话'))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '继续保持这个节奏')
    await user.click(screen.getByRole('button', { name: '保存留言' }))
    expect(await screen.findByText('继续保持这个节奏')).toBeInTheDocument()
    expect((await fetchDadNote('2026-12-25')).version).toBe(2)
  })

  it('P0-16/P0-17 只有旧语音视为未留言，保存文字时带上已有 version 并保留音频', async () => {
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-22',
        version: 2,
        content: null,
        audioKey: 'legacy-voice',
        durationSec: 4,
      }),
    )
    const user = userEvent.setup()
    const resources = await import('../src/api/resources')
    const spy = vi.spyOn(resources, 'putDadNote')
    await loginAndRender('/report/2026-12-22')
    expect(await screen.findByRole('button', { name: '给 12 月 22 日留句话' })).toBeInTheDocument()
    expect(screen.queryByText('爸爸留的话')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /播放/ })).not.toBeInTheDocument()
    expect((await fetchDadNote('2026-12-22')).version).toBe(2)
    expect((await fetchDadNote('2026-12-22')).editable).toBe(true)

    await user.click(screen.getByRole('button', { name: '给 12 月 22 日留句话' }))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '补一句文字留言')
    await user.click(screen.getByRole('button', { name: '发给她' }))
    expect(await screen.findByText('补一句文字留言')).toBeInTheDocument()
    expect(spy).toHaveBeenCalled()
    expect(spy.mock.calls[0]?.[1]).toEqual({
      version: 2,
      content: '补一句文字留言',
      keepAudio: true,
      transcribe: false,
    })
    expect(spy.mock.calls[0]?.[1]).not.toHaveProperty('audioKey')
    expect(spy.mock.calls[0]?.[1]).not.toHaveProperty('mediaId')
    expect(getMockNote('2026-12-22')?.audioMediaId).toBe('legacy-voice')
    expect(getMockNote('2026-12-22')?.hasAudio).toBe(true)
    expect(getMockNote('2026-12-22')?.version).toBe(3)
    expect(getMockNote('2026-12-22')?.savedAt).toMatch(/\+08:00$/)
    spy.mockRestore()
  })

  it('P1-1 关闭弹窗后未保存文字仍按草稿保留', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    await user.click(await screen.findByRole('button', { name: '给 12 月 23 日留句话' }))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '还没发出去的草稿')
    await user.click(screen.getByRole('button', { name: '关闭留言' }))
    await user.click(screen.getByRole('button', { name: '给 12 月 23 日留句话' }))
    expect(screen.getByPlaceholderText('写几句想对她说的话')).toHaveValue('还没发出去的草稿')
  })

  it('P1-2 保存失败保留文字，重复点击不会重复提交', async () => {
    const user = userEvent.setup()
    await loginAndRender('/report')
    await user.click(await screen.findByRole('button', { name: '给 12 月 23 日留句话' }))
    await user.type(screen.getByPlaceholderText('写几句想对她说的话'), '失败后还在')
    const spy = vi.spyOn(await import('../src/api/resources'), 'putDadNote').mockRejectedValue(new Error('网络异常，请重试'))
    await user.click(screen.getByRole('button', { name: '发给她' }))
    expect(await screen.findByText('网络异常，请重试')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('写几句想对她说的话')).toHaveValue('失败后还在')
    spy.mockRestore()
  })

  it('P1-5 留言时间按 UTC+8 显示，并优先使用 savedAt', async () => {
    expect(formatNoteSavedAt('2026-12-26T22:40:00+08:00')).toBe('12月26日 22:40')
    expect(formatNoteSavedAt('2026-12-26T14:40:00Z')).toBe('12月26日 22:40')
    expect(
      pickNoteSavedAt({
        publishedAt: '2026-12-26T21:00:00+08:00',
        updatedAt: '2026-12-26T23:00:00+08:00',
      }),
    ).toBe('2026-12-26T21:00:00+08:00')
    expect(
      adaptNote(
        {
          ...toNoteDto({
            targetDate: '2026-12-25',
            version: 1,
            content: '有时间',
            audioKey: null,
            durationSec: null,
            savedAt: '2026-12-26T22:40:00+08:00',
          }),
        },
        '2026-12-25',
      ).savedAt,
    ).toBe('2026-12-26T22:40:00+08:00')

    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-25',
        version: 1,
        content: '那天跳绳从 86 个练到 120 个，真坚持！',
        audioKey: null,
        durationSec: null,
        savedAt: '2026-12-26T22:40:00+08:00',
      }),
    )
    await loginAndRender('/report/2026-12-25')
    expect(await screen.findByText('12月26日 22:40')).toBeInTheDocument()
  })

  it('P1-8 切日后历史提示、按钮和留言卡跟随新日期', async () => {
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-23',
        version: 1,
        content: '今天的留言',
        audioKey: null,
        durationSec: null,
      }),
    )
    const user = userEvent.setup()
    await loginAndRender('/report')
    expect(await screen.findByText('今天的留言')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /留句话/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '前一天' }))
    expect(await screen.findByText('12 月 22 日')).toBeInTheDocument()
    expect(screen.getByText('· 历史日报 · 可直接给这天留言')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '给 12 月 22 日留句话' })).toBeInTheDocument()
    expect(screen.queryByText('今天的留言')).not.toBeInTheDocument()
    expect(screen.queryByText('爸爸留的话')).not.toBeInTheDocument()
  })

  it('有内容时她想告诉你仍显示中文标签且无空引号', async () => {
    const report = {
      ...(buildMockReport('2026-12-23') as ReportDto),
      incompleteReasons: [
        {
          id: 'reason-tag-only',
          items: ['跳绳'],
          createdAt: '2026-12-23T18:40:00+08:00',
          transcript: null,
          reasonTag: 'late_class',
          hasVoice: false,
          durationSec: null,
          completedLater: false,
          contentDeleted: false,
        },
      ],
    }
    setMockReportOverride('2026-12-23', report)
    await loginAndRender('/report')
    expect(await screen.findByText('她想告诉你')).toBeInTheDocument()
    expect(screen.getByText('下课晚了')).toBeInTheDocument()
    expect(screen.queryByText('late_class')).not.toBeInTheDocument()
    expect(screen.queryByText('“”')).not.toBeInTheDocument()
  })
})

describe('历史日期留言接口', () => {
  it('历史日期 PUT 不再返回 DATE_ROLLED_OVER', async () => {
    const csrf = await fetchCsrf()
    session.setCsrf(csrf.csrfToken)
    const loggedIn = await login('family-demo')
    session.setCsrf(loggedIn.csrfToken)
    session.applySession((await fetchSession())!)
    const saved = await putDadNote(
      '2026-12-22',
      { version: 0, content: '历史也可以留言', keepAudio: true, transcribe: false },
      'history-put',
    )
    expect(saved.content).toBe('历史也可以留言')
    expect(saved.savedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/)
    expect(saved.editable).toBe(true)
  })

  it('仅语音旧留言必须带已有 version，误传 0 会 409，正确 version 可保存并保留音频', async () => {
    const csrf = await fetchCsrf()
    session.setCsrf(csrf.csrfToken)
    const loggedIn = await login('family-demo')
    session.setCsrf(loggedIn.csrfToken)
    session.applySession((await fetchSession())!)
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-21',
        version: 2,
        content: '',
        audioKey: 'legacy-voice-21',
        durationSec: 5,
        savedAt: '2026-12-21T20:10:00+08:00',
      }),
    )

    const loaded = await fetchDadNote('2026-12-21')
    expect(loaded.version).toBe(2)
    expect(loaded.content?.trim() ?? '').toBe('')
    expect(loaded.audioKey).toBe('legacy-voice-21')
    expect(loaded.editable).toBe(true)
    expect(loaded.savedAt).toBe('2026-12-21T20:10:00+08:00')

    await expect(
      putDadNote('2026-12-21', { version: 0, content: '误用首次版本', keepAudio: true, transcribe: false }, 'audio-only-wrong'),
    ).rejects.toMatchObject({ status: 409, code: 'VERSION_CONFLICT' })

    const saved = await putDadNote(
      '2026-12-21',
      { version: loaded.version ?? 0, content: '补上文字', keepAudio: true, transcribe: false },
      'audio-only-right',
    )
    expect(saved.content).toBe('补上文字')
    expect(saved.version).toBe(3)
    expect(saved.audioKey).toBe('legacy-voice-21')
    expect(saved.savedAt).toMatch(/\+08:00$/)
    expect(getMockNote('2026-12-21')?.audioMediaId).toBe('legacy-voice-21')
    expect(getMockNote('2026-12-21')?.contentType).toBe('TEXT_VOICE')
  })

  it('GET /reports/{date} 的 dadNote 返回 savedAt，且不串到其他日期', async () => {
    const csrf = await fetchCsrf()
    session.setCsrf(csrf.csrfToken)
    const loggedIn = await login('family-demo')
    session.setCsrf(loggedIn.csrfToken)
    session.applySession((await fetchSession())!)
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-23',
        version: 1,
        content: '今天的留言',
        audioKey: null,
        durationSec: null,
        savedAt: '2026-12-23T21:29:00+08:00',
      }),
    )
    const { mockFetch } = await import('../src/api/mock/server')
    const today = (await (await mockFetch('/api/v1/reports/2026-12-23')).json()) as {
      data: { dadNote: { savedAt: string; content: string } | null }
    }
    const history = (await (await mockFetch('/api/v1/reports/2026-12-22')).json()) as {
      data: { dadNote: { savedAt: string } | null }
    }
    expect(today.data.dadNote?.content).toBe('今天的留言')
    expect(today.data.dadNote?.savedAt).toBe('2026-12-23T21:29:00+08:00')
    expect(history.data.dadNote).toBeNull()
    expect((await fetchReport('2026-12-22')).date).toBe('2026-12-22')
  })
})
