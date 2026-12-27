import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { buildMockReport } from '../src/api/mock/data'
import { setMockReportOverride, setMockWeeklyPlanOverride } from '../src/api/mock/server'
import { buildTodayRecords, resolveRecordIconKey } from '../src/features/report/todayRecords'
import type { DailyReport, ReportDto } from '../src/api/types'

async function loginSession() {
  const csrf = await fetchCsrf()
  session.setCsrf(csrf.csrfToken)
  const loggedIn = await login('family-demo')
  session.setCsrf(loggedIn.csrfToken)
  const snapshot = await fetchSession()
  session.applySession(snapshot!)
  await hydrateFamily()
}

function renderApp(path: string) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function reportRows(card: HTMLElement) {
  return [...card.querySelectorAll('[data-record-row]')].map((row) => ({
    name: row.querySelector('[class*="recordName"]')?.textContent ?? '',
    time: row.querySelector('[class*="recordTime"]')?.textContent ?? '',
    status: row.getAttribute('data-record-row'),
    icon: row.querySelector('[data-icon-slot]')?.getAttribute('data-icon-slot'),
  }))
}

describe('今日记录图标映射', () => {
  it.each([
    [{ kind: 'reading', name: '阅读' }, 'reading'],
    [{ code: 'reading', name: '课外书' }, 'reading'],
    [{ name: '阅读' }, 'reading'],
    [{ kind: 'english_daily', name: '英语' }, 'english_daily'],
    [{ name: '英语' }, 'english_daily'],
    [{ name: '英文' }, 'english_daily'],
    [{ code: 'english_daily', name: '口语' }, 'english_daily'],
    [{ kind: 'jump_rope', name: '跳绳' }, 'jump_rope'],
    [{ code: 'skip_rope', name: '跳绳' }, 'jump_rope'],
    [{ code: 'rope', name: '跳绳' }, 'jump_rope'],
    [{ name: '跳绳' }, 'jump_rope'],
    [{ kind: 'piano', name: '钢琴' }, 'piano'],
    [{ name: '钢琴' }, 'piano'],
    [{ kind: 'dance', name: '舞蹈' }, 'dance'],
    [{ code: 'dance', name: '舞蹈' }, 'dance'],
    [{ name: '舞蹈' }, 'dance'],
    [{ kind: 'juggle', name: '颠球' }, 'juggle'],
    [{ code: 'juggling', name: '颠球' }, 'juggle'],
    [{ code: 'football', name: '足球' }, 'juggle'],
    [{ code: 'soccer', name: 'soccer' }, 'juggle'],
    [{ name: '颠球' }, 'juggle'],
    [{ name: '足球' }, 'juggle'],
    [{ name: '围棋' }, 'fallback'],
    [{ name: '羽毛球', code: 'custom-badminton' }, 'fallback'],
  ] as const)('maps %j to %s', (input, expected) => {
    expect(resolveRecordIconKey(input)).toBe(expected)
  })
})

