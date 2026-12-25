import { afterEach, describe, expect, it, vi } from 'vitest'
import { needsWavTranscode, noteAudioFileName, prepareNoteAudio } from '../src/audio/transcode'
import { inspectPcmWavHeader } from '../src/audio/wav'

function stereo48kBuffer(seconds = 1): AudioBuffer {
  const length = Math.round(48_000 * seconds)
  const left = new Float32Array(length)
  const right = new Float32Array(length)
  left.fill(0.25)
  right.fill(0.25)
  return {
    sampleRate: 48_000,
    numberOfChannels: 2,
    length,
    duration: seconds,
    getChannelData: (channel: number) => (channel === 0 ? left : right),
  } as unknown as AudioBuffer
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('非 MP4 录音转 WAV', () => {
  it('识别需要转码的 MIME，并为上传选择正确文件名', () => {
    expect(needsWavTranscode('audio/webm;codecs=opus')).toBe(true)
    expect(needsWavTranscode('audio/ogg')).toBe(true)
    expect(needsWavTranscode('audio/mp4')).toBe(false)
    expect(needsWavTranscode('audio/wav')).toBe(false)
    expect(noteAudioFileName(new Blob(['x'], { type: 'audio/wav' }))).toBe('note.wav')
    expect(noteAudioFileName(new Blob(['x'], { type: 'audio/mp4' }))).toBe('note.m4a')
  })

  it('webm 经 decodeAudioData 转成 16kHz 单声道 WAV，时长取自样本数', async () => {
    const decoded = stereo48kBuffer(1.5)
    vi.stubGlobal(
      'AudioContext',
      class {
        decodeAudioData = async () => decoded
        close = async () => undefined
      },
    )
    const source = new Blob(['webm-bytes'], { type: 'audio/webm' })
    const prepared = await prepareNoteAudio(source, 9)
    expect(prepared.mimeType).toBe('audio/wav')
    expect(prepared.blob.type).toBe('audio/wav')
    expect(prepared.seconds).toBe(1.5)
    const bytes = await prepared.blob.arrayBuffer()
    const header = inspectPcmWavHeader(bytes)
    expect(header.riff).toBe('RIFF')
    expect(header.wave).toBe('WAVE')
    expect(header.sampleRate).toBe(16000)
    expect(header.channels).toBe(1)
    expect(header.bitsPerSample).toBe(16)
    expect(header.dataSize).toBe(16000 * 1.5 * 2)
    expect(bytes.byteLength).toBe(44 + header.dataSize)
  })

  it('mp4 保持原格式，并用解码时长而不是录音计时', async () => {
    const decoded = stereo48kBuffer(2.25)
    vi.stubGlobal(
      'AudioContext',
      class {
        decodeAudioData = async () => decoded
        close = async () => undefined
      },
    )
    const source = new Blob(['mp4-bytes'], { type: 'audio/mp4' })
    const prepared = await prepareNoteAudio(source, 1)
    expect(prepared.blob).toBe(source)
    expect(prepared.mimeType).toBe('audio/mp4')
    expect(prepared.seconds).toBe(2.25)
  })

  it('浏览器无法解码时给出可重试的中文提示', async () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)
    await expect(prepareNoteAudio(new Blob(['webm'], { type: 'audio/webm' }), 2)).rejects.toThrow(
      '当前浏览器无法处理录音格式，请重试或改用文字留言',
    )
  })

  it('decodeAudioData 失败时提示重新录制', async () => {
    vi.stubGlobal(
      'AudioContext',
      class {
        decodeAudioData = async () => {
          throw new Error('decode failed')
        }
        close = async () => undefined
      },
    )
    await expect(prepareNoteAudio(new Blob(['webm'], { type: 'audio/webm' }), 2)).rejects.toThrow('录音转码失败，请重新录制')
  })
})
