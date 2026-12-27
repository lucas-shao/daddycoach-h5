import { api, apiJson, newIdempotencyKey } from './client'
import { endpoints } from './endpoints'
import {
  adaptFamilySettings,
  adaptNote,
  adaptReport,
  defaultAvatarUrl,
  markPlanDetailsUnavailable,
  mergeWeeklyPlanIntoReport,
  sameOriginMediaUrl,
} from './adapt'
import { filterReportDto, filterWeeklyPlan } from './learningFilter'
import { mondayOfWeek } from './dates'
import {
  parseCsrf,
  parseDadNotePayload,
  parseDevices,
  parseEnglishDetail,
  parseFamilySettings,
  parseJob,
  parseLogin,
  parseMathDetail,
  parsePairingCode,
  parsePrivacyConfirmation,
  parseReminders,
  parseReport,
  parseSession,
  parseWeeklyPlan,
} from './validate'
import { session } from './session'
import { pollAudioJob, pollJob } from './jobs'
import type {
  AudioUploadQueued,
  AudioUploadReady,
  AudioUploadResult,
  DadNote,
  DailyReport,
  DeviceItem,
  EnglishReportDetail,
  FamilySettings,
  FamilyWipeResult,
  MathReportDetail,
  PairingCode,
  PlaybackTicket,
  PrivacyConfirmation,
  ReminderSettings,
  SessionPayload,
  WeeklyPlan,
} from './types'
import { ApiError } from './errors'
import { noteAudioFileName } from '../audio/transcode'

const reportSnapshots = new Map<string, DailyReport>()

const PLAYBACK_SAFETY_BUFFER_MS = 30_000
const PLAYBACK_DEFAULT_TTL_MS = 4 * 60_000

type AvatarPlaybackCache = {
  epoch: number
  mediaId: string
  url: string
  freshUntil: number
}

let csrfInflight: Promise<{ csrfToken: string }> | null = null
let hydrateInflight: Promise<void> | null = null
let bootstrapInflight: Promise<boolean> | null = null
let avatarPlaybackCache: AvatarPlaybackCache | null = null
let avatarPlaybackInflight: { mediaId: string; promise: Promise<string> } | null = null

export function clearAvatarPlaybackCache(): void {
  avatarPlaybackCache = null
  avatarPlaybackInflight = null
}

export function resetSessionRuntime(): void {
  csrfInflight = null
  hydrateInflight = null
  bootstrapInflight = null
  clearAvatarPlaybackCache()
}

export function isSessionHydrated(): boolean {
  return session.authenticated && session.familyHydrated
}

function playbackFreshUntil(expiresAt: string): number {
  const parsed = Date.parse(expiresAt)
  if (!Number.isFinite(parsed)) {
    return Date.now() + PLAYBACK_DEFAULT_TTL_MS
  }
  return parsed - PLAYBACK_SAFETY_BUFFER_MS
}

export async function fetchCsrf(signal?: AbortSignal): Promise<{ csrfToken: string }> {
  if (!signal && csrfInflight) return csrfInflight
  const request = apiJson<unknown>(endpoints.csrf(), { signal, skipAuthExpire: true }).then(parseCsrf)
  if (!signal) csrfInflight = request
  try {
    return await request
  } finally {
    if (!signal && csrfInflight === request) csrfInflight = null
  }
}

