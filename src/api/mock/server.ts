import { mockPassphrase } from '../mockMode'
import { silentWavBlob, silentWavBytes } from './audio'
import {
  MOCK_BUSINESS_DATE,
  MOCK_TOMORROW,
  buildMockReport,
  buildMockWeeklyPlan,
  mockDevices,
  mockEnglishDetails,
  mockFamilySettings,
  mockMathDetails,
  mockReminders,
  toNoteDto,
} from './data'
import type { DadAvatarRef, DadNoteDto, DeviceItem, EnglishReportDetail, JobDto } from '../types'
import { isLearningEnabled } from '../../app/featureFlags'
import { countGraphemes } from '../../features/note/graphemes'

type MockState = {
  authenticated: boolean
  csrf: string
  notes: Map<string, DadNoteDto>
  audio: Map<string, { bytes: Uint8Array; durationSec: number }>
  loginFailures: number
  idempotency: Map<string, { status: number; body: unknown; fingerprint: string }>
  audioAsync: boolean
  jobs: Map<string, JobDto>
  devices: DeviceItem[]
  pairingSeq: number
  privacyConfirmedAt: string | null
  deletedRecords: Set<string>
  englishDetails: Record<string, EnglishReportDetail>
  forceDateRollover: boolean
  reportOverrides: Map<string, unknown>
  weeklyPlanOverrides: Map<string, unknown>
  weeklyPlanSequences: Map<string, unknown[]>
  weeklyPlanFailures: Set<string>
}

const state: MockState = createState()
const requestedPaths: string[] = []
const inflightPaths: string[] = []
const pathDelays = new Map<string, number>()
const requestEvents: Array<{ path: string; type: 'start' | 'end'; active: string[] }> = []
let dadAvatar: DadAvatarRef = mockFamilySettings.dadAvatar
let playbackSeq = 0
let playbackTtlMs = 5 * 60 * 1000

export function getMockRequestedPaths(): string[] {
  return [...requestedPaths]
}

export function getMockRequestEvents(): Array<{ path: string; type: 'start' | 'end'; active: string[] }> {
  return requestEvents.map((event) => ({ ...event, active: [...event.active] }))
}

export function setMockDadAvatar(avatar: DadAvatarRef): void {
  dadAvatar = avatar
}

export function setMockPlaybackTtlMs(ms: number): void {
  playbackTtlMs = ms
}

export function setMockAuthenticated(authenticated: boolean): void {
  state.authenticated = authenticated
}

export function setMockPathDelay(path: string, ms: number | null): void {
  if (ms == null) pathDelays.delete(path)
  else pathDelays.set(path, ms)
}

function createState(): MockState {
  return {
    authenticated: false,
    csrf: 'mock-csrf-anonymous',
    notes: seedNotes(),
    audio: seedAudio(),
    loginFailures: 0,
    idempotency: new Map(),
    audioAsync: false,
    jobs: new Map(),
    devices: mockDevices.map((item) => ({ ...item })),
    pairingSeq: 0,
    privacyConfirmedAt: mockFamilySettings.privacyConfirmedAt,
    deletedRecords: new Set(),
    englishDetails: structuredClone(mockEnglishDetails),
    forceDateRollover: false,
    reportOverrides: new Map(),
    weeklyPlanOverrides: new Map(),
    weeklyPlanSequences: new Map(),
    weeklyPlanFailures: new Set(),
  }
}

function seedNotes(): Map<string, DadNoteDto> {
  return new Map([
    [
      '2026-12-27',
      toNoteDto({
        targetDate: '2026-12-27',
        version: 1,
        content: '今天颠球和跳绳都练得很认真，阅读也刷新了纪录，继续保持这个节奏。',
        audioKey: null,
        durationSec: null,
        savedAt: '2026-12-27T18:36:00+08:00',
      }),
    ],
  ])
}

function seedAudio(): Map<string, { bytes: Uint8Array; durationSec: number }> {
  return new Map([
    ['eng-rec-usually', { bytes: silentWavBytes(4), durationSec: 4 }],
    ['eng-rec-eight', { bytes: silentWavBytes(3), durationSec: 3 }],
  ])
}

export function resetMockServer(): void {
  Object.assign(state, createState())
  requestedPaths.length = 0
  inflightPaths.length = 0
  pathDelays.clear()
  requestEvents.length = 0
  dadAvatar = mockFamilySettings.dadAvatar
  playbackSeq = 0
  playbackTtlMs = 5 * 60 * 1000
}

export function setMockAudioAsync(enabled: boolean): void {
  state.audioAsync = enabled
}

export function setMockDateRollover(enabled: boolean): void {
  state.forceDateRollover = enabled
}

