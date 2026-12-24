import { api, apiJson, newClientRequestId } from './client'
import { endpoints } from './endpoints'
import { parseDadNote, parseReport, parseSession } from './validate'
import type { AudioUploadResult, DadNote, DailyReport, PlaybackTicket, SessionSnapshot } from './types'

export async function fetchSession(signal?: AbortSignal): Promise<SessionSnapshot> {
  const data = await apiJson<unknown>(endpoints.session(), { signal, skipAuthExpire: true })
  return parseSession(data)
}

export async function login(passphrase: string): Promise<SessionSnapshot> {
  const data = await apiJson<unknown>(endpoints.login(), {
    method: 'POST',
    body: JSON.stringify({ passphrase }),
    skipAuthExpire: true,
  })
  return parseSession(data)
}

export async function logout(): Promise<void> {
  await api(endpoints.logout(), {
    method: 'POST',
    clientRequestId: newClientRequestId(),
  })
}

export async function fetchReport(date: string, signal?: AbortSignal): Promise<DailyReport> {
  const data = await apiJson<unknown>(endpoints.report(date), { signal })
  return parseReport(data)
}

export async function fetchDadNote(date: string, signal?: AbortSignal): Promise<DadNote> {
  const data = await apiJson<unknown>(endpoints.dadNote(date), { signal })
  return parseDadNote(data)
}

export async function putDadNote(
  date: string,
  payload: {
    version: number
    contentType: 'TEXT' | 'VOICE' | 'TEXT_VOICE'
    content?: string
    audioKey?: string
    transcribe: boolean
  },
  clientRequestId: string,
): Promise<DadNote> {
  const data = await apiJson<unknown>(endpoints.dadNote(date), {
    method: 'PUT',
    clientRequestId,
    body: JSON.stringify(payload),
  })
  return parseDadNote(data)
}

export async function deleteDadNote(date: string, version: number, clientRequestId: string): Promise<void> {
  await api(endpoints.dadNote(date), {
    method: 'DELETE',
    clientRequestId,
    body: JSON.stringify({ version }),
  })
}

export async function uploadDadNoteAudio(
  date: string,
  blob: Blob,
  clientRequestId: string,
): Promise<AudioUploadResult> {
  const form = new FormData()
  form.append('file', blob, blob.type.includes('mp4') ? 'note.m4a' : 'note.webm')
  const data = await apiJson<AudioUploadResult>(endpoints.dadNoteAudio(date), {
    method: 'POST',
    clientRequestId,
    body: form,
  })
  return data
}

export async function fetchIncompleteVoice(id: string, signal?: AbortSignal): Promise<Blob> {
  const res = await api(endpoints.incompleteVoice(id), { signal })
  return res.blob()
}

export async function fetchPlaybackTicket(mediaId: string): Promise<PlaybackTicket> {
  return apiJson<PlaybackTicket>(endpoints.mediaPlayback(mediaId), {
    method: 'POST',
    clientRequestId: newClientRequestId(),
  })
}
