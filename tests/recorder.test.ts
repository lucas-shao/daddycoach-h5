import { describe, expect, it, vi } from 'vitest'
import { chooseMime, probeRecordingSupport } from '../src/audio/mime'

describe('录音 MIME 探测与降级', () => {
  it('优先选择 mp4，其次 wav，最后才回退 webm/ogg', () => {
    const all = {
      isTypeSupported: (type: string) =>
        type.includes('mp4') || type.includes('wav') || type.includes('webm') || type.includes('ogg'),
    } as unknown as typeof MediaRecorder
    expect(chooseMime(all)).toBe('audio/mp4;codecs=mp4a.40.2')

    const noMp4 = {
      isTypeSupported: (type: string) => type.includes('wav') || type.includes('webm'),
    } as unknown as typeof MediaRecorder
    expect(chooseMime(noMp4)).toBe('audio/wav')

    const webmOnly = {
      isTypeSupported: (type: string) => type.includes('webm') || type.includes('ogg'),
    } as unknown as typeof MediaRecorder
    expect(chooseMime(webmOnly)).toBe('audio/webm;codecs=opus')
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
