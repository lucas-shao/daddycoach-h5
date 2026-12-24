export type IsoDate = string

export type FamilyConfig = {
  dadAvatarUrl: string | null
  childNickname: string | null
}

export type Capabilities = {
  whisper: boolean
}

export type SessionSnapshot = {
  authenticated: boolean
  csrfToken: string
  businessDate: IsoDate
  syncedAt: string
  family: FamilyConfig
  capabilities: Capabilities
}

export type CheckInStatus = 'checked_in' | 'incomplete' | 'rest' | 'unscheduled'

export type IncompleteReason = {
  id: string
  time: string
  itemName: string
  statusLabel: string
  transcriptText: string
  hasVoice: boolean
  durationSec: number | null
  waveform: number[] | null
}

export type WeekDay = {
  date: IsoDate
  weekdayLabel: string
  dayOfMonth: number
  selected: boolean
}

export type PlanProgress = {
  mustDone: number
  mustTotal: number
  mustItems: string[]
  choiceDone: number
  choiceTotal: number
  choiceLabel: string
  weekDone: number
  weekTotal: number
}

export type InterestItem = {
  id: string
  kind: 'piano' | 'jump_rope' | 'other'
  name: string
  result: string
  time: string
  newPb: boolean
  deltaLabel: string | null
}

export type MathSummary = {
  tutoringCount: number
  variantFirstTry: string
  stuckPoint: string | null
  challengeDone: number
  challengeTotal: number
  firstTryCorrect: number
  newlyMastered: number
  masteredHint: string | null
  detail: string
}

export type EnglishSummary = {
  sentenceCount: number
  retryWords: string[]
  detail: string
}

export type DailyReport = {
  date: IsoDate
  dateLabel: string
  checkInStatus: CheckInStatus
  checkInLabel: string
  completedAt: string | null
  streakDays: number
  planDone: number
  planTotal: number
  syncedAt: string
  incompleteReasons: IncompleteReason[]
  weekDays: WeekDay[]
  plan: PlanProgress
  interests: InterestItem[]
  math: MathSummary | null
  english: EnglishSummary | null
  focusTips: string[]
}

export type NoteContentType = 'TEXT' | 'VOICE' | 'TEXT_VOICE'

export type DadNote = {
  targetDate: IsoDate
  version: number
  contentType: NoteContentType | null
  content: string | null
  audioKey: string | null
  durationSec: number | null
  transcript: string | null
  published: boolean
}

export type AudioUploadResult = {
  audioKey: string
  mediaId: string
  durationSec: number
  jobId?: string
}

export type JobStatus = {
  id: string
  status: 'pending' | 'ready' | 'failed'
  audioKey?: string
  mediaId?: string
  durationSec?: number
}

export type PlaybackTicket = {
  url: string
  expiresAt: string
}

export const DEFAULT_CHILD_NICKNAME = '孩子'
export const DEFAULT_DAD_AVATAR = '/dad.svg'
export const NOTE_TEXT_LIMIT = 120
export const NOTE_AUDIO_MAX_SEC = 60
export const NOTE_AUDIO_MIN_SEC = 1
