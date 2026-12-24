import { apiBase, shouldUseMock } from './mockMode'
import { mockFetch } from './mock/server'
import { session } from './session'
import { ApiError, messageForStatus } from './errors'

export type ApiRequestInit = RequestInit & {
  clientRequestId?: string
  skipAuthExpire?: boolean
}

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function newClientRequestId(): string {
  return createRequestId()
}

async function parseError(res: Response): Promise<ApiError> {
  let message = messageForStatus(res.status)
  let retryAfterSec: number | null = null
  const retryHeader = res.headers.get('Retry-After')
  if (retryHeader && /^\d+$/.test(retryHeader)) {
    retryAfterSec = Number(retryHeader)
  }
  try {
    const body = (await res.clone().json()) as { message?: string; retryAfterSec?: number }
    if (typeof body.message === 'string' && body.message.trim()) {
      message = body.message
    }
    if (typeof body.retryAfterSec === 'number') {
      retryAfterSec = body.retryAfterSec
    }
  } catch {
    // keep mapped message
  }
  if (res.status === 429 && retryAfterSec) {
    message = `尝试次数过多，请 ${retryAfterSec} 秒后再试`
  }
  return new ApiError(res.status, message, 'API_ERROR', retryAfterSec)
}

export async function api(path: string, init: ApiRequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  const epoch = session.epoch
  if (!['GET', 'HEAD'].includes(method)) {
    const requestId = init.clientRequestId ?? createRequestId()
    if (!session.csrf) {
      throw new ApiError(403, '缺少写请求参数')
    }
    headers.set('X-CSRF-Token', session.csrf)
    headers.set('X-Client-Request-Id', requestId)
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
  return (await res.json()) as T
}
