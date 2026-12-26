const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function isIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return false
  const utc = Date.UTC(year, month - 1, day)
  const check = new Date(utc)
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  )
}

export function addCalendarDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  const utc = Date.UTC(year ?? 0, (month ?? 1) - 1, (day ?? 1) + days)
  const next = new Date(utc)
  const y = next.getUTCFullYear()
  const m = String(next.getUTCMonth() + 1).padStart(2, '0')
  const d = String(next.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDateLabel(date: string): string {
  const [, month, day] = date.split('-')
  return `${Number(month)} 月 ${Number(day)} 日`
}

export function weekdayLabel(date: string): string {
  const labels = ['日', '一', '二', '三', '四', '五', '六']
  const [year, month, day] = date.split('-').map(Number)
  const utc = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1))
  return labels[utc.getUTCDay()] ?? ''
}

export function mondayOfWeek(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const utc = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1))
  const weekday = utc.getUTCDay()
  const offset = weekday === 0 ? -6 : 1 - weekday
  return addCalendarDays(date, offset)
}

export function formatClock(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const hours = parts.find((part) => part.type === 'hour')?.value ?? ''
  const minutes = parts.find((part) => part.type === 'minute')?.value ?? ''
  return hours && minutes ? `${hours}:${minutes}` : ''
}

export function formatSyncLabel(iso: string): string {
  const clock = formatClock(iso)
  return clock ? `${clock} 同步` : '同步时间未知'
}

export function targetDateFromBusiness(businessDate: string): string {
  return addCalendarDays(businessDate, 1)
}

export function weekdayFullLabel(date: string): string {
  const labels = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  const [year, month, day] = date.split('-').map(Number)
  const utc = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1))
  return labels[utc.getUTCDay()] ?? ''
}

export function weekdayShortLabel(date: string): string {
  const day = weekdayLabel(date)
  return day ? `周${day}` : ''
}

export function formatNoteSavedAt(iso: string | null | undefined): string | null {
  if (!iso?.trim()) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const month = parts.find((part) => part.type === 'month')?.value ?? ''
  const day = parts.find((part) => part.type === 'day')?.value ?? ''
  const hours = parts.find((part) => part.type === 'hour')?.value ?? ''
  const minutes = parts.find((part) => part.type === 'minute')?.value ?? ''
  if (!month || !day || !hours || !minutes) return null
  return `${Number(month)}月${Number(day)}日 ${hours}:${minutes}`
}

export function pickNoteSavedAt(note: {
  savedAt?: string | null
  publishedAt?: string | null
  updatedAt?: string | null
  createdAt?: string | null
} | null): string | null {
  if (!note) return null
  for (const value of [note.savedAt, note.publishedAt, note.updatedAt, note.createdAt]) {
    if (typeof value === 'string' && value.trim()) return value
  }
  return null
}
