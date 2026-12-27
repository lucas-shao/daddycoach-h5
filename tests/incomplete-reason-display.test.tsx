import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/App'
import { queryClient } from '../src/app/queryClient'
import { fetchCsrf, fetchSession, hydrateFamily, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { buildMockReport } from '../src/api/mock/data'
import { setMockReportOverride } from '../src/api/mock/server'
import type { IncompleteReasonDto, ReportDto } from '../src/api/types'

async function loginSession() {
  const csrf = await fetchCsrf()
  session.setCsrf(csrf.csrfToken)
  const loggedIn = await login('family-demo')
  session.setCsrf(loggedIn.csrfToken)
  const snapshot = await fetchSession()
  session.applySession(snapshot!)
  await hydrateFamily()
}

function renderApp(path = '/report') {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function reportWithReason(reason: IncompleteReasonDto): ReportDto {
  return {
    ...(buildMockReport('2026-12-23') as ReportDto),
    incompleteReasons: [reason],
  }
}

function baseReason(overrides: Partial<IncompleteReasonDto> = {}): IncompleteReasonDto {
  return {
    id: 'reason-jump-rope',
    items: ['跳绳'],
    createdAt: '2026-12-23T18:40:00+08:00',
    transcript: null,
    reasonTag: null,
    hasVoice: false,
    durationSec: null,
    completedLater: false,
    contentDeleted: false,
    ...overrides,
  }
}

async function renderReason(reason: IncompleteReasonDto) {
  await loginSession()
  setMockReportOverride('2026-12-23', reportWithReason(reason))
  renderApp('/report')
  expect(await screen.findByText('她想告诉你')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '回应她' })).toBeInTheDocument()
  expect(document.querySelector('[data-icon="message"]')).not.toBeNull()
  expect(screen.queryByText('今日关注')).not.toBeInTheDocument()
}

function expectNoEmptyQuotes() {
  expect(screen.queryByText('“”')).not.toBeInTheDocument()
  expect(document.body.textContent).not.toContain('“”')
}

function expectNoEnglishReasonCodes() {
  expect(screen.queryByText('late_class')).not.toBeInTheDocument()
  expect(screen.queryByText('lots_of_homework')).not.toBeInTheDocument()
  expect(screen.queryByText('tired')).not.toBeInTheDocument()
  expect(document.body.textContent).not.toContain('late_class')
  expect(document.body.textContent).not.toContain('lots_of_homework')
}

describe('她想告诉你：未完成原因展示', () => {
  it.each([
    ['late_class', '下课晚了'],
    ['lots_of_homework', '作业多'],
    ['tired', '有点累'],
  ] as const)('把 %s 显示为中文标签 %s', async (reasonTag, label) => {
    await renderReason(baseReason({ reasonTag }))
    expect(screen.getAllByText(label)).toHaveLength(1)
    expectNoEnglishReasonCodes()
    expectNoEmptyQuotes()
    expect(screen.queryByRole('button', { name: '播放说明语音' })).not.toBeInTheDocument()
  })

  it('已是中文的标签原样展示一次', async () => {
    await renderReason(baseReason({ reasonTag: '下课晚了' }))
    expect(screen.getAllByText('下课晚了')).toHaveLength(1)
    expectNoEmptyQuotes()
  })

  it('仅标签时显示中文标签一次，不渲染空引号', async () => {
    await renderReason(baseReason({ reasonTag: 'lots_of_homework' }))
    expect(screen.getAllByText('作业多')).toHaveLength(1)
    expect(screen.queryByText('lots_of_homework')).not.toBeInTheDocument()
    expectNoEmptyQuotes()
    expect(screen.queryByText(/“.*”/)).not.toBeInTheDocument()
  })

  it('仅语音时展示播放条，不渲染空引号', async () => {
    await renderReason(baseReason({ hasVoice: true, durationSec: 5 }))
    expect(await screen.findByRole('button', { name: '播放说明语音' })).toBeInTheDocument()
    expect(screen.getByText('5 秒')).toBeInTheDocument()
    expectNoEmptyQuotes()
    expect(screen.queryByText('下课晚了')).not.toBeInTheDocument()
    expect(screen.queryByText('作业多')).not.toBeInTheDocument()
    expect(screen.queryByText('有点累')).not.toBeInTheDocument()
  })

  it('文字加标签时同时展示引用原文和中文标签', async () => {
    await renderReason(
      baseReason({
        transcript: '今天作业写到很晚。',
        reasonTag: 'lots_of_homework',
      }),
    )
    expect(screen.getByText('“今天作业写到很晚。”')).toBeInTheDocument()
    expect(screen.getAllByText('作业多')).toHaveLength(1)
    expect(screen.queryByText('lots_of_homework')).not.toBeInTheDocument()
    expectNoEmptyQuotes()
  })

  it('后来完成时保留状态，并单独展示中文标签', async () => {
    await renderReason(
      baseReason({
        reasonTag: 'tired',
        completedLater: true,
      }),
    )
    expect(screen.getByText('后来完成了')).toBeInTheDocument()
    expect(screen.getByText('有点累')).toBeInTheDocument()
    expect(screen.queryByText('tired')).not.toBeInTheDocument()
    expectNoEmptyQuotes()
  })

  it('内容已删除时不展示原文、标签或播放入口', async () => {
    await renderReason(
      baseReason({
        transcript: '今天下课晚了，可能来不及跳绳。',
        reasonTag: 'late_class',
        hasVoice: true,
        durationSec: 5,
        completedLater: true,
        contentDeleted: true,
      }),
    )
    expect(screen.getByText('说明内容已到期或删除。')).toBeInTheDocument()
    expect(screen.getByText('后来完成了')).toBeInTheDocument()
    expect(screen.queryByText('今天下课晚了，可能来不及跳绳。')).not.toBeInTheDocument()
    expect(screen.queryByText('“今天下课晚了，可能来不及跳绳。”')).not.toBeInTheDocument()
    expect(screen.queryByText('下课晚了')).not.toBeInTheDocument()
    expect(screen.queryByText('late_class')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '播放说明语音' })).not.toBeInTheDocument()
    expectNoEmptyQuotes()
  })
})
