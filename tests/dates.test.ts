import { describe, expect, it } from 'vitest'
import { formatSyncLabel } from '../src/api/dates'

describe('同步时间按上海时区展示', () => {
  it('把带偏移的同步时间格式化为 21:29 同步', () => {
    expect(formatSyncLabel('2026-12-23T21:29:00+08:00')).toBe('21:29 同步')
  })
})
