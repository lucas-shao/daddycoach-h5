export type RecordCapability =
  | { ok: true }
  | { ok: false; reason: string }

export function isIosLike(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /iP(hone|ad|od)|Macintosh/.test(userAgent) && /Mobile|iPad|iPhone/.test(userAgent)
    ? true
    : /iPhone|iPad|iPod/.test(userAgent)
}

export function probeRecordingSupport(): RecordCapability {
  if (typeof window === 'undefined') {
    return { ok: false, reason: '当前浏览器不支持录音，可以写几句话' }
  }
  if (!window.isSecureContext) {
    return { ok: false, reason: '请用 HTTPS 打开，可以先写几句话' }
  }
  if (typeof navigator.mediaDevices?.getUserMedia !== 'function') {
    return { ok: false, reason: '当前浏览器无法使用麦克风，可以写几句话' }
  }
  if (typeof window.MediaRecorder !== 'function') {
    return { ok: false, reason: '当前浏览器不支持录音，可以写几句话' }
  }
  return { ok: true }
}

export function chooseMime(ios: boolean, recorder: typeof MediaRecorder | undefined = globalThis.MediaRecorder): string | undefined {
  const mp4 = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4']
  const webm = ['audio/webm;codecs=opus', 'audio/webm']
  if (!recorder || typeof recorder.isTypeSupported !== 'function') return undefined
  return (ios ? mp4.concat(webm) : webm.concat(mp4)).find((type) => recorder.isTypeSupported(type))
}

export function micErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return '没有麦克风权限，可以写几句话'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '没有找到麦克风，可以写几句话'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '麦克风可能被占用，可以写几句话'
  }
  return '录音暂不可用，可以写几句话'
}
