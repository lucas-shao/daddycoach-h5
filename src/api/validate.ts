import type {
  CsrfPayload,
  DadNoteDto,
  DadNotePayload,
  DeviceItem,
  EnglishReportDetail,
  FamilySettings,
  JobDto,
  LoginPayload,
  MathReportDetail,
  PairingCode,
  PrivacyConfirmation,
  ReminderSettings,
  ReportDto,
  SessionPayload,
  VersionConflictData,
  WeeklyPlan,
} from './types'
import { isIsoDate } from './dates'
import { ApiError } from './errors'
import { DEFAULT_CHILD_NICKNAME, DEFAULT_DAD_AVATAR } from './types'

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object') {
    throw new ApiError(500, `${label} 响应格式无效`)
  }
  return value as Record<string, unknown>
}

function asString(value: unknown, label: string): string {
  if (typeof value !== 'string') {
    throw new ApiError(500, `${label} 缺失`)
  }
  return value
}

export function parseCsrf(value: unknown): CsrfPayload {
  const record = asRecord(value, 'CSRF')
  return { csrfToken: asString(record.csrfToken, 'CSRF') }
}

export function parseLogin(value: unknown): LoginPayload {
  const record = asRecord(value, '登录')
  const serverBusinessDate = asString(record.serverBusinessDate, '业务日期')
  if (!isIsoDate(serverBusinessDate)) throw new ApiError(500, '业务日期无效')
  return {
    csrfToken: asString(record.csrfToken, 'CSRF'),
    serverBusinessDate,
    expiresAt: asString(record.expiresAt, '过期时间'),
  }
}

export function parseSession(value: unknown): SessionPayload {
  const record = asRecord(value, '会话')
  const serverBusinessDate = asString(record.serverBusinessDate, '业务日期')
  const tomorrow = asString(record.tomorrow, '明天')
  if (!isIsoDate(serverBusinessDate) || !isIsoDate(tomorrow)) {
    throw new ApiError(500, '业务日期无效')
  }
  return {
    csrfToken: asString(record.csrfToken, 'CSRF'),
    serverBusinessDate,
    tomorrow,
  }
}

export function parseFamilySettings(value: unknown): FamilySettings {
  const record = asRecord(value, '家庭配置')
  const features = asRecord(record.features ?? {}, '能力标记')
  const avatar = record.dadAvatar
  return {
    settingsVersion: typeof record.settingsVersion === 'number' ? record.settingsVersion : 0,
    privacyConfirmedAt: typeof record.privacyConfirmedAt === 'string' ? record.privacyConfirmedAt : null,
    dadAvatar:
      avatar && typeof avatar === 'object' && typeof (avatar as { mediaId?: unknown }).mediaId === 'string'
        ? {
            id: String((avatar as { id?: unknown }).id ?? ''),
            mediaId: String((avatar as { mediaId: string }).mediaId),
          }
        : null,
    dadPhotos: Array.isArray(record.dadPhotos) ? (record.dadPhotos as FamilySettings['dadPhotos']) : [],
    features: {
      whisperDeployed: features.whisperDeployed === true,
      dadNoteTranscriptionAvailable: features.dadNoteTranscriptionAvailable === true,
    },
  }
}

export function parseReport(value: unknown): ReportDto {
  const record = asRecord(value, '日报')
  const businessDate = asString(record.businessDate, '日报日期')
  if (!isIsoDate(businessDate)) throw new ApiError(500, '日报日期无效')
  return record as unknown as ReportDto
}

export function parseDadNotePayload(value: unknown): DadNotePayload {
  const record = asRecord(value, '留言')
  const serverBusinessDate = asString(record.serverBusinessDate, '业务日期')
  if (!isIsoDate(serverBusinessDate)) throw new ApiError(500, '业务日期无效')
  const note = record.note && typeof record.note === 'object' ? (record.note as DadNoteDto) : null
  return {
    note,
    serverBusinessDate,
  }
}

export function parseWeeklyPlan(value: unknown): WeeklyPlan {
  const record = asRecord(value, '周计划')
  const weekStart = asString(record.weekStart, '周起始日')
  if (!isIsoDate(weekStart)) throw new ApiError(500, '周起始日无效')
  return record as unknown as WeeklyPlan
}

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

function parseMathSolution(value: unknown): MathReportDetail['solution'] {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const steps = Array.isArray(record.steps)
    ? record.steps
        .filter((step): step is Record<string, unknown> => Boolean(step) && typeof step === 'object')
        .map((step) => ({
          expression: typeof step.expression === 'string' ? step.expression : '',
          reason: typeof step.reason === 'string' ? step.reason : '',
          unit: typeof step.unit === 'string' ? step.unit : null,
        }))
    : []
  return {
    problemRestate: asOptionalString(record.problemRestate),
    steps,
    finalAnswer: asOptionalString(record.finalAnswer),
    unit: asOptionalString(record.unit),
    check: asOptionalString(record.check),
  }
}

export function parseMathDetail(value: unknown): MathReportDetail {
  const record = asRecord(value, '数学详情')
  const id = typeof record.id === 'string' ? record.id : typeof record.sessionId === 'string' ? record.sessionId : ''
  if (!id) throw new ApiError(500, '数学会话 缺失')
  const stuck =
    asOptionalString(record.stuckPoint) ??
    asOptionalString(record.difficultyPoint) ??
    asOptionalString(record.stuckPoints)
  return {
    id,
    businessDate: typeof record.businessDate === 'string' ? record.businessDate : '',
    questionText: typeof record.questionText === 'string' ? record.questionText : '',
    stuckPoint: stuck,
    hintCount: typeof record.hintCount === 'number' ? record.hintCount : typeof record.hintLevel === 'number' ? record.hintLevel : 0,
    status: typeof record.status === 'string' ? record.status : 'COMPLETED',
    unlocked: record.unlocked === true || Boolean(record.solution),
    solution: parseMathSolution(record.solution),
    variants: Array.isArray(record.variants) ? (record.variants as MathReportDetail['variants']) : [],
  }
}

