export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfterSec: number | null
  readonly data: unknown

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    retryAfterSec: number | null = null,
    data: unknown = undefined,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfterSec = retryAfterSec
    this.data = data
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
  if (status === 413) return '录音文件过大，请重新录制'
  if (status === 415) return '当前录音格式不受支持，可以写几句话'
  if (status === 422) return fallback ?? '提交内容不符合要求'
  if (status === 429) return fallback ?? '尝试次数过多，请稍后再试'
  if (status >= 500) return '服务暂时不可用，请稍后重试'
  return fallback ?? '请求失败，请重试'
}

export function messageForCode(code: string, fallback: string): string {
  switch (code) {
    case 'UNAUTHENTICATED':
      return '口令无效，请重试'
    case 'CSRF_INVALID':
      return '登录校验失败，请重试'
    case 'RATE_LIMITED':
      return fallback
    case 'VERSION_CONFLICT':
      return '内容已更新，请核对后再提交'
    case 'DATE_ROLLED_OVER':
      return '已跨日，请重新编辑'
    case 'IDEMPOTENCY_CONFLICT':
      return '请勿重复提交不同内容'
    case 'NOTE_EMPTY':
      return '请填写文字或录一段语音'
    case 'NOTE_TOO_LONG':
      return '留言最多 120 字'
    case 'AUDIO_INVALID':
      return '录音无效，请重新录制'
    case 'MEDIA_NOT_ACCESSIBLE':
      return '这段录音暂时无法播放'
    case 'MEDIA_EXPIRED':
      return '播放地址已过期，请再试一次'
    case 'PAYLOAD_TOO_LARGE':
      return '录音文件过大，请重新录制'
    case 'UNSUPPORTED_MEDIA_TYPE':
      return '当前录音格式不受支持，可以写几句话'
    default:
      return fallback
  }
}
