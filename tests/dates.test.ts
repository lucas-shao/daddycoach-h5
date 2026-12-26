import { describe, expect, it } from 'vitest'
import { formatNoteSavedAt, formatSyncLabel, isIsoDate, mondayOfWeek } from '../src/api/dates'

describe('同步时间按上海时区展示', () => {
  it('把带偏移的同步时间格式化为 21:29 同步', () => {
    expect(formatSyncLabel('2026-12-23T21:29:00+08:00')).toBe('21:29 同步')
  })

  it('留言保存时间按上海时区显示为 M月D日 HH:mm', () => {
    expect(formatNoteSavedAt('2026-12-26T22:40:00+08:00')).toBe('12月26日 22:40')
    expect(formatNoteSavedAt(null)).toBeNull()
  })
})

describe('日历日期校验', () => {
  it('拒绝非法或不存在的日期', () => {
    expect(isIsoDate('2026-12-23')).toBe(true)
    expect(isIsoDate('2026-13-40')).toBe(false)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(mondayOfWeek('2026-12-23')).toBe('2026-12-21')
  })
})
