import type {
  Capabilities,
  DadNote,
  DailyReport,
  FamilyConfig,
  SessionSnapshot,
} from './types'
import { isIsoDate } from './dates'
import { ApiError } from './errors'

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

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function asNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new ApiError(500, `${label} 缺失`)
  }
  return value
}

export function parseFamily(value: unknown): FamilyConfig {
  const record = asRecord(value, '家庭配置')
  return {
    dadAvatarUrl: asOptionalString(record.dadAvatarUrl),
    childNickname: asOptionalString(record.childNickname),
  }
}

export function parseCapabilities(value: unknown): Capabilities {
  if (!value || typeof value !== 'object') {
    return { whisper: false }
  }
  const record = value as Record<string, unknown>
  return { whisper: record.whisper === true }
}

export function parseSession(value: unknown): SessionSnapshot {
  const record = asRecord(value, '会话')
  const businessDate = asString(record.businessDate, '业务日期')
  if (!isIsoDate(businessDate)) {
    throw new ApiError(500, '业务日期无效')
  }
  return {
    authenticated: record.authenticated === true,
    csrfToken: asString(record.csrfToken, 'CSRF'),
    businessDate,
    syncedAt: asString(record.syncedAt, '同步时间'),
    family: parseFamily(record.family ?? {}),
    capabilities: parseCapabilities(record.capabilities),
  }
}

export function parseReport(value: unknown): DailyReport {
  const record = asRecord(value, '日报')
  const date = asString(record.date, '日报日期')
  if (!isIsoDate(date)) {
    throw new ApiError(500, '日报日期无效')
  }
  return record as unknown as DailyReport
}

export function parseDadNote(value: unknown): DadNote {
  const record = asRecord(value, '留言')
  const targetDate = asString(record.targetDate, '目标日期')
  if (!isIsoDate(targetDate)) {
    throw new ApiError(500, '留言日期无效')
  }
  const transcript = asOptionalString(record.transcript)
  return {
    targetDate,
    version: asNumber(record.version, '留言版本'),
    contentType:
      record.contentType === 'TEXT' || record.contentType === 'VOICE' || record.contentType === 'TEXT_VOICE'
        ? record.contentType
        : null,
    content: asOptionalString(record.content),
    audioKey: asOptionalString(record.audioKey),
    durationSec: typeof record.durationSec === 'number' ? record.durationSec : null,
    transcript,
    published: record.published === true,
  }
}

export function resolveDadAvatar(family: FamilyConfig): string {
  return family.dadAvatarUrl?.trim() || '/dad.svg'
}

export function resolveChildNickname(family: FamilyConfig): string {
  return family.childNickname?.trim() || '孩子'
}
