import type {
  CsrfPayload,
  DadNoteDto,
  DadNotePayload,
  FamilySettings,
  LoginPayload,
  ReportDto,
  SessionPayload,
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

export function resolveDadAvatar(family: { dadAvatarUrl: string | null }): string {
  return family.dadAvatarUrl?.trim() || DEFAULT_DAD_AVATAR
}

export function resolveChildNickname(family: { childNickname: string | null }): string {
  return family.childNickname?.trim() || DEFAULT_CHILD_NICKNAME
}
