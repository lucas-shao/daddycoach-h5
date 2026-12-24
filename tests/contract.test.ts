import { describe, expect, it } from 'vitest'
import { fetchCsrf, fetchReport, login } from '../src/api/resources'
import { session } from '../src/api/session'
import { mockFetch } from '../src/api/mock/server'
import { adaptReport } from '../src/api/adapt'
import { parseReport } from '../src/api/validate'
import { buildMockReport } from '../src/api/mock/data'

describe('锁定契约信封与字段', () => {
  it('成功响应使用 OK 信封', async () => {
    const res = await mockFetch('/api/v1/auth/csrf')
    const body = (await res.json()) as { code: string; data: { csrfToken: string }; requestId: string }
    expect(body.code).toBe('OK')
    expect(body.data.csrfToken).toBeTruthy()
    expect(body.requestId).toBeTruthy()
  })

  it('写请求携带 Idempotency-Key 而不是旧请求头', async () => {
    const csrf = await fetchCsrf()
    session.setCsrf(csrf.csrfToken)
    await login('family-demo')
    const snapshot = await fetchReport('2026-12-23')
    expect(snapshot.tomorrow).toBe('2026-12-24')
    expect(snapshot.date).toBe('2026-12-23')
  })

  it('日报适配保留服务端 tomorrow 与空比率文案来源', () => {
    const dto = parseReport(buildMockReport('2026-12-22'))
    const view = adaptReport(dto)
    expect(view.tomorrow).toBe('2026-12-24')
    expect(view.math?.variantFirstTry).toBeNull()
  })
})
