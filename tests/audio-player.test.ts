import { describe, expect, it } from 'vitest'
import { audioPlayer } from '../src/audio/AudioPlayer'

describe('音频单实例互斥播放', () => {
  it('播放新资源时切到新的 resourceId', async () => {
    const seen: Array<string | null> = []
    const unsubscribe = audioPlayer.subscribe((snap) => {
      seen.push(snap.resourceId)
    })
    audioPlayer.playFromClick('voice-a', 'blob:a', 5)
    await Promise.resolve()
    audioPlayer.playFromClick('voice-b', 'blob:b', 3)
    await Promise.resolve()
    expect(audioPlayer.snapshot().resourceId).toBe('voice-b')
    expect(seen).toContain('voice-a')
    expect(seen).toContain('voice-b')
    unsubscribe()
  })

  it('录音锁定期间拒绝播放', () => {
    audioPlayer.setMicLock(true)
    audioPlayer.playFromClick('voice-a', 'blob:a', 5)
    expect(audioPlayer.snapshot().resourceId).toBeNull()
    audioPlayer.setMicLock(false)
  })
})