export async function fetchSession(signal?: AbortSignal): Promise<SessionPayload | null> {
  try {
    const data = await apiJson<unknown>(endpoints.session(), { signal, skipAuthExpire: true })
    return parseSession(data)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function login(passphrase: string): Promise<import('./types').LoginPayload> {
  const data = await apiJson<unknown>(endpoints.login(), {
    method: 'POST',
    body: JSON.stringify({ passphrase }),
    skipAuthExpire: true,
    idempotencyKey: newIdempotencyKey(),
  })
  return parseLogin(data)
}

export async function logout(): Promise<void> {
  await apiJson(endpoints.logout(), {
    method: 'POST',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function fetchFamilySettings(signal?: AbortSignal): Promise<FamilySettings> {
  const data = await apiJson<unknown>(endpoints.familySettings(), { signal })
  return parseFamilySettings(data)
}

async function resolveDadAvatarPlaybackUrl(mediaId: string): Promise<string> {
  const cached = avatarPlaybackCache
  if (
    cached &&
    cached.epoch === session.epoch &&
    cached.mediaId === mediaId &&
    Date.now() < cached.freshUntil
  ) {
    return cached.url
  }
  if (avatarPlaybackInflight && avatarPlaybackInflight.mediaId === mediaId) {
    return avatarPlaybackInflight.promise
  }
  const promise = (async () => {
    const ticket = await fetchPlaybackTicket(mediaId)
    const url = sameOriginMediaUrl(ticket)
    avatarPlaybackCache = {
      epoch: session.epoch,
      mediaId,
      url,
      freshUntil: playbackFreshUntil(ticket.expiresAt),
    }
    return url
  })()
  avatarPlaybackInflight = { mediaId, promise }
  try {
    return await promise
  } finally {
    if (avatarPlaybackInflight?.promise === promise) {
      avatarPlaybackInflight = null
    }
  }
}

export async function applyFamilySettings(settings: FamilySettings): Promise<void> {
  let avatarUrl: string | null = defaultAvatarUrl()
  if (settings.dadAvatar?.mediaId) {
    try {
      avatarUrl = await resolveDadAvatarPlaybackUrl(settings.dadAvatar.mediaId)
    } catch {
      avatarUrl = defaultAvatarUrl()
    }
  } else {
    clearAvatarPlaybackCache()
  }
  session.applyFamily(adaptFamilySettings(settings, avatarUrl), {
    whisper: settings.features.whisperDeployed,
    dadNoteTranscriptionAvailable: settings.features.dadNoteTranscriptionAvailable,
  })
}

export async function hydrateFamily(): Promise<void> {
  if (hydrateInflight) return hydrateInflight
  hydrateInflight = (async () => {
    const settings = await fetchFamilySettings()
    await applyFamilySettings(settings)
  })().finally(() => {
    hydrateInflight = null
  })
  return hydrateInflight
}

export async function ensureSessionReady(options?: { force?: boolean }): Promise<boolean> {
  if (!options?.force && isSessionHydrated()) {
    return true
  }
  if (bootstrapInflight) return bootstrapInflight
  const request = (async () => {
    const csrfTask = session.csrf
      ? Promise.resolve(session.csrf)
      : fetchCsrf().then((payload) => {
          session.setCsrf(payload.csrfToken)
          return payload.csrfToken
        })
    const sessionTask = fetchSession()
    const [, snapshot] = await Promise.all([csrfTask, sessionTask])
    if (!snapshot) {
      clearAvatarPlaybackCache()
      if (session.authenticated) {
        session.expire()
      }
      return false
    }
    session.applySession(snapshot)
    await hydrateFamily()
    return true
  })()
  bootstrapInflight = request
  try {
    return await request
  } finally {
    if (bootstrapInflight === request) bootstrapInflight = null
  }
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  )
}

function reportHasPlanProgress(report: DailyReport): boolean {
  return report.planTotal > 0 || report.planDone > 0
}

function weeklyPlanDay(plan: WeeklyPlan, businessDate: string) {
  return plan.days.find((day) => day.businessDate === businessDate) ?? null
}

function weeklyPlanDayMissingItems(plan: WeeklyPlan, businessDate: string): boolean {
  const day = weeklyPlanDay(plan, businessDate)
  return !day || day.items.length === 0
}

type WeeklyPlanPrefetch =
  | { ok: true; weekStart: string; plan: WeeklyPlan }
  | { ok: false; weekStart: string; error: unknown }

async function attachWeeklyPlanDetails(
  adapted: DailyReport,
  businessDate: string,
  signal?: AbortSignal,
  prefetched?: WeeklyPlanPrefetch,
): Promise<DailyReport> {
  const weekStart = mondayOfWeek(businessDate)
  let plan: WeeklyPlan
  if (prefetched && prefetched.weekStart === weekStart) {
    if (!prefetched.ok) throw prefetched.error
    plan = prefetched.plan
  } else {
    plan = await fetchWeeklyPlan(weekStart, signal)
  }
  if (reportHasPlanProgress(adapted) && weeklyPlanDayMissingItems(plan, businessDate)) {
    plan = await fetchWeeklyPlan(weekStart, signal)
  }
  const day = weeklyPlanDay(plan, businessDate)
  if (!day) return markPlanDetailsUnavailable(adapted)
  const merged = mergeWeeklyPlanIntoReport(adapted, plan)
  if (reportHasPlanProgress(adapted) && merged.plan.items.length === 0) {
    return markPlanDetailsUnavailable(adapted)
  }
  return merged
}

export async function fetchReport(date: string, signal?: AbortSignal): Promise<DailyReport> {
  const weekStart = mondayOfWeek(date)
  const reportPromise = apiJson<unknown>(endpoints.report(date), { signal })
  const planPromise: Promise<WeeklyPlanPrefetch> = fetchWeeklyPlan(weekStart, signal).then(
    (plan) => ({ ok: true, weekStart, plan }),
    (error: unknown) => ({ ok: false, weekStart, error }),
  )
  const data = await reportPromise
  const parsed = parseReport(data)
  const dto = filterReportDto(parsed)
  let adapted = adaptReport(dto)
  try {
    adapted = await attachWeeklyPlanDetails(adapted, dto.businessDate, signal, await planPromise)
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error
    adapted = markPlanDetailsUnavailable(adapted)
  }
  if (adapted.date !== date) {
    return adapted
  }
  const cached = reportSnapshots.get(date)
  if (cached && adapted.sourceVersion < cached.sourceVersion) {
    return cached
  }
  reportSnapshots.set(date, adapted)
  return adapted
}

export async function fetchWeeklyPlan(weekStart: string, signal?: AbortSignal): Promise<WeeklyPlan> {
  const data = await apiJson<unknown>(endpoints.weeklyPlan(weekStart), { signal })
  return filterWeeklyPlan(parseWeeklyPlan(data))
}

export async function fetchMathDetail(date: string, id: string, signal?: AbortSignal): Promise<MathReportDetail> {
  const data = await apiJson<unknown>(endpoints.reportMath(date, id), { signal })
  return parseMathDetail(data)
}

export async function fetchEnglishDetail(
  date: string,
  id: string,
  signal?: AbortSignal,
): Promise<EnglishReportDetail> {
  const data = await apiJson<unknown>(endpoints.reportEnglish(date, id), { signal })
  return parseEnglishDetail(data)
}

export async function fetchDadNote(date: string, signal?: AbortSignal): Promise<DadNote> {
  const data = await apiJson<unknown>(endpoints.dadNote(date), { signal })
  const payload = parseDadNotePayload(data)
  return adaptNote(payload.note, date)
}

export async function putDadNote(
  date: string,
  payload: {
    version: number
    content?: string
    audioKey?: string
    transcribe?: boolean
    keepAudio?: boolean
  },
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<DadNote> {
  const body: Record<string, unknown> = {
    version: payload.version,
    transcribe: payload.transcribe ?? false,
  }
  if (payload.content) body.content = payload.content
  if (payload.keepAudio) {
    body.keepAudio = true
  } else if (payload.audioKey) {
    body.audioKey = payload.audioKey
  }
  const data = await apiJson<unknown>(endpoints.dadNote(date), {
    method: 'PUT',
    idempotencyKey,
    body: JSON.stringify(body),
    signal,
  })
  const parsed = parseDadNotePayload(data)
  return adaptNote(parsed.note, date)
}

export async function deleteDadNote(
  date: string,
  version: number,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<void> {
  await apiJson(endpoints.dadNoteDelete(date, version), {
    method: 'DELETE',
    idempotencyKey,
    signal,
  })
}

export async function uploadDadNoteAudio(
  date: string,
  blob: Blob,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<AudioUploadResult> {
  const form = new FormData()
  form.append('file', blob, noteAudioFileName(blob))
  const res = await api(endpoints.dadNoteAudio(date), {
    method: 'POST',
    idempotencyKey,
    body: form,
    signal,
  })
  const envelope = (await res.json()) as { code?: string; data: AudioUploadReady | AudioUploadQueued }
  if (envelope.code && envelope.code !== 'OK') {
    throw new ApiError(res.status, '录音上传失败，请重试', envelope.code, null, envelope.data)
  }
  if (res.status === 202 || envelope.data.status === 'queued') {
    const queued = envelope.data as AudioUploadQueued
    return pollAudioJob(queued.jobId, queued.pollAfterMs || 1000, signal)
  }
  const ready = envelope.data as AudioUploadReady
  return { audioKey: ready.audioKey, mediaId: ready.mediaId, durationSec: ready.durationSec }
}

export async function deleteMedia(id: string): Promise<void> {
  await apiJson(endpoints.media(id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function fetchIncompleteVoice(id: string, signal?: AbortSignal): Promise<Blob> {
  const res = await api(endpoints.incompleteVoice(id), { signal })
  return res.blob()
}

export async function fetchPlaybackTicket(mediaId: string): Promise<PlaybackTicket> {
  const ticket = await apiJson<PlaybackTicket>(endpoints.mediaPlayback(mediaId), {
    method: 'POST',
    idempotencyKey: newIdempotencyKey(),
  })
  const url = sameOriginMediaUrl(ticket)
  return { ...ticket, url, audioUrl: url }
}

export async function fetchDevices(signal?: AbortSignal): Promise<DeviceItem[]> {
  const data = await apiJson<unknown>(endpoints.devices(), { signal })
  return parseDevices(data)
}

export async function createPairingCode(): Promise<PairingCode> {
  const data = await apiJson<unknown>(endpoints.pairingCodes(), {
    method: 'POST',
    idempotencyKey: newIdempotencyKey(),
    body: JSON.stringify({}),
  })
  return parsePairingCode(data)
}

export async function deleteDevice(id: string): Promise<void> {
  await apiJson(endpoints.device(id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function confirmPrivacy(): Promise<PrivacyConfirmation> {
  const data = await apiJson<unknown>(endpoints.privacyConfirmation(), {
    method: 'PUT',
    idempotencyKey: newIdempotencyKey(),
    body: JSON.stringify({ confirmed: true }),
  })
  return parsePrivacyConfirmation(data)
}

export async function fetchReminders(signal?: AbortSignal): Promise<ReminderSettings> {
  const data = await apiJson<unknown>(endpoints.reminders(), { signal })
  return parseReminders(data)
}

export async function deleteLearningRecord(type: string, id: string): Promise<void> {
  await apiJson(endpoints.learningRecord(type, id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function deleteEnglishRecording(id: string): Promise<void> {
  await apiJson(endpoints.englishRecording(id), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
  })
}

export async function deleteFamilyData(passphrase: string, confirm: string): Promise<FamilyWipeResult> {
  const res = await api(endpoints.familyData(), {
    method: 'DELETE',
    idempotencyKey: newIdempotencyKey(),
    body: JSON.stringify({ passphrase, confirm }),
  })
  if (res.status === 202) {
    const envelope = (await res.json()) as { data: { jobId: string; pollAfterMs?: number } }
    const job = await pollJob(envelope.data.jobId, envelope.data.pollAfterMs || 1000)
    parseJob(job)
    return { jobId: envelope.data.jobId, status: job.status === 'succeeded' ? 'done' : 'queued' }
  }
  return { jobId: null, status: 'done' }
}

export function resetReportSnapshots(): void {
  reportSnapshots.clear()
  resetSessionRuntime()
}
