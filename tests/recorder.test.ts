import { describe, expect, it, vi } from 'vitest'
import { chooseMime, probeRecordingSupport } from '../src/audio/mime'

describe('录音 MIME 探测与降级', () => {
  it('iOS 优先 mp4，其他平台优先 webm', () => {
    const recorder = {
      isTypeSupported: (type: string) => type.includes('mp4') || type.includes('webm'),
    } as unknown as typeof MediaRecorder
    expect(chooseMime(true, recorder)).toBe('audio/mp4;codecs=mp4a.40.2')
    expect(chooseMime(false, recorder)).toBe('audio/webm;codecs=opus')
  })

  it('缺少 MediaRecorder 时判定不可用', () => {
    vi.stubGlobal('MediaRecorder', undefined)
    vi.stubGlobal('isSecureContext', true)
    const result = probeRecordingSupport()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.reason).toContain('可以写几句话')
    }
  })
})
