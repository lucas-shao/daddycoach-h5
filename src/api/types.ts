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
  status: 'checked_in' | 'completed' | 'incomplete' | 'pending' | 'partial' | 'explained' | 'rest' | 'unscheduled' | 'unplanned'
  completedAt: string | null
  checkedInAt?: string | null
  streakDays: number
  planDone?: number
  planTotal?: number
  plannedCount?: number
  completedCount?: number
}

export type WeeklyPlanSummary = {
  weekDone?: number
  weekTotal?: number
  completedToDate?: number
  plannedToDate?: number
  mustDone?: number
  mustTotal?: number
  mustItems?: string[]
  choiceDone?: number
  choiceTotal?: number
  choiceLabel?: string
  weekStart?: IsoDate
  saved?: boolean
  days: Array<{ date?: IsoDate; businessDate?: IsoDate; status?: string }>
}

export type ActivityKind = 'piano' | 'jump_rope' | 'english_daily' | 'reading' | 'dance' | 'juggle' | 'other'

export type ActivitySummaryItem = {
  id?: string
  kind?: ActivityKind | 'custom'
  code?: string | null
  iconKey?: string | null
  icon_key?: string | null
  category?: string | null
  metricType?: string | null
  metric_type?: string | null
  name: string
  result?: string
  time?: string
  value?: number | string | null
  unit?: string | null
  isBreakthrough?: boolean
  completedAt?: string | null
  delta?: number | null
  planned?: boolean | null
  inPlan?: boolean | null
  isPlanned?: boolean | null
}

export type PbEvent = {
  id?: string
  activityId?: string
  recordId?: string
  label?: string
  name?: string
  previousValue?: number
  newValue?: number
  delta?: number
  achievedAt?: string
}

export type OptionalAssignmentSummary = {
  fromItem?: string | null
  toItem?: string | null
  done?: number
  total?: number
  assigned?: string[]
  swapped?: boolean
  completed?: number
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
  tutoringCount?: number
  sessions?: number
  variantFirstTry?: string | null
  firstIndependentCorrectRate?: string | number | null
  stuckPoint?: string | null
  detail?: string | null
  items?: Array<{ sessionId: string; title?: string | null }>
}

export type EnglishSummaryDto = {
  sentenceCount?: number
  distinctSentences?: number
  retryWords?: string[]
  focusWords?: string[]
  detail?: string | null
  items?: Array<{ sessionId: string; title?: string | null }>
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
  savedAt?: string | null
  publishedAt?: string | null
  updatedAt?: string | null
  createdAt?: string | null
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
  challengeSummary?: ChallengeSummary | null
  mathSummary?: MathSummaryDto | null
  englishSummary?: EnglishSummaryDto | null
  summary: string | null
  attentionItems: Array<string | { text?: string; factRefs?: number[] }>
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
  result?: {
    audioKey?: string
    mediaId?: string
    durationSec?: number
    status?: string
  } | null
  failureReason?: string | null
  pollAfterMs?: number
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

export type CheckInStatus = 'checked_in' | 'incomplete' | 'rest' | 'unscheduled'

export type IncompleteReason = {
  id: string
  time: string
  itemName: string
  statusLabel: string
  reasonTagLabel: string | null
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

export type PlanItemDisplayStatus = 'pending' | 'completed' | 'locked'

export type PlanItemView = {
  id: string
  name: string
  code?: string
  status: PlanItemDisplayStatus
  locked: boolean
}

export type PlanProgress = {
  items: PlanItemView[]
  detailsAvailable: boolean
  weekDone: number
  weekTotal: number
}

export type InterestItem = {
  id: string
  kind: ActivityKind
  code?: string
  name: string
  result: string
  time: string
  newPb: boolean
  deltaLabel: string | null
  planned?: boolean | null
}

export type LearningSessionRef = {
  id: string
  title: string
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
  sessions: LearningSessionRef[]
}

export type EnglishSummary = {
  sentenceCount: number
  retryWords: string[]
  detail: string | null
  sessions: LearningSessionRef[]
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
  savedAt: string | null
}

export type AudioUploadResult = {
  audioKey: string
  mediaId: string
  durationSec: number
}

export type WeeklyPlanItem = {
  id: string
  activityTypeId: string
  code: string
  name: string
  category?: string | null
  metricType?: string | null
  metric_type?: string | null
  iconKey?: string | null
  requirementType: 'MANDATORY' | 'OPTIONAL_POOL'
  displayOrder: number
  status: 'candidate' | 'pending' | 'completed' | 'removed'
  locked: boolean
}

export type WeeklyPlanDay = {
  businessDate: IsoDate
  editable: boolean
  isRestDay: boolean
  items: WeeklyPlanItem[]
  mandatoryCount: number
  poolCount: number
  expectedDrawCount: number
}

export type WeeklyPlan = {
  weekStart: IsoDate
  weekEnd: IsoDate
  status: 'saved' | 'archived' | null
  version: number
  editable: boolean
  days: WeeklyPlanDay[]
}

export type MathSolution = {
  problemRestate: string | null
  steps: Array<{ expression: string; reason: string; unit: string | null }>
  finalAnswer: string | null
  unit: string | null
  check: string | null
}

export type MathVariantResult = {
  id: string
  question: string
  firstTryCorrect: boolean | null
  verdict: string | null
}

export type MathReportDetail = {
  id: string
  businessDate: IsoDate
  questionText: string
  stuckPoint: string | null
  hintCount: number
  status: string
  unlocked: boolean
  solution: MathSolution | null
  variants: MathVariantResult[]
}

export type EnglishComparison = {
  target: string
  recognized: string
  match: boolean
}

export type EnglishAttemptDetail = {
  id: string
  recognizedText: string | null
  comparison: EnglishComparison[]
  accuracy: number | null
  previousAccuracy: number | null
  recordingMediaId: string | null
  durationSec: number | null
  recordingDeleted: boolean
}

export type EnglishTargetDetail = {
  id: string
  text: string
  attempts: EnglishAttemptDetail[]
}

export type EnglishReportDetail = {
  id: string
  businessDate: IsoDate
  confirmedText: string
  targets: EnglishTargetDetail[]
}

export type DeviceItem = {
  id: string
  deviceName: string
  boundAt: string
  lastSeenAt: string | null
  revokedAt: string | null
}

export type PairingCode = {
  pairingCode: string
  expiresAt: string
}

export type ReminderSettings = {
  enabled: boolean
  firstTime: string
  secondEnabled: boolean
  secondTime: string | null
  timezone: string
  version: number
}

export type PrivacyConfirmation = {
  privacyConfirmedAt: string
}

export type FamilyWipeResult = {
  jobId: string | null
  status: 'queued' | 'done'
}

export type VersionConflictData = {
  currentVersion: number
  serverBusinessDate: IsoDate | null
  current: DadNoteDto | null
}

export const DEFAULT_CHILD_NICKNAME = '孩子'
export const DEFAULT_DAD_AVATAR = '/dad-avatar.png'
export const NOTE_TEXT_LIMIT = 120
export const NOTE_AUDIO_MAX_SEC = 60
export const NOTE_AUDIO_MIN_SEC = 1
