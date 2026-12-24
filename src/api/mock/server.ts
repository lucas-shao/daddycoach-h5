import { addCalendarDays } from '../dates'
import { mockPassphrase } from '../mockMode'
import { silentWavBlob, silentWavBytes } from './audio'
import { MOCK_BUSINESS_DATE, buildMockReport, emptyNote, mockSession } from './data'
import type { DadNote } from '../types'

type MockState = {
  authenticated: boolean
  csrf: string
  notes: Map<string, DadNote>
  audio: Map<string, { bytes: Uint8Array; durationSec: number }>
  loginFailures: number
}

const state: MockState = {
  authenticated: false,
  csrf: 'mock-csrf-anonymous',
  notes: new Map(),
  audio: new Map(),
  loginFailures: 0,
}

export function resetMockServer(): void {
  state.authenticated = false
  state.csrf = 'mock-csrf-anonymous'
  state.notes = new Map()
  state.audio = new Map()
  state.loginFailures = 0
}

function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  })
}

function error(status: number, message: string, extra?: Record<string, unknown>): Response {
  return json({ message, ...extra }, status)
}

function pathOf(input: RequestInfo | URL): string {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const url = new URL(raw, 'http://daddycoach.local')
  return url.pathname.replace(/^\/api\/v1/, '')
}

function methodOf(input: RequestInfo | URL, init?: RequestInit): string {
  if (init?.method) return init.method.toUpperCase()
  if (typeof input !== 'string' && !(input instanceof URL)) return input.method.toUpperCase()
  return 'GET'
}

function headerOf(input: RequestInfo | URL, init: RequestInit | undefined, name: string): string | null {
  const headers = new Headers(init?.headers ?? (typeof input !== 'string' && !(input instanceof URL) ? input.headers : undefined))
  return headers.get(name)
}

async function readJson(input: RequestInfo | URL, init?: RequestInit): Promise<Record<string, unknown>> {
  if (init?.body && typeof init.body === 'string') {
    return JSON.parse(init.body) as Record<string, unknown>
  }
  if (typeof input !== 'string' && !(input instanceof URL)) {
    const text = await input.clone().text()
    return text ? (JSON.parse(text) as Record<string, unknown>) : {}
  }
  return {}
}

function requireAuth(): Response | null {
  if (!state.authenticated) return error(401, '未登录')
  return null
}

function requireCsrf(input: RequestInfo | URL, init?: RequestInit): Response | null {
  const token = headerOf(input, init, 'X-CSRF-Token')
  const requestId = headerOf(input, init, 'X-Client-Request-Id')
  if (!token || token !== state.csrf) return error(403, 'CSRF 校验失败')
  if (!requestId) return error(422, '缺少请求编号')
  return null
}

