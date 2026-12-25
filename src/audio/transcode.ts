import { audioBufferToPcm16kMonoWav, wavBlobFromEncoded } from './wav'

export type PreparedNoteAudio = {
  blob: Blob
  seconds: number
  mimeType: string
}

type AudioContextCtor = typeof AudioContext

export function isMp4AudioType(mimeType: string): boolean {
  const type = mimeType.toLowerCase()
  return type.includes('mp4') || type.includes('m4a') || type.includes('aac')
}

export function isWavAudioType(mimeType: string): boolean {
  const type = mimeType.toLowerCase()
  return type.includes('wav') || type.includes('wave')
}

export function needsWavTranscode(mimeType: string): boolean {
  return !isMp4AudioType(mimeType) && !isWavAudioType(mimeType)
}

export function noteAudioFileName(blob: Blob): string {
  const type = blob.type.toLowerCase()
  if (isWavAudioType(type)) return 'note.wav'
  if (isMp4AudioType(type)) return 'note.m4a'
  if (type.includes('ogg')) return 'note.ogg'
  return 'note.webm'
}

function audioContextCtor(): AudioContextCtor | null {
  if (typeof AudioContext === 'function') return AudioContext
  const webkit = (globalThis as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
  return typeof webkit === 'function' ? webkit : null
}

export function canDecodeAudio(): boolean {
  return audioContextCtor() !== null
}

async function decodeAudioBlob(blob: Blob): Promise<AudioBuffer> {
  const Ctor = audioContextCtor()
  if (!Ctor) {
    throw new Error('当前浏览器无法处理录音格式，请重试或改用文字留言')
  }
  const context = new Ctor()
  try {
    const raw = await blob.arrayBuffer()
    const copy = raw.slice(0)
    return await context.decodeAudioData(copy)
  } catch (error) {
    if (error instanceof Error && error.message.includes('请重试')) throw error
    throw new Error('录音转码失败，请重新录制', { cause: error })
  } finally {
    await context.close().catch(() => undefined)
  }
}

export async function prepareNoteAudio(blob: Blob, fallbackSeconds: number): Promise<PreparedNoteAudio> {
  const mimeType = blob.type || 'application/octet-stream'
  if (!needsWavTranscode(mimeType)) {
    try {
      const decoded = await decodeAudioBlob(blob)
      const seconds = decoded.duration > 0 ? decoded.duration : fallbackSeconds
      return { blob, seconds, mimeType: blob.type || mimeType }
    } catch {
      return { blob, seconds: fallbackSeconds, mimeType: blob.type || mimeType }
    }
  }

  try {
    const decoded = await decodeAudioBlob(blob)
    const encoded = audioBufferToPcm16kMonoWav(decoded)
    if (encoded.sampleCount <= 0) {
      throw new Error('录音转码失败，请重新录制')
    }
    return {
      blob: wavBlobFromEncoded(encoded),
      seconds: encoded.seconds,
      mimeType: 'audio/wav',
    }
  } catch (error) {
    if (error instanceof Error && /请重试|请重新录制|改用文字/.test(error.message)) {
      throw error
    }
    throw new Error('录音转码失败，请重新录制', { cause: error })
  }
}
