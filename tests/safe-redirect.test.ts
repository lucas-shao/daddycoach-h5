import { describe, expect, it, vi } from 'vitest'
import { sanitizeReturnPath } from '../src/app/safeRedirect'

describe('safeRedirect 关闭态回跳', () => {
  it('旧学科详情只提取合法日期', () => {
    expect(sanitizeReturnPath('/report/2026-12-23/math/session-1')).toBe('/report/2026-12-23')
    expect(sanitizeReturnPath('/report/2026-12-22/english/eng-1')).toBe('/report/2026-12-22')
  })

  it('无效日期回默认日报', () => {
    expect(sanitizeReturnPath('/report/2026-13-40/math/session-1')).toBe('/report')
    expect(sanitizeReturnPath('/report/not-a-date/english/eng-1')).toBe('/report')
  })

  it('开启学科开关后旧详情仍在白名单', () => {
    vi.stubEnv('VITE_FEATURE_LEARNING', 'true')
    expect(sanitizeReturnPath('/report/2026-12-23/math/session-1')).toBe('/report/2026-12-23/math/session-1')
  })
})
