import { mockPassphrase } from '../mockMode'
import { silentWavBlob, silentWavBytes } from './audio'
import { MOCK_BUSINESS_DATE, MOCK_TOMORROW, buildMockReport, mockFamilySettings, toNoteDto } from './data'
import type { DadNoteDto } from '../types'

type MockState = {
  authenticated: boolean
  csrf: string
  notes: Map<string, DadNoteDto>
  audio: Map<string, { bytes: Uint8Array; durationSec: number }>
  loginFailures: number
  idempotency: Map<string, { status: number; body: unknown }>
}

const state: MockState = {
  authenticated: false,
  csrf: 'mock-csrf-anonymous',
  notes: new Map(),
  audio: new Map(),
  loginFailures: 0,
  idempotency: new Map(),
}

export function resetMockServer(): void {
  state.authenticated = false
  state.csrf = 'mock-csrf-anonymous'
  state.notes = new Map()
  state.audio = new Map()
  state.loginFailures = 0
  state.idempotency = new Map()
}

function requestId(): string {
  return `mock-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function ok(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ code: 'OK', message: 'ok', data, requestId: requestId() }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

function fail(status: number, code: string, message: string, data?: unknown, headers?: HeadersInit): Response {
  return new Response(JSON.stringify({ code, message, data, requestId: requestId() }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  })
}

function pathOf(input: RequestInfo | URL): { path: string; search: URLSearchParams } {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const url = new URL(raw, 'http://daddycoach.local')
  return { path: url.pathname.replace(/^\/api\/v1/, ''), search: url.searchParams }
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
  if (!state.authenticated) return fail(401, 'UNAUTHENTICATED', '未登录')
  return null
}

function requireWrite(input: RequestInfo | URL, init?: RequestInit): Response | null {
  const token = headerOf(input, init, 'X-CSRF-Token')
  const key = headerOf(input, init, 'Idempotency-Key')
  if (!token || token !== state.csrf) return fail(403, 'CSRF_INVALID', 'CSRF 校验失败')
  if (!key) return fail(422, 'IDEMPOTENCY_REQUIRED', '缺少幂等键')
  return null
}

export async function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const { path, search } = pathOf(input)
  const method = methodOf(input, init)
  if (import.meta.env.MODE !== 'test') {
    await new Promise((resolve) => setTimeout(resolve, 20))
  }

  if (path === '/auth/csrf' && method === 'GET') {
    return ok({ csrfToken: state.csrf })
  }

  if (path === '/auth/session' && method === 'GET') {
    if (!state.authenticated) return fail(401, 'UNAUTHENTICATED', '未登录')
    return ok({
      csrfToken: state.csrf,
      serverBusinessDate: MOCK_BUSINESS_DATE,
      tomorrow: MOCK_TOMORROW,
    })
  }

  if (path === '/auth/login' && method === 'POST') {
    const writeError = requireWrite(input, init)
    if (writeError) return writeError
    const body = await readJson(input, init)
    const passphrase = typeof body.passphrase === 'string' ? body.passphrase : ''
    if (state.loginFailures >= 8) {
      return fail(429, 'RATE_LIMITED', '尝试次数过多，请 30 秒后再试', undefined, { 'Retry-After': '30' })
    }
    if (passphrase !== mockPassphrase()) {
      state.loginFailures += 1
      return fail(401, 'UNAUTHENTICATED', '口令无效，请重试')
    }
    state.authenticated = true
    state.loginFailures = 0
    state.csrf = `mock-csrf-${Date.now()}`
    return ok({
      csrfToken: state.csrf,
      serverBusinessDate: MOCK_BUSINESS_DATE,
      expiresAt: '2026-12-24T21:29:00+08:00',
    })
  }

  if (path === '/auth/logout' && method === 'POST') {
    const writeError = requireWrite(input, init)
    if (writeError) return writeError
    state.authenticated = false
    state.csrf = 'mock-csrf-anonymous'
    return ok({})
  }

  if (path === '/family/settings' && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    return ok(mockFamilySettings)
  }

  const reportMatch = path.match(/^\/reports\/([^/]+)$/)
  if (reportMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    const date = decodeURIComponent(reportMatch[1] ?? '')
    if (date === '2026-12-19') return fail(500, 'INTERNAL', '日报暂时无法加载')
    const report = buildMockReport(date)
    if (!report) return fail(404, 'NOT_FOUND', '这一天还没有日报')
    const tomorrowNote = state.notes.get(MOCK_TOMORROW) ?? null
    return ok({ ...report, tomorrowNote })
  }

  const noteMatch = path.match(/^\/dad-notes\/([^/]+)$/)
  if (noteMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    const date = decodeURIComponent(noteMatch[1] ?? '')
    return ok({ note: state.notes.get(date) ?? null, serverBusinessDate: MOCK_BUSINESS_DATE })
  }

  if (noteMatch && method === 'PUT') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init)
    if (writeError) return writeError
    const date = decodeURIComponent(noteMatch[1] ?? '')
    if (date !== MOCK_TOMORROW) {
      return fail(409, 'DATE_ROLLED_OVER', '已跨日，请重新编辑', { serverBusinessDate: MOCK_BUSINESS_DATE })
    }
    const body = await readJson(input, init)
    const current = state.notes.get(date) ?? null
    const currentVersion = current?.version ?? 0
    if (typeof body.version === 'number' && body.version !== currentVersion) {
      return fail(409, 'VERSION_CONFLICT', '内容已更新，请核对后再提交', {
        currentVersion,
        serverBusinessDate: MOCK_BUSINESS_DATE,
        current,
      })
    }
    const content = typeof body.content === 'string' ? body.content.trim() : null
    const audioKey = typeof body.audioKey === 'string' ? body.audioKey : null
    if (!content && !audioKey) return fail(422, 'NOTE_EMPTY', '请填写文字或录一段语音')
    if (content && [...content].length > 120) return fail(422, 'NOTE_TOO_LONG', '留言最多 120 字')
    const saved = toNoteDto({
      targetDate: date,
      version: currentVersion + 1,
      content,
      audioKey,
      durationSec: audioKey ? (state.audio.get(audioKey)?.durationSec ?? 1) : null,
    })
    state.notes.set(date, saved)
    return ok({ note: saved, serverBusinessDate: MOCK_BUSINESS_DATE })
  }

  if (noteMatch && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init)
    if (writeError) return writeError
    const date = decodeURIComponent(noteMatch[1] ?? '')
    const version = Number(search.get('version') ?? '0')
    const current = state.notes.get(date)
    if (current && current.version !== version) {
      return fail(409, 'VERSION_CONFLICT', '内容已更新，请核对后再提交', {
        currentVersion: current.version,
        serverBusinessDate: MOCK_BUSINESS_DATE,
        current,
      })
    }
    state.notes.delete(date)
    return ok({})
  }

  const audioMatch = path.match(/^\/dad-notes\/([^/]+)\/audio$/)
  if (audioMatch && method === 'POST') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init)
    if (writeError) return writeError
    const audioKey = `audio-${Date.now()}`
    state.audio.set(audioKey, { bytes: silentWavBytes(2), durationSec: 2 })
    return ok({ audioKey, mediaId: audioKey, durationSec: 2, status: 'ready' })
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
    const writeError = requireWrite(input, init)
    if (writeError) return writeError
    const id = decodeURIComponent(playbackMatch[1] ?? '')
    const stored = state.audio.get(id)
    if (!stored && id !== 'dad-avatar') return fail(403, 'MEDIA_NOT_ACCESSIBLE', '这段录音暂时无法播放')
    const url = id === 'dad-avatar' ? '/dad.svg' : `/api/v1/media/${encodeURIComponent(id)}/content?ticket=mock`
    return ok({
      url,
      audioUrl: url,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      mediaType: id === 'dad-avatar' ? 'image/svg+xml' : 'audio/wav',
      durationSec: stored?.durationSec ?? null,
    })
  }

  const mediaDelete = path.match(/^\/media\/([^/]+)$/)
  if (mediaDelete && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init)
    if (writeError) return writeError
    state.audio.delete(decodeURIComponent(mediaDelete[1] ?? ''))
    return ok({})
  }

  const mediaContent = path.match(/^\/media\/([^/]+)\/content$/)
  if (mediaContent && method === 'GET') {
    const id = decodeURIComponent(mediaContent[1] ?? '')
    const stored = state.audio.get(id)
    if (!stored) return fail(410, 'MEDIA_EXPIRED', '播放地址已过期，请再试一次')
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
    return ok({ jobId: decodeURIComponent(jobMatch[1] ?? ''), status: 'succeeded' })
  }

  return fail(404, 'NOT_FOUND', '接口不存在')
}
