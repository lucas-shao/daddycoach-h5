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
  return {
    note: record.note ? (record.note as DadNoteDto) : null,
    serverBusinessDate,
  }
}

export function parseWeeklyPlan(value: unknown): WeeklyPlan {
  const record = asRecord(value, '周计划')
  const weekStart = asString(record.weekStart, '周起始日')
  if (!isIsoDate(weekStart)) throw new ApiError(500, '周起始日无效')
  return record as unknown as WeeklyPlan
}

export function parseMathDetail(value: unknown): MathReportDetail {
  const record = asRecord(value, '数学详情')
  return {
    id: asString(record.id, '数学会话'),
    businessDate: typeof record.businessDate === 'string' ? record.businessDate : '',
    questionText: typeof record.questionText === 'string' ? record.questionText : '',
    stuckPoint: typeof record.stuckPoint === 'string' ? record.stuckPoint : typeof record.difficultyPoint === 'string' ? record.difficultyPoint : null,
    hintCount: typeof record.hintCount === 'number' ? record.hintCount : typeof record.hintLevel === 'number' ? record.hintLevel : 0,
    status: typeof record.status === 'string' ? record.status : 'COMPLETED',
    unlocked: record.unlocked === true || Boolean(record.solution),
    solution: record.solution && typeof record.solution === 'object' ? (record.solution as MathReportDetail['solution']) : null,
    variants: Array.isArray(record.variants) ? (record.variants as MathReportDetail['variants']) : [],
  }
}

export function parseEnglishDetail(value: unknown): EnglishReportDetail {
  const record = asRecord(value, '英文详情')
  return {
    id: asString(record.id, '英文会话'),
    businessDate: typeof record.businessDate === 'string' ? record.businessDate : '',
    confirmedText: typeof record.confirmedText === 'string' ? record.confirmedText : '',
    targets: Array.isArray(record.targets) ? (record.targets as EnglishReportDetail['targets']) : [],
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
  return {
    currentVersion: typeof record.currentVersion === 'number' ? record.currentVersion : 0,
    serverBusinessDate: typeof record.serverBusinessDate === 'string' ? record.serverBusinessDate : null,
    current: record.current && typeof record.current === 'object' ? (record.current as DadNoteDto) : null,
  }
}

export function resolveDadAvatar(family: { dadAvatarUrl: string | null }): string {
  return family.dadAvatarUrl?.trim() || DEFAULT_DAD_AVATAR
}

export function resolveChildNickname(family: { childNickname: string | null }): string {
  return family.childNickname?.trim() || DEFAULT_CHILD_NICKNAME
}