function parseComparison(value: unknown): EnglishReportDetail['targets'][number]['attempts'][number]['comparison'] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      target: typeof item.target === 'string' ? item.target : '',
      recognized: typeof item.recognized === 'string' ? item.recognized : '',
      match: item.match === true,
    }))
}

function parseEnglishAttempt(value: unknown): EnglishReportDetail['targets'][number]['attempts'][number] | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (typeof record.id !== 'string') return null
  const durationMs = typeof record.durationMs === 'number' ? record.durationMs : null
  const recordingMediaId =
    typeof record.recordingMediaId === 'string'
      ? record.recordingMediaId
      : typeof record.recordingId === 'string'
        ? record.recordingId
        : null
  return {
    id: record.id,
    recognizedText: typeof record.recognizedText === 'string' ? record.recognizedText : null,
    comparison: parseComparison(record.comparison ?? record.alignment),
    accuracy: typeof record.accuracy === 'number' ? record.accuracy : null,
    previousAccuracy: typeof record.previousAccuracy === 'number' ? record.previousAccuracy : null,
    recordingMediaId,
    durationSec:
      typeof record.durationSec === 'number' ? record.durationSec : durationMs == null ? null : durationMs / 1000,
    recordingDeleted: record.recordingDeleted === true || !recordingMediaId,
  }
}

export function parseEnglishDetail(value: unknown): EnglishReportDetail {
  const record = asRecord(value, '英文详情')
  const id = typeof record.id === 'string' ? record.id : typeof record.sessionId === 'string' ? record.sessionId : ''
  if (!id) throw new ApiError(500, '英文会话 缺失')
  const rawTargets = Array.isArray(record.targets) ? record.targets : []
  const rawAttempts = Array.isArray(record.attempts) ? record.attempts : []
  const targets = rawTargets
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((target) => {
      const nested = Array.isArray(target.attempts) ? target.attempts : []
      const attemptsSource =
        nested.length > 0
          ? nested
          : rawAttempts.filter(
              (attempt) =>
                attempt &&
                typeof attempt === 'object' &&
                (attempt as { targetId?: unknown }).targetId === target.id,
            )
      return {
        id: typeof target.id === 'string' ? target.id : '',
        text: typeof target.text === 'string' ? target.text : '',
        attempts: attemptsSource.map(parseEnglishAttempt).filter((item): item is NonNullable<typeof item> => Boolean(item)),
      }
    })
  return {
    id,
    businessDate: typeof record.businessDate === 'string' ? record.businessDate : '',
    confirmedText: typeof record.confirmedText === 'string' ? record.confirmedText : '',
    targets,
  }
}

export function parseDevices(value: unknown): DeviceItem[] {
  const record = asRecord(value, '设备列表')
  return Array.isArray(record.items) ? (record.items as DeviceItem[]) : []
}

export function parsePairingCode(value: unknown): PairingCode {
  const record = asRecord(value, '配对码')
  return {
    pairingCode: asString(record.pairingCode, '配对码'),
    expiresAt: asString(record.expiresAt, '过期时间'),
  }
}

export function parseReminders(value: unknown): ReminderSettings {
  const record = asRecord(value, '提醒设置')
  return {
    enabled: record.enabled === true,
    firstTime: typeof record.firstTime === 'string' ? record.firstTime : '18:30',
    secondEnabled: record.secondEnabled === true,
    secondTime: typeof record.secondTime === 'string' ? record.secondTime : null,
    timezone: typeof record.timezone === 'string' ? record.timezone : 'Asia/Shanghai',
    version: typeof record.version === 'number' ? record.version : 1,
  }
}

export function parsePrivacyConfirmation(value: unknown): PrivacyConfirmation {
  const record = asRecord(value, '隐私确认')
  return { privacyConfirmedAt: asString(record.privacyConfirmedAt, '确认时间') }
}

export function parseJob(value: unknown): JobDto {
  const record = asRecord(value, '任务')
  const status = asString(record.status, '任务状态')
  if (!['queued', 'running', 'succeeded', 'failed', 'timeout'].includes(status)) {
    throw new ApiError(500, '任务状态无效')
  }
  return record as unknown as JobDto
}

export function parseVersionConflict(value: unknown): VersionConflictData {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const current =
    record.current && typeof record.current === 'object' && typeof (record.current as { id?: unknown }).id === 'string'
      ? (record.current as DadNoteDto)
      : null
  return {
    currentVersion: typeof record.currentVersion === 'number' ? record.currentVersion : 0,
    serverBusinessDate: typeof record.serverBusinessDate === 'string' ? record.serverBusinessDate : null,
    current,
  }
}

export function resolveDadAvatar(family: { dadAvatarUrl: string | null }): string {
  return family.dadAvatarUrl?.trim() || DEFAULT_DAD_AVATAR
}

export function resolveChildNickname(family: { childNickname: string | null }): string {
  return family.childNickname?.trim() || DEFAULT_CHILD_NICKNAME
}