export function seedMockNote(note: DadNoteDto): void {
  state.notes.set(note.targetDate, note)
}

export function getMockNote(date: string): DadNoteDto | null {
  return state.notes.get(date) ?? null
}

export function setMockReportOverride(date: string, report: unknown | null): void {
  if (report == null) state.reportOverrides.delete(date)
  else state.reportOverrides.set(date, report)
}

export function setMockWeeklyPlanOverride(weekStart: string, plan: unknown | null): void {
  if (plan == null) state.weeklyPlanOverrides.delete(weekStart)
  else state.weeklyPlanOverrides.set(weekStart, plan)
}

export function setMockWeeklyPlanSequence(weekStart: string, plans: unknown[] | null): void {
  if (plans == null || plans.length === 0) state.weeklyPlanSequences.delete(weekStart)
  else state.weeklyPlanSequences.set(weekStart, [...plans])
}

export function setMockWeeklyPlanFailure(weekStart: string, failed = true): void {
  if (failed) state.weeklyPlanFailures.add(weekStart)
  else state.weeklyPlanFailures.delete(weekStart)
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

function fingerprintOf(method: string, path: string, init?: RequestInit): string {
  const body = typeof init?.body === 'string' ? init.body : init?.body instanceof FormData ? 'form' : ''
  return `${method} ${path} ${body}`
}

function requireAuth(): Response | null {
  if (!state.authenticated) return fail(401, 'UNAUTHENTICATED', '未登录')
  return null
}

function isWritableNoteDate(date: string): boolean {
  return date <= MOCK_BUSINESS_DATE || date === MOCK_TOMORROW || Boolean(buildMockReport(date))
}

function shanghaiNowIso(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date())
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '00'
  return `${pick('year')}-${pick('month')}-${pick('day')}T${pick('hour')}:${pick('minute')}:${pick('second')}+08:00`
}

function rejectIfNoteDateClosed(date: string): Response | null {
  if (state.forceDateRollover || !isWritableNoteDate(date)) {
    return fail(409, 'DATE_ROLLED_OVER', '已跨日，请重新编辑', {
      serverBusinessDate: MOCK_BUSINESS_DATE,
      tomorrow: MOCK_TOMORROW,
    })
  }
  return null
}

function requireWrite(input: RequestInfo | URL, init: RequestInit | undefined, method: string, path: string): Response | null {
  const token = headerOf(input, init, 'X-CSRF-Token')
  const key = headerOf(input, init, 'Idempotency-Key')
  if (!token || token !== state.csrf) return fail(403, 'CSRF_INVALID', 'CSRF 校验失败')
  if (!key) return fail(422, 'IDEMPOTENCY_REQUIRED', '缺少幂等键')
  const fingerprint = fingerprintOf(method, path, init)
  const cached = state.idempotency.get(key)
  if (cached) {
    if (cached.fingerprint !== fingerprint) {
      return fail(409, 'IDEMPOTENCY_CONFLICT', '请勿重复提交不同内容')
    }
    return new Response(JSON.stringify(cached.body), {
      status: cached.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    })
  }
  return null
}

async function rememberWrite(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  method: string,
  path: string,
  response: Response,
): Promise<Response> {
  const key = headerOf(input, init, 'Idempotency-Key')
  if (!key || !response.ok) return response
  const body = await response.clone().json()
  state.idempotency.set(key, {
    status: response.status,
    body,
    fingerprint: fingerprintOf(method, path, init),
  })
  return response
}

export async function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (init?.signal?.aborted) {
    throw new DOMException('请求已取消', 'AbortError')
  }
  const { path, search } = pathOf(input)
  const method = methodOf(input, init)
  requestedPaths.push(path)
  inflightPaths.push(path)
  requestEvents.push({ path, type: 'start', active: [...inflightPaths] })
  const delayMs = pathDelays.get(path) ?? (import.meta.env.MODE !== 'test' ? 20 : 0)
  try {
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
    return await dispatchMock(path, search, method, input, init)
  } finally {
    const index = inflightPaths.lastIndexOf(path)
    if (index >= 0) inflightPaths.splice(index, 1)
    requestEvents.push({ path, type: 'end', active: [...inflightPaths] })
  }
}

