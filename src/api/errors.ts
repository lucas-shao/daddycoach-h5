export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfterSec: number | null

  constructor(status: number, message: string, code = 'API_ERROR', retryAfterSec: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfterSec = retryAfterSec
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export function messageForStatus(status: number, fallback?: string): string {
  if (status === 401) return '登录已过期，请重新输入家庭口令'
  if (status === 403) return '没有权限查看这些内容'
  if (status === 404) return '没有找到对应内容'
  if (status === 409) return '内容已更新，请核对后再提交'
  if (status === 422) return fallback ?? '提交内容不符合要求'
  if (status === 429) return fallback ?? '尝试次数过多，请稍后再试'
  if (status >= 500) return '服务暂时不可用，请稍后重试'
  return fallback ?? '请求失败，请重试'
}