export async function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const path = pathOf(input)
  const method = methodOf(input, init)
  if (import.meta.env.MODE !== 'test') {
    await new Promise((resolve) => setTimeout(resolve, 20))
  }

  if (path === '/auth/session' && method === 'GET') {
    return json(mockSession(state.authenticated, state.csrf))
  }

  if (path === '/auth/login' && method === 'POST') {
    const body = await readJson(input, init)
    const passphrase = typeof body.passphrase === 'string' ? body.passphrase : ''
    if (state.loginFailures >= 8) {
      return error(429, '尝试次数过多，请 30 秒后再试', { retryAfterSec: 30 })
    }
    if (passphrase !== mockPassphrase()) {
      state.loginFailures += 1
      return error(401, '口令无效，请重试')
    }
    state.authenticated = true
    state.loginFailures = 0
    state.csrf = `mock-csrf-${Date.now()}`
    return json(mockSession(true, state.csrf))
  }

  if (path === '/auth/logout' && method === 'POST') {
    const csrfError = requireCsrf(input, init)
    if (csrfError) return csrfError
    state.authenticated = false
    state.csrf = 'mock-csrf-anonymous'
    return new Response(null, { status: 204 })
  }

  if (path === '/family' && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    return json({ family: mockSession(true, state.csrf).family, capabilities: mockSession(true, state.csrf).capabilities })
  }

  const reportMatch = path.match(/^\/reports\/([^/]+)$/)
  if (reportMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    const date = decodeURIComponent(reportMatch[1] ?? '')
    if (date === '2026-12-19') {
      return error(500, '日报暂时无法加载')
    }
    const report = buildMockReport(date)
    if (!report) return error(404, '这一天还没有日报')
    return json(report)
  }

  const noteMatch = path.match(/^\/dad-notes\/([^/]+)$/)
  if (noteMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    const date = decodeURIComponent(noteMatch[1] ?? '')
    return json(state.notes.get(date) ?? emptyNote(date))
  }

  if (noteMatch && method === 'PUT') {
    const authError = requireAuth()
    if (authError) return authError
    const csrfError = requireCsrf(input, init)
    if (csrfError) return csrfError
    const date = decodeURIComponent(noteMatch[1] ?? '')
    const expected = addCalendarDays(MOCK_BUSINESS_DATE, 1)
    if (date !== expected) return error(409, '已跨日，请重新编辑')
    const body = await readJson(input, init)
    const current = state.notes.get(date) ?? emptyNote(date)
    if (typeof body.version === 'number' && body.version !== current.version) {
      return error(409, '内容已更新，请核对后再提交')
    }
    const content = typeof body.content === 'string' ? body.content : null
    const audioKey = typeof body.audioKey === 'string' ? body.audioKey : null
    const contentType =
      content && audioKey ? 'TEXT_VOICE' : audioKey ? 'VOICE' : content ? 'TEXT' : null
    if (!contentType) return error(422, '请填写文字或录一段语音')
    const saved: DadNote = {
      targetDate: date,
      version: current.version + 1,
      contentType,
      content,
      audioKey,
      durationSec: audioKey ? (state.audio.get(audioKey)?.durationSec ?? 1) : null,
      transcript: null,
      published: true,
    }
    state.notes.set(date, saved)
    return json(saved)
  }

  if (noteMatch && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    const csrfError = requireCsrf(input, init)
    if (csrfError) return csrfError
    const date = decodeURIComponent(noteMatch[1] ?? '')
    state.notes.delete(date)
    return new Response(null, { status: 204 })
  }

  const audioMatch = path.match(/^\/dad-notes\/([^/]+)\/audio$/)
  if (audioMatch && method === 'POST') {
    const authError = requireAuth()
    if (authError) return authError
    const csrfError = requireCsrf(input, init)
    if (csrfError) return csrfError
    const audioKey = `audio-${Date.now()}`
    const bytes = silentWavBytes(2)
    state.audio.set(audioKey, { bytes, durationSec: 2 })
    return json({ audioKey, mediaId: audioKey, durationSec: 2 })
  }

  const voiceMatch = path.match(/^\/incomplete-reasons\/([^/]+)\/voice$/)
  if (voiceMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    return new Response(silentWavBlob(5), {
      status: 200,
      headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' },
    })
  }

  const playbackMatch = path.match(/^\/media\/([^/]+)\/playback$/)
  if (playbackMatch && method === 'POST') {
    const authError = requireAuth()
    if (authError) return authError
    const csrfError = requireCsrf(input, init)
    if (csrfError) return csrfError
    const id = decodeURIComponent(playbackMatch[1] ?? '')
    const stored = state.audio.get(id)
    if (!stored) return error(404, '录音已失效')
    return json({
      url: `/api/v1/mock-media/${encodeURIComponent(id)}`,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    })
  }

  const mediaMatch = path.match(/^\/mock-media\/([^/]+)$/)
  if (mediaMatch && method === 'GET') {
    const id = decodeURIComponent(mediaMatch[1] ?? '')
    const stored = state.audio.get(id)
    if (!stored) return error(404, '录音已失效')
    const copy = new Uint8Array(stored.bytes.byteLength)
    copy.set(stored.bytes)
    return new Response(new Blob([copy.buffer], { type: 'audio/wav' }), {
      status: 200,
      headers: { 'Content-Type': 'audio/wav' },
    })
  }

  const jobMatch = path.match(/^\/jobs\/([^/]+)$/)
  if (jobMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    return json({ id: decodeURIComponent(jobMatch[1] ?? ''), status: 'ready' })
  }

  return error(404, '接口不存在')
}