async function dispatchMock(
  path: string,
  search: URLSearchParams,
  method: string,
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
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
    const writeError = requireWrite(input, init, method, path)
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
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    state.authenticated = false
    state.csrf = 'mock-csrf-anonymous'
    return ok({})
  }

  if (path === '/family/settings' && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    return ok({ ...mockFamilySettings, dadAvatar, privacyConfirmedAt: state.privacyConfirmedAt })
  }

  if (path === '/family/privacy-confirmation' && method === 'PUT') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const body = await readJson(input, init)
    if (body.confirmed !== true) return fail(422, 'VALIDATION_FAILED', '请确认已阅读隐私说明')
    state.privacyConfirmedAt = state.privacyConfirmedAt ?? '2026-12-24T20:00:00+08:00'
    return ok({ privacyConfirmedAt: state.privacyConfirmedAt })
  }

  if (path === '/family/data' && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const body = await readJson(input, init)
    if (body.passphrase !== mockPassphrase() || body.confirm !== 'DELETE') {
      return fail(422, 'VALIDATION_FAILED', '请输入家庭口令并键入 DELETE')
    }
    const jobId = `job-wipe-${Date.now()}`
    state.jobs.set(jobId, { jobId, status: 'succeeded', result: null })
    return ok({ jobId, status: 'queued', pollAfterMs: 1000 }, 202)
  }

  if (path === '/devices' && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    return ok({ items: state.devices.filter((item) => !item.revokedAt) })
  }

  if (path === '/devices/pairing-codes' && method === 'POST') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    state.pairingSeq += 1
    const pairingCode = String(480000 + state.pairingSeq).slice(-6)
    return ok({
      pairingCode,
      expiresAt: '2026-12-23T21:39:00+08:00',
    })
  }

  const deviceMatch = path.match(/^\/devices\/([^/]+)$/)
  if (deviceMatch && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const id = decodeURIComponent(deviceMatch[1] ?? '')
    const device = state.devices.find((item) => item.id === id)
    if (!device) return fail(404, 'NOT_FOUND', '没有找到对应内容')
    device.revokedAt = '2026-12-23T21:40:00+08:00'
    return ok(null)
  }

  if (path === '/settings/reminders' && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    return ok({ ...mockReminders, mockBoundary: true })
  }

  const weeklyMatch = path.match(/^\/weekly-plans\/([^/]+)$/)
  if (weeklyMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    const weekStart = decodeURIComponent(weeklyMatch[1] ?? '')
    if (state.weeklyPlanFailures.has(weekStart)) {
      return fail(500, 'INTERNAL', '本周计划暂时无法加载')
    }
    const sequence = state.weeklyPlanSequences.get(weekStart)
    const sequenced = sequence && sequence.length > 0 ? (sequence.length > 1 ? sequence.shift() : sequence[0]) : undefined
    const override = sequenced ?? state.weeklyPlanOverrides.get(weekStart)
    const plan = override ?? buildMockWeeklyPlan(weekStart)
    if (!plan) {
      return ok({
        weekStart,
        weekEnd: weekStart,
        status: null,
        version: 0,
        editable: false,
        days: [],
      })
    }
    return ok(plan)
  }

  const reportMatch = path.match(/^\/reports\/([^/]+)$/)
  if (reportMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    const date = decodeURIComponent(reportMatch[1] ?? '')
    if (date === '2026-12-19') return fail(500, 'INTERNAL', '日报暂时无法加载')
    const override = state.reportOverrides.get(date)
    const report = override ?? buildMockReport(date)
    if (!report) return fail(404, 'NOT_FOUND', '这一天还没有日报')
    const tomorrowNote = state.notes.get(MOCK_TOMORROW) ?? null
    const dadNote = state.notes.get(date) ?? null
    return ok({ ...(report as Record<string, unknown>), dadNote, tomorrowNote })
  }

  const mathMatch = path.match(/^\/reports\/([^/]+)\/math\/([^/]+)$/)
  if (mathMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    if (!isLearningEnabled()) return fail(404, 'FEATURE_DISABLED', '功能未开启')
    const date = decodeURIComponent(mathMatch[1] ?? '')
    const id = decodeURIComponent(mathMatch[2] ?? '')
    if (state.deletedRecords.has(`math-session:${id}`)) return fail(404, 'NOT_FOUND', '没有找到对应内容')
    const detail = mockMathDetails[id]
    if (!detail || detail.businessDate !== date) return fail(404, 'NOT_FOUND', '没有找到对应内容')
    return ok(detail)
  }

  const englishMatch = path.match(/^\/reports\/([^/]+)\/english\/([^/]+)$/)
  if (englishMatch && method === 'GET') {
    const authError = requireAuth()
    if (authError) return authError
    if (!isLearningEnabled()) return fail(404, 'FEATURE_DISABLED', '功能未开启')
    const date = decodeURIComponent(englishMatch[1] ?? '')
    const id = decodeURIComponent(englishMatch[2] ?? '')
    if (state.deletedRecords.has(`english-session:${id}`)) return fail(404, 'NOT_FOUND', '没有找到对应内容')
    const detail = state.englishDetails[id]
    if (!detail || detail.businessDate !== date) return fail(404, 'NOT_FOUND', '没有找到对应内容')
    return ok(detail)
  }

  const learningMatch = path.match(/^\/learning-records\/([^/]+)\/([^/]+)$/)
  if (learningMatch && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    if (!isLearningEnabled()) return fail(404, 'FEATURE_DISABLED', '功能未开启')
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const type = decodeURIComponent(learningMatch[1] ?? '')
    const id = decodeURIComponent(learningMatch[2] ?? '')
    state.deletedRecords.add(`${type}:${id}`)
    return ok(null)
  }

  const recordingMatch = path.match(/^\/english\/attempts\/([^/]+)\/recording$/)
  if (recordingMatch && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    if (!isLearningEnabled()) return fail(404, 'FEATURE_DISABLED', '功能未开启')
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const attemptId = decodeURIComponent(recordingMatch[1] ?? '')
    for (const detail of Object.values(state.englishDetails)) {
      for (const target of detail.targets) {
        const attempt = target.attempts.find((item) => item.id === attemptId)
        if (attempt) {
          if (attempt.recordingMediaId) state.audio.delete(attempt.recordingMediaId)
          attempt.recordingMediaId = null
          attempt.recordingDeleted = true
          return ok(null)
        }
      }
    }
    return fail(404, 'NOT_FOUND', '没有找到对应内容')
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
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const date = decodeURIComponent(noteMatch[1] ?? '')
    const closed = rejectIfNoteDateClosed(date)
    if (closed) return closed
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
    const incomingAudio = typeof body.audioKey === 'string' ? body.audioKey : null
    const keepAudio = body.keepAudio === true
    const audioKey = incomingAudio ?? (keepAudio ? (current?.audioMediaId ?? null) : null)
    if (!content && !audioKey) return fail(422, 'NOTE_EMPTY', '请填写文字或录一段语音')
    if (content && countGraphemes(content) > 120) return fail(422, 'NOTE_TOO_LONG', '留言最多 120 字')
    const saved = toNoteDto({
      targetDate: date,
      version: currentVersion + 1,
      content,
      audioKey,
      durationSec: audioKey ? (state.audio.get(audioKey)?.durationSec ?? current?.durationSec ?? 1) : null,
      savedAt: shanghaiNowIso(),
    })
    state.notes.set(date, saved)
    return await rememberWrite(input, init, method, path, ok({ note: saved, serverBusinessDate: MOCK_BUSINESS_DATE }))
  }

  if (noteMatch && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const date = decodeURIComponent(noteMatch[1] ?? '')
    const closed = rejectIfNoteDateClosed(date)
    if (closed) return closed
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
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const date = decodeURIComponent(audioMatch[1] ?? '')
    const closed = rejectIfNoteDateClosed(date)
    if (closed) return closed
    const audioKey = `audio-${Date.now()}`
    state.audio.set(audioKey, { bytes: silentWavBytes(2), durationSec: 2 })
    if (state.audioAsync) {
      const jobId = `job-audio-${Date.now()}`
      state.jobs.set(jobId, {
        jobId,
        status: 'succeeded',
        result: { audioKey, mediaId: audioKey, durationSec: 2, status: 'ready' },
      })
      return ok({ jobId, status: 'queued', pollAfterMs: 10 }, 202)
    }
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
    const writeError = requireWrite(input, init, method, path)
    if (writeError) return writeError
    const id = decodeURIComponent(playbackMatch[1] ?? '')
    const stored = state.audio.get(id)
    if (!stored && id !== 'dad-avatar') return fail(403, 'MEDIA_NOT_ACCESSIBLE', '这段录音暂时无法播放')
    playbackSeq += 1
    const url =
      id === 'dad-avatar'
        ? `/api/v1/media/dad-avatar/content?ticket=mock-${playbackSeq}`
        : `/api/v1/media/${encodeURIComponent(id)}/content?ticket=mock`
    return ok({
      url,
      audioUrl: url,
      expiresAt: new Date(Date.now() + playbackTtlMs).toISOString(),
      mediaType: id === 'dad-avatar' ? 'image/png' : 'audio/wav',
      durationSec: stored?.durationSec ?? null,
    })
  }

  const mediaDelete = path.match(/^\/media\/([^/]+)$/)
  if (mediaDelete && method === 'DELETE') {
    const authError = requireAuth()
    if (authError) return authError
    const writeError = requireWrite(input, init, method, path)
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
    const jobId = decodeURIComponent(jobMatch[1] ?? '')
    const job = state.jobs.get(jobId)
    if (!job) return fail(404, 'NOT_FOUND', '没有找到对应内容')
    return ok(job)
  }

  return fail(404, 'NOT_FOUND', '接口不存在')
}
