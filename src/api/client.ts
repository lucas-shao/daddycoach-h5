import { apiBase, shouldUseMock } from './mockMode'
import { mockFetch } from './mock/server'
import { session } from './session'
import { ApiError, messageForCode, messageForStatus } from './errors'
import type { ApiEnvelope } from './types'

export type ApiRequestInit = RequestInit & {
  idempotencyKey?: string
  skipAuthExpire?: boolean
  skipEnvelope?: boolean
}

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function newIdempotencyKey(): string {
  return createRequestId()
}

export function newClientRequestId(): string {
  return newIdempotencyKey()
}

async function parseError(res: Response): Promise<ApiError> {
  let message = messageForStatus(res.status)
  let code = 'API_ERROR'
  let data: unknown
  let retryAfterSec: number | null = null
  const retryHeader = res.headers.get('Retry-After')
  if (retryHeader && /^\d+$/.test(retryHeader)) {
    retryAfterSec = Number(retryHeader)
  }
  try {
    const body = (await res.clone().json()) as Partial<ApiEnvelope<unknown>> & { retryAfterSec?: number }
    if (typeof body.code === 'string' && body.code.trim()) code = body.code
    if (typeof body.message === 'string' && body.message.trim()) message = body.message
    data = body.data
    if (typeof body.retryAfterSec === 'number') retryAfterSec = body.retryAfterSec
  } catch {
    // keep mapped message
  }
  message = messageForCode(code, message)
  if (res.status === 429 && retryAfterSec) {
    message = `尝试次数过多，请 ${retryAfterSec} 秒后再试`
  }
  if (res.status === 401 && code === 'UNAUTHENTICATED' && res.url.includes('/auth/login')) {
    message = '口令无效，请重试'
  }
  return new ApiError(res.status, message, code, retryAfterSec, data)
}

export async function api(path: string, init: ApiRequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  const epoch = session.epoch
  if (!['GET', 'HEAD'].includes(method)) {
    const idempotencyKey = init.idempotencyKey ?? createRequestId()
    if (!session.csrf) {
      throw new ApiError(403, '缺少写请求参数', 'CSRF_INVALID')
    }
    headers.set('X-CSRF-Token', session.csrf)
    headers.set('Idempotency-Key', idempotencyKey)
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const url = `${apiBase()}${path}`
  const fetcher = shouldUseMock() ? mockFetch : fetch
  const res = await fetcher(url, {
    ...init,
    method,
    headers,
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
  })

  if (res.status === 401 && path !== '/auth/login' && !init.skipAuthExpire) {
    session.expire()
    throw await parseError(res)
  }
  if (epoch !== session.epoch) {
    throw new DOMException('会话已切换', 'AbortError')
  }
  if (!res.ok) {
    throw await parseError(res)
  }
  return res
}

export async function apiJson<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  const res = await api(path, init)
  if (res.status === 204) {
    return undefined as T
  }
  const body = (await res.json()) as ApiEnvelope<T> | T
  if (init.skipEnvelope) return body as T
  if (!body || typeof body !== 'object' || !('code' in body)) {
    throw new ApiError(500, '响应信封无效')
  }
  const envelope = body as ApiEnvelope<T>
  if (envelope.code !== 'OK') {
    throw new ApiError(res.status, messageForCode(envelope.code, envelope.message), envelope.code, null, envelope.data)
  }
  // 真实后端 NON_NULL 会省略 data:null，例如 logout / delete。
  return ('data' in envelope ? envelope.data : null) as T
}