describe('今日记录卡片规范', () => {
  it('移除本周计划横条，并按顶栏、日期摘要、今日记录排列', async () => {
    await loginSession()
    renderApp('/report')
    expect(await screen.findByText('12 月 23 日')).toBeInTheDocument()
    expect(screen.queryByText('本周计划')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '查看本周计划' })).not.toBeInTheDocument()
    const main = document.querySelector('main') as HTMLElement
    const text = main.textContent ?? ''
    expect(text.indexOf('12 月 23 日')).toBeGreaterThan(-1)
    expect(text.indexOf('今日记录')).toBeGreaterThan(text.indexOf('12 月 23 日'))
    expect(screen.getByText('她想告诉你')).toBeInTheDocument()
    expect(screen.queryByText('今日关注')).not.toBeInTheDocument()
    expect(document.querySelector('[data-icon="message"]')).not.toBeNull()
  })

  it('计划全部完成时显示绿色进度胶囊，且不拼接项目名', async () => {
    await loginSession()
    renderApp('/report/2026-12-27')
    const card = await screen.findByRole('region', { name: '今日记录' })
    expect(within(card).getByText('✓ 计划 5/5')).toBeInTheDocument()
    expect(within(card).queryByText(/计划 钢琴/)).not.toBeInTheDocument()
    expect(within(card).queryByText('新 PB')).not.toBeInTheDocument()
    expect(within(card).queryByText('🏆 新 PB')).not.toBeInTheDocument()
  })

  it('计划部分完成时显示中性进度胶囊', async () => {
    await loginSession()
    renderApp('/report/2026-12-24')
    const card = await screen.findByRole('region', { name: '今日记录' })
    expect(within(card).getByText('计划 2/5')).toBeInTheDocument()
    expect(within(card).queryByText('✓ 计划 2/5')).not.toBeInTheDocument()
  })

  it('无计划但有加练时显示额外加练胶囊', async () => {
    await loginSession()
    const base = buildMockReport('2026-12-20') as ReportDto
    setMockReportOverride('2026-12-20', {
      ...base,
      activitySummary: [
        {
          id: 'craft-20',
          name: '棋艺',
          code: 'custom-weiqi',
          value: 1,
          unit: '局',
          completedAt: '2026-12-20T16:00:00+08:00',
        },
        {
          id: 'badminton-20',
          name: '羽毛球',
          code: 'custom-badminton',
          value: 20,
          unit: '分钟',
          completedAt: '2026-12-20T17:10:00+08:00',
        },
      ],
    })
    setMockWeeklyPlanOverride('2026-12-14', {
      weekStart: '2026-12-14',
      weekEnd: '2026-12-20',
      status: 'archived',
      version: 1,
      editable: false,
      days: [
        {
          businessDate: '2026-12-20',
          editable: false,
          isRestDay: true,
          items: [],
          mandatoryCount: 0,
          poolCount: 0,
          expectedDrawCount: 0,
        },
      ],
    })
    renderApp('/report/2026-12-20')
    const card = await screen.findByRole('region', { name: '今日记录' })
    expect(within(card).getByText('额外加练 2 项')).toBeInTheDocument()
    expect(within(card).queryByText('今日计划')).not.toBeInTheDocument()
    expect(within(card).getByText('棋艺')).toBeInTheDocument()
    expect(within(card).getByText('棋')).toBeInTheDocument()
    expect(within(card).getByText('羽')).toBeInTheDocument()
  })

  it('空日隐藏胶囊并展示空态文案', async () => {
    await loginSession()
    renderApp('/report/2026-12-20')
    const card = await screen.findByRole('region', { name: '今日记录' })
    expect(within(card).getByText('今日记录')).toBeInTheDocument()
    expect(within(card).queryByText(/计划 \d+\/\d+/)).not.toBeInTheDocument()
    expect(within(card).queryByText(/额外加练/)).not.toBeInTheDocument()
    expect(within(card).getByText('这一天还没有打卡记录')).toBeInTheDocument()
  })

  it('同时存在计划与加练时分组、虚线分隔并按打卡时间排序', async () => {
    await loginSession()
    renderApp('/report/2026-12-27')
    const card = await screen.findByRole('region', { name: '今日记录' })
    expect(within(card).getByText('今日计划')).toBeInTheDocument()
    expect(within(card).getByText('额外加练')).toBeInTheDocument()
    expect(within(card).getByText('1 项')).toBeInTheDocument()
    const rows = reportRows(card)
    expect(rows.map((row) => row.name)).toEqual(['钢琴', '阅读', '跳绳', '舞蹈', '颠球', '英语'])
    expect(rows.map((row) => row.time)).toEqual(['09:12', '09:28', '09:39', '10:05', '10:22', '18:20'])
    expect(within(card).getAllByText('★ 新纪录')).toHaveLength(2)
    expect(within(card).getByText('比上次多 10')).toBeInTheDocument()
    expect(within(card).getByText('比上次多 48')).toBeInTheDocument()
    const rope = within(card).getByText('128 个').closest('[data-record-row]') as HTMLElement
    const badges = [...rope.querySelectorAll('span')].map((node) => node.textContent)
    expect(badges.indexOf('★ 新纪录')).toBeGreaterThan(-1)
    expect(badges.indexOf('比上次多 48')).toBeGreaterThan(badges.indexOf('★ 新纪录'))
    expect(screen.getByText('爸爸留的话')).toBeInTheDocument()
    expect(screen.getByText('今天颠球和跳绳都练得很认真，阅读也刷新了纪录，继续保持这个节奏。')).toBeInTheDocument()
  })

  it('未完成计划项排在今日计划末尾，并展示未完成原因', async () => {
    await loginSession()
    const base = buildMockReport('2026-12-24') as ReportDto
    setMockReportOverride('2026-12-24', {
      ...base,
      incompleteReasons: [
        {
          id: 'reason-piano',
          items: ['钢琴'],
          createdAt: '2026-12-24T18:40:00+08:00',
          transcript: '今天有点累',
          reasonTag: 'tired',
          hasVoice: false,
          durationSec: null,
          completedLater: false,
          contentDeleted: false,
        },
      ],
    })
    renderApp('/report/2026-12-24')
    const card = await screen.findByRole('region', { name: '今日记录' })
    const rows = reportRows(card)
    const completed = rows.filter((row) => row.status === 'completed').map((row) => row.name)
    const incomplete = rows.filter((row) => row.status === 'incomplete')
    expect(completed.slice(0, 2)).toEqual(['英语', '阅读'])
    expect(incomplete.map((row) => row.name)).toEqual(['钢琴', '颠球', '手工'])
    expect(incomplete.every((row) => row.time === '未完成')).toBe(true)
    const piano = within(card).getByText('钢琴').closest('[data-record-row]') as HTMLElement
    expect(within(piano).getByText('未完成')).toBeInTheDocument()
    expect(within(piano).queryByText('分钟')).not.toBeInTheDocument()
    expect(within(piano).getByText(/有点累/)).toBeInTheDocument()
  })

  it('六个预设图标与自定义首字兜底都会渲染 32px 图标槽', async () => {
    await loginSession()
    renderApp('/report/2026-12-27')
    const card = await screen.findByRole('region', { name: '今日记录' })
    expect(card.querySelector('[data-icon-slot="piano"]')).not.toBeNull()
    expect(card.querySelector('[data-icon-slot="reading"]')).not.toBeNull()
    expect(card.querySelector('[data-icon-slot="jump_rope"]')).not.toBeNull()
    expect(card.querySelector('[data-icon-slot="dance"]')).not.toBeNull()
    expect(card.querySelector('[data-icon-slot="juggle"]')).not.toBeNull()
    expect(card.querySelector('[data-icon-slot="english_daily"]')).not.toBeNull()
    expect(card.querySelector('[data-icon="english_daily"]')).not.toBeNull()
    expect(card.querySelector('[data-icon="dance"]')).not.toBeNull()
    expect(card.querySelector('[data-icon="juggle"]')).not.toBeNull()
    expect(card.innerHTML).not.toMatch(/microphone|waveform|声波/)

    const report = {
      planTotal: 1,
      planDone: 0,
      plan: {
        detailsAvailable: true,
        items: [{ id: 'custom-1', name: '围棋', code: 'custom-weiqi', status: 'pending', locked: false }],
        weekDone: 0,
        weekTotal: 1,
      },
      interests: [],
      incompleteReasons: [],
    } as unknown as DailyReport
    const view = buildTodayRecords(report)
    expect(view.planRows[0]?.name).toBe('围棋')
    expect(resolveRecordIconKey({ name: '围棋', code: 'custom-weiqi' })).toBe('fallback')
  })

  it('同一计划项的额外记录归入额外加练', async () => {
    await loginSession()
    renderApp('/report/2026-12-25')
    const card = await screen.findByRole('region', { name: '今日记录' })
    expect(within(card).getByText('今日计划')).toBeInTheDocument()
    expect(within(card).getByText('额外加练')).toBeInTheDocument()
    const rows = reportRows(card)
    expect(rows.map((row) => `${row.name}:${row.time}`)).toEqual(['跳绳:08:42', '跳绳:22:34'])
  })
})

describe('favicon 与爸爸留言回归', () => {
  it('继续使用爸爸头像 favicon 资源', async () => {
    const html = (await import('../index.html?raw')).default
    expect(html).toContain('/favicon.ico?v=2')
    expect(html).toContain('/favicon-32x32.png?v=2')
    expect(html).toContain('/apple-touch-icon.png?v=2')
  })
})
