import { isIsoDate } from './dates'

function encodeDate(date: string): string {
  if (!isIsoDate(date)) {
    throw new Error('日期格式无效')
  }
  return encodeURIComponent(date)
}

function encodeId(id: string): string {
  if (!id.trim()) {
    throw new Error('资源编号无效')
  }
  return encodeURIComponent(id)
}

export const endpoints = {
  login: () => '/auth/login',
  logout: () => '/auth/logout',
  session: () => '/auth/session',
  family: () => '/family',
  report: (date: string) => `/reports/${encodeDate(date)}`,
  dadNote: (date: string) => `/dad-notes/${encodeDate(date)}`,
  dadNoteAudio: (date: string) => `/dad-notes/${encodeDate(date)}/audio`,
  job: (id: string) => `/jobs/${encodeId(id)}`,
  incompleteVoice: (id: string) => `/incomplete-reasons/${encodeId(id)}/voice`,
  mediaPlayback: (id: string) => `/media/${encodeId(id)}/playback`,
} as const
