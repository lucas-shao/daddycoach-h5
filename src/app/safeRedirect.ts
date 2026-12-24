import { isIsoDate } from '../api/dates'

const ALLOWED = [
  /^\/report$/,
  /^\/report\/\d{4}-\d{2}-\d{2}$/,
  /^\/report\/\d{4}-\d{2}-\d{2}\/week$/,
  /^\/report\/\d{4}-\d{2}-\d{2}\/math\/[^/]+$/,
  /^\/report\/\d{4}-\d{2}-\d{2}\/english\/[^/]+$/,
  /^\/settings$/,
]

export function sanitizeReturnPath(raw: string | null | undefined): string {
  if (!raw) return '/report'
  if (raw.includes('://') || raw.startsWith('//') || raw.includes('?') || raw.includes('#')) {
    return '/report'
  }
  if (raw === '/login') return '/report'
  if (!ALLOWED.some((pattern) => pattern.test(raw))) return '/report'
  const date = raw.startsWith('/report/') ? raw.slice('/report/'.length).split('/')[0] : null
  if (date && !isIsoDate(date)) return '/report'
  return raw
}
