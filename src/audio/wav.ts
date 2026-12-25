export const WAV_SAMPLE_RATE = 16_000
export const WAV_CHANNELS = 1
export const WAV_BITS_PER_SAMPLE = 16
export const WAV_HEADER_BYTES = 44

export type EncodedWav = {
  bytes: ArrayBuffer
  seconds: number
  sampleCount: number
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i))
  }
}

export function floatToPcm16(sample: number): number {
  const clipped = Math.max(-1, Math.min(1, sample))
  return clipped < 0 ? Math.round(clipped * 0x8000) : Math.round(clipped * 0x7fff)
}

export function encodePcm16MonoWav(samples: Float32Array, sampleRate = WAV_SAMPLE_RATE): EncodedWav {
  const sampleCount = samples.length
  const dataSize = sampleCount * 2
  const bytes = new ArrayBuffer(WAV_HEADER_BYTES + dataSize)
  const view = new DataView(bytes)
  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, WAV_CHANNELS, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * WAV_CHANNELS * (WAV_BITS_PER_SAMPLE / 8), true)
  view.setUint16(32, WAV_CHANNELS * (WAV_BITS_PER_SAMPLE / 8), true)
  view.setUint16(34, WAV_BITS_PER_SAMPLE, true)
  writeAscii(view, 36, 'data')
  view.setUint32(40, dataSize, true)
  let offset = WAV_HEADER_BYTES
  for (let i = 0; i < sampleCount; i += 1) {
    view.setInt16(offset, floatToPcm16(samples[i] ?? 0), true)
    offset += 2
  }
  return {
    bytes,
    seconds: sampleRate > 0 ? sampleCount / sampleRate : 0,
    sampleCount,
  }
}

export function mixToMono(buffer: AudioBuffer): Float32Array {
  const length = buffer.length
  const mixed = new Float32Array(length)
  const channels = Math.max(1, buffer.numberOfChannels)
  for (let channel = 0; channel < channels; channel += 1) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i += 1) {
      mixed[i] = (mixed[i] ?? 0) + (data[i] ?? 0) / channels
    }
  }
  return mixed
}

export function resampleMono(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate <= 0 || toRate <= 0) {
    throw new Error('录音采样率无效，请重新录制')
  }
  if (fromRate === toRate) return input
  const ratio = fromRate / toRate
  const outLength = Math.max(1, Math.round(input.length / ratio))
  const output = new Float32Array(outLength)
  const last = Math.max(0, input.length - 1)
  for (let i = 0; i < outLength; i += 1) {
    const src = i * ratio
    const left = Math.min(last, Math.floor(src))
    const right = Math.min(last, left + 1)
    const frac = src - left
    output[i] = (input[left] ?? 0) * (1 - frac) + (input[right] ?? 0) * frac
  }
  return output
}

export function audioBufferToPcm16kMonoWav(buffer: AudioBuffer): EncodedWav {
  const mono = mixToMono(buffer)
  const resampled = resampleMono(mono, buffer.sampleRate, WAV_SAMPLE_RATE)
  return encodePcm16MonoWav(resampled, WAV_SAMPLE_RATE)
}

export function wavBlobFromEncoded(encoded: EncodedWav): Blob {
  return new Blob([encoded.bytes], { type: 'audio/wav' })
}

export function inspectPcmWavHeader(bytes: ArrayBuffer): {
  riff: string
  wave: string
  fmt: string
  data: string
  headerBytes: number
  audioFormat: number
  channels: number
  sampleRate: number
  bitsPerSample: number
  dataSize: number
  seconds: number
} {
  const view = new DataView(bytes)
  const ascii = (offset: number, length: number) => {
    let text = ''
    for (let i = 0; i < length; i += 1) text += String.fromCharCode(view.getUint8(offset + i))
    return text
  }
  const sampleRate = view.getUint32(24, true)
  const channels = view.getUint16(22, true)
  const bitsPerSample = view.getUint16(34, true)
  const dataSize = view.getUint32(40, true)
  const bytesPerSample = Math.max(1, channels * (bitsPerSample / 8))
  return {
    riff: ascii(0, 4),
    wave: ascii(8, 4),
    fmt: ascii(12, 4),
    data: ascii(36, 4),
    headerBytes: WAV_HEADER_BYTES,
    audioFormat: view.getUint16(20, true),
    channels,
    sampleRate,
    bitsPerSample,
    dataSize,
    seconds: sampleRate > 0 ? dataSize / bytesPerSample / sampleRate : 0,
  }
}
