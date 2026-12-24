export type IsoDate = string

export type ApiEnvelope<T> = {
  code: string
  message: string
  data: T
  requestId: string
  errors?: Array<{ field: string; reason: string }>
}

export type CsrfPayload = {
  csrfToken: string
}

export type LoginPayload = {
  csrfToken: string
  serverBusinessDate: IsoDate
  expiresAt: string
}

export type SessionPayload = {
  csrfToken: string
  serverBusinessDate: IsoDate
  tomorrow: IsoDate
}

export type DadAvatarRef = {
  id: string
  mediaId: string
} | null

export type FamilySettings = {
  settingsVersion: number
  privacyConfirmedAt: string | null
  dadAvatar: DadAvatarRef
  dadPhotos: Array<{ id: string; mediaId: string }>
  features: {
    whisperDeployed: boolean
    dadNoteTranscriptionAvailable: boolean
  }
}

export type AiServiceStatus = 'ok' | 'login_required' | 'quota_reached' | 'unavailable'

export type AiDegrade = {
  status: 'ok' | 'degraded'
  reason: string | null
  retryable: boolean
}

export type CheckInSummary = {
  status: 'checked_in' | 'incomplete' | 'rest' | 'unscheduled'
  completedAt: string | null
  streakDays: number
  planDone: number
  planTotal: number
}

export type WeeklyPlanSummary = {
  weekDone: number
  weekTotal: number
  mustDone: number
  mustTotal: number
  mustItems: string[]
  choiceDone: number
  choiceTotal: number
  choiceLabel: string
  days: Array<{ date: IsoDate }>
}

export type ActivitySummaryItem = {
  id: string
  kind: 'piano' | 'jump_rope' | 'other'
  name: string
  result: string
  time: string
}

export type PbEvent = {
  id: string
  activityId: string
  label: string
}

export type OptionalAssignmentSummary = {
  fromItem: string | null
  toItem: string | null
  done: number
  total: number
}

export type IncompleteReasonDto = {
  id: string
  items: string[]
  createdAt: string
  transcript: string | null
  reasonTag: string | null
  hasVoice: boolean
  durationSec: number | null
  completedLater: boolean
  contentDeleted: boolean
}

export type ChallengeSummary = {
  done: number
  total: number
  firstTryCorrect: number
  newlyMastered: number
  masteredHint: string | null
  ratio: string | null
}

export type MathSummaryDto = {
  tutoringCount: number
  variantFirstTry: string | null
  stuckPoint: string | null
  detail: string | null
}

export type EnglishSummaryDto = {
  sentenceCount: number
  retryWords: string[]
  detail: string | null
}

export type NoteContentType = 'TEXT' | 'VOICE' | 'TEXT_VOICE'

export type DadNoteDto = {
  id: string
  targetDate: IsoDate
  contentType: NoteContentType | null
  content: string | null
  hasAudio: boolean
  audioMediaId: string | null
  durationSec: number | null
  transcribe: boolean
  transcriptAvailable: boolean
  transcript: string | null
  readAt: string | null
  playedAt: string | null
  version: number
  editable: boolean
}

export type DadNotePayload = {
  note: DadNoteDto | null
  serverBusinessDate: IsoDate
}

export type ReportDto = {
  businessDate: IsoDate
  serverBusinessDate: IsoDate
  tomorrow: IsoDate
  checkInSummary: CheckInSummary
  weeklyPlanSummary: WeeklyPlanSummary
  activitySummary: ActivitySummaryItem[]
  pbEvents: PbEvent[]
  optionalAssignmentSummary: OptionalAssignmentSummary | null
  incompleteReasons: IncompleteReasonDto[]
  challengeSummary: ChallengeSummary | null
  mathSummary: MathSummaryDto | null
  englishSummary: EnglishSummaryDto | null
  summary: string | null
  attentionItems: string[]
  dadNote: DadNoteDto | null
  tomorrowNote: DadNoteDto | null
  aiService: { status: AiServiceStatus }
  dadNoteTranscriptionAvailable: boolean
  generatedAt: string
  sourceVersion: number
  ai?: AiDegrade
}

export type AudioUploadReady = {
  audioKey: string
  mediaId: string
  durationSec: number
  status: 'ready'
}

export type AudioUploadQueued = {
  jobId: string
  status: 'queued'
  pollAfterMs: number
}

export type JobDto = {
  jobId: string
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'timeout'
  audioKey?: string
  mediaId?: string
  durationSec?: number
}

export type PlaybackTicket = {
  url: string
  audioUrl: string
  expiresAt: string
  mediaType: string
  durationSec: number | null
}

export type FamilyConfig = {
  dadAvatarUrl: string | null
  childNickname: string | null
  settingsVersion: number
  dadNoteTranscriptionAvailable: boolean
}

export type Capabilities = {
  whisper: boolean
  dadNoteTranscriptionAvailable: boolean
}

export type CheckInStatus = CheckInSummary['status']

export type IncompleteReason = {
  id: string
  time: string
  itemName: string
  statusLabel: string
  transcriptText: string
  hasVoice: boolean
  durationSec: number | null
  waveform: number[] | null
  contentDeleted: boolean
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
  variantFirstTry: string | null
  stuckPoint: string | null
  challengeDone: number
  challengeTotal: number
  firstTryCorrect: number
  newlyMastered: number
  masteredHint: string | null
  challengeRatio: string | null
  detail: string | null
}

export type EnglishSummary = {
  sentenceCount: number
  retryWords: string[]
  detail: string | null
}

export type DailyReport = {
  date: IsoDate
  dateLabel: string
  tomorrow: IsoDate
  checkInStatus: CheckInStatus
  checkInLabel: string
  completedAt: string | null
  streakDays: number
  planDone: number
  planTotal: number
  syncedAt: string
  sourceVersion: number
  incompleteReasons: IncompleteReason[]
  weekDays: WeekDay[]
  plan: PlanProgress
  interests: InterestItem[]
  math: MathSummary | null
  english: EnglishSummary | null
  focusTips: string[]
  summary: string | null
  aiNotice: string | null
  dadNoteTranscriptionAvailable: boolean
}

export type DadNote = {
  id: string | null
  targetDate: IsoDate
  version: number
  contentType: NoteContentType | null
  content: string | null
  audioKey: string | null
  durationSec: number | null
  transcript: string | null
  published: boolean
  editable: boolean
}

export type AudioUploadResult = {
  audioKey: string
  mediaId: string
  durationSec: number
}

export const DEFAULT_CHILD_NICKNAME = '孩子'
export const DEFAULT_DAD_AVATAR = '/dad.svg'
export const NOTE_TEXT_LIMIT = 120
export const NOTE_AUDIO_MAX_SEC = 60
export const NOTE_AUDIO_MIN_SEC = 1
