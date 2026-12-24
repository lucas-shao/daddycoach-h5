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
  csrf: () => '/auth/csrf',
  login: () => '/auth/login',
  logout: () => '/auth/logout',
  session: () => '/auth/session',
  familySettings: () => '/family/settings',
  privacyConfirmation: () => '/family/privacy-confirmation',
  familyData: () => '/family/data',
  devices: () => '/devices',
  pairingCodes: () => '/devices/pairing-codes',
  device: (id: string) => `/devices/${encodeId(id)}`,
  report: (date: string) => `/reports/${encodeDate(date)}`,
  reportMath: (date: string, id: string) => `/reports/${encodeDate(date)}/math/${encodeId(id)}`,
  reportEnglish: (date: string, id: string) => `/reports/${encodeDate(date)}/english/${encodeId(id)}`,
  weeklyPlan: (weekStart: string) => `/weekly-plans/${encodeDate(weekStart)}`,
  reminders: () => '/settings/reminders',
  dadNote: (date: string) => `/dad-notes/${encodeDate(date)}`,
  dadNoteDelete: (date: string, version: number) =>
    `/dad-notes/${encodeDate(date)}?version=${encodeURIComponent(String(version))}`,
  dadNoteAudio: (date: string) => `/dad-notes/${encodeDate(date)}/audio`,
  job: (id: string) => `/jobs/${encodeId(id)}`,
  incompleteVoice: (id: string) => `/incomplete-reasons/${encodeId(id)}/voice`,
  incompleteContent: (id: string) => `/incomplete-reasons/${encodeId(id)}/content`,
  mediaPlayback: (id: string) => `/media/${encodeId(id)}/playback`,
  media: (id: string) => `/media/${encodeId(id)}`,
  englishRecording: (id: string) => `/english/attempts/${encodeId(id)}/recording`,
  learningRecord: (type: string, id: string) => `/learning-records/${encodeId(type)}/${encodeId(id)}`,
} as const
