import { describe, expect, it } from 'vitest'
import {
  WAV_HEADER_BYTES,
  WAV_SAMPLE_RATE,
  audioBufferToPcm16kMonoWav,
  encodePcm16MonoWav,
  inspectPcmWavHeader,
  mixToMono,
  resampleMono,
} from '../src/audio/wav'

function fakeBuffer(options: {
  sampleRate: number
  channels: Float32Array[]
}): AudioBuffer {
  const length = options.channels[0]?.length ?? 0
  return {
    sampleRate: options.sampleRate,
    numberOfChannels: options.channels.length,
    length,
    duration: options.sampleRate > 0 ? length / options.sampleRate : 0,
    getChannelData: (channel: number) => options.channels[channel] ?? new Float32Array(length),
  } as unknown as AudioBuffer
}

describe('PCM 16kHz 单声道 16-bit WAV 编码', () => {
  it('写出标准 44 字节 RIFF/WAVE 头，采样率 16000、单声道、16-bit', () => {
    const samples = new Float32Array(1600)
    samples[0] = 0.5
    samples[1] = -0.5
    const encoded = encodePcm16MonoWav(samples)
    const header = inspectPcmWavHeader(encoded.bytes)
    const view = new DataView(encoded.bytes)

    expect(encoded.bytes.byteLength).toBe(WAV_HEADER_BYTES + samples.length * 2)
    expect(header.headerBytes).toBe(44)
    expect(header.riff).toBe('RIFF')
    expect(header.wave).toBe('WAVE')
    expect(header.fmt).toBe('fmt ')
    expect(header.data).toBe('data')
    expect(view.getUint32(16, true)).toBe(16)
    expect(header.audioFormat).toBe(1)
    expect(header.channels).toBe(1)
    expect(header.sampleRate).toBe(16000)
    expect(header.bitsPerSample).toBe(16)
    expect(view.getUint32(28, true)).toBe(32000)
    expect(view.getUint16(32, true)).toBe(2)
    expect(header.dataSize).toBe(samples.length * 2)
    expect(view.getUint32(4, true)).toBe(36 + header.dataSize)
    expect(encoded.seconds).toBe(0.1)
    expect(header.seconds).toBe(0.1)
    expect(encoded.sampleCount).toBe(1600)
  })

  it('把立体声 48kHz 混音并重采样为 16kHz 单声道，时长按样本数计算', () => {
    const left = new Float32Array(4800)
    const right = new Float32Array(4800)
    left.fill(0.4)
    right.fill(0.2)
    const encoded = audioBufferToPcm16kMonoWav(
      fakeBuffer({
        sampleRate: 48_000,
        channels: [left, right],
      }),
    )
    const header = inspectPcmWavHeader(encoded.bytes)
    expect(header.sampleRate).toBe(WAV_SAMPLE_RATE)
    expect(header.channels).toBe(1)
    expect(header.bitsPerSample).toBe(16)
    expect(encoded.sampleCount).toBe(1600)
    expect(encoded.seconds).toBe(0.1)
    expect(header.dataSize).toBe(3200)
    expect(encoded.bytes.byteLength).toBe(44 + 3200)
  })

  it('混音取各声道平均，重采样保持目标长度', () => {
    const mixed = mixToMono(
      fakeBuffer({
        sampleRate: 16_000,
        channels: [new Float32Array([1, 0]), new Float32Array([0, 1])],
      }),
    )
    expect(Array.from(mixed)).toEqual([0.5, 0.5])
    expect(resampleMono(new Float32Array(32), 32_000, 16_000)).toHaveLength(16)
  })
})
