import { isIsoDate } from '../api/dates'
import { isLearningEnabled } from './featureFlags'

const BASE_ALLOWED = [/^\/report$/, /^\/report\/\d{4}-\d{2}-\d{2}$/, /^\/report\/\d{4}-\d{2}-\d{2}\/week$/, /^\/settings$/]

const LEARNING_ALLOWED = [/^\/report\/\d{4}-\d{2}-\d{2}\/math\/[^/]+$/, /^\/report\/\d{4}-\d{2}-\d{2}\/english\/[^/]+$/]

function allowedPatterns(): RegExp[] {
  return isLearningEnabled() ? [...BASE_ALLOWED, ...LEARNING_ALLOWED] : BASE_ALLOWED
}

export function reportPathFromUnknown(raw: string): string {
  const match = raw.match(/^\/report\/([^/]+)/)
  const date = match?.[1] ?? null
  if (date && isIsoDate(date)) return `/report/${date}`
  return '/report'
}

export function sanitizeReturnPath(raw: string | null | undefined): string {
  if (!raw) return '/report'
  if (raw.includes('://') || raw.startsWith('//') || raw.includes('?') || raw.includes('#')) {
    return '/report'
  }
  if (raw === '/login') return '/report'
  if (allowedPatterns().some((pattern) => pattern.test(raw))) {
    const date = raw.startsWith('/report/') ? raw.slice('/report/'.length).split('/')[0] : null
    if (date && !isIsoDate(date)) return '/report'
    return raw
  }
  if (raw.startsWith('/report/')) return reportPathFromUnknown(raw)
  return '/report'
}
