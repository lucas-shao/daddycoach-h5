import { api, apiJson, newIdempotencyKey } from './client'
import { endpoints } from './endpoints'
import { adaptFamilySettings, adaptNote, adaptReport, defaultAvatarUrl } from './adapt'
import {
  parseCsrf,
  parseDadNotePayload,
  parseFamilySettings,
  parseLogin,
  parseReport,
  parseSession,
} from './validate'
import { session } from './session'
import type {
  AudioUploadQueued,
  AudioUploadReady,
  AudioUploadResult,
  DadNote,
  DailyReport,
  FamilySettings,
  JobDto,
  LoginPayload,
  PlaybackTicket,
  SessionPayload,
} from './types'
import { ApiError } from './errors'

const reportSnapshots = new Map<string, DailyReport>()

export async function fetchCsrf(signal?: AbortSignal): Promise<{ csrfToken: string }> {
  const data = await apiJson<unknown>(endpoints.csrf(), { signal, skipAuthExpire: true })
  return parseCsrf(data)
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

export async function login(passphrase: string): Promise<LoginPayload> {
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

export async function hydrateFamily(): Promise<void> {
  const settings = await fetchFamilySettings()
  let avatarUrl: string | null = defaultAvatarUrl()
  if (settings.dadAvatar?.mediaId) {
    try {
      const ticket = await fetchPlaybackTicket(settings.dadAvatar.mediaId)
      avatarUrl = ticket.url || ticket.audioUrl
    } catch {
      avatarUrl = defaultAvatarUrl()
    }
  }
  session.applyFamily(adaptFamilySettings(settings, avatarUrl), {
    whisper: settings.features.whisperDeployed,
    dadNoteTranscriptionAvailable: settings.features.dadNoteTranscriptionAvailable,
  })
}

export async function fetchReport(date: string, signal?: AbortSignal): Promise<DailyReport> {
  const data = await apiJson<unknown>(endpoints.report(date), { signal })
  const dto = parseReport(data)
  const adapted = adaptReport(dto)
  const cached = reportSnapshots.get(date)
  if (cached && adapted.sourceVersion < cached.sourceVersion) {
    return cached
  }
  reportSnapshots.set(date, adapted)
  if (session.family.settingsVersion && dto.businessDate) {
    // settings refresh is handled by the report page when versions diverge
  }
  return adapted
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
    transcribe: boolean
  },
  idempotencyKey: string,
): Promise<DadNote> {
  const data = await apiJson<unknown>(endpoints.dadNote(date), {
    method: 'PUT',
    idempotencyKey,
    body: JSON.stringify(payload),
  })
  const parsed = parseDadNotePayload(data)
  return adaptNote(parsed.note, date)
}

export async function deleteDadNote(date: string, version: number, idempotencyKey: string): Promise<void> {
  await apiJson(endpoints.dadNoteDelete(date, version), {
    method: 'DELETE',
    idempotencyKey,
  })
}

async function pollJob(jobId: string, pollAfterMs: number): Promise<AudioUploadResult> {
  let wait = pollAfterMs || 1000
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, wait))
    const job = await apiJson<JobDto>(endpoints.job(jobId))
    if (job.status === 'succeeded' && job.audioKey && job.mediaId && typeof job.durationSec === 'number') {
      return { audioKey: job.audioKey, mediaId: job.mediaId, durationSec: job.durationSec }
    }
    if (job.status === 'failed' || job.status === 'timeout') {
      throw new ApiError(422, '录音处理失败，请重试', 'AUDIO_INVALID')
    }
    wait = Math.min(4000, wait * 2 || 1000)
  }
  throw new ApiError(504, '录音处理超时，请重试', 'AUDIO_INVALID')
}

export async function uploadDadNoteAudio(
  date: string,
  blob: Blob,
  idempotencyKey: string,
): Promise<AudioUploadResult> {
  const form = new FormData()
  form.append('file', blob, blob.type.includes('mp4') ? 'note.m4a' : 'note.webm')
  const res = await api(endpoints.dadNoteAudio(date), {
    method: 'POST',
    idempotencyKey,
    body: form,
  })
  const envelope = (await res.json()) as { data: AudioUploadReady | AudioUploadQueued }
  if (res.status === 202 || envelope.data.status === 'queued') {
    const queued = envelope.data as AudioUploadQueued
    return pollJob(queued.jobId, queued.pollAfterMs)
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
  return apiJson<PlaybackTicket>(endpoints.mediaPlayback(mediaId), {
    method: 'POST',
    idempotencyKey: newIdempotencyKey(),
  })
}

export function resetReportSnapshots(): void {
  reportSnapshots.clear()
}
