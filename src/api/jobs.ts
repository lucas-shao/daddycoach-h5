import { apiJson } from './client'
import { endpoints } from './endpoints'
import { parseJob } from './validate'
import { ApiError } from './errors'
import type { AudioUploadResult, JobDto } from './types'

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('请求已取消', 'AbortError'))
      return
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('请求已取消', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function waitUntilVisible(signal?: AbortSignal): Promise<void> {
  if (typeof document === 'undefined' || document.visibilityState !== 'hidden') return
  await new Promise<void>((resolve, reject) => {
    const onVisible = () => {
      if (document.visibilityState === 'hidden') return
      cleanup()
      resolve()
    }
    const onAbort = () => {
      cleanup()
      reject(new DOMException('请求已取消', 'AbortError'))
    }
    const cleanup = () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', onVisible)
      signal?.removeEventListener('abort', onAbort)
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', onVisible)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export function audioFromJob(job: JobDto): AudioUploadResult | null {
  const audioKey = job.result?.audioKey ?? job.audioKey
  const mediaId = job.result?.mediaId ?? job.mediaId ?? audioKey
  const durationSec = job.result?.durationSec ?? job.durationSec
  if (job.status === 'succeeded' && audioKey && mediaId && typeof durationSec === 'number') {
    return { audioKey, mediaId, durationSec }
  }
  return null
}

export async function pollJob(
  jobId: string,
  pollAfterMs: number,
  options: { signal?: AbortSignal; onTick?: (job: JobDto) => void } = {},
): Promise<JobDto> {
  let waitMs = pollAfterMs || 1000
  for (let attempt = 0; attempt < 12; attempt += 1) {
    await waitUntilVisible(options.signal)
    if (attempt > 0 || waitMs > 0) {
      await wait(waitMs, options.signal)
    }
    await waitUntilVisible(options.signal)
    const job = parseJob(await apiJson<unknown>(endpoints.job(jobId), { signal: options.signal }))
    options.onTick?.(job)
    if (job.status === 'succeeded' || job.status === 'failed' || job.status === 'timeout') {
      return job
    }
    waitMs = Math.min(4000, Math.max(1000, waitMs * 2))
  }
  throw new ApiError(504, '录音处理超时，请重试', 'AUDIO_INVALID')
}

export async function pollAudioJob(
  jobId: string,
  pollAfterMs: number,
  signal?: AbortSignal,
): Promise<AudioUploadResult> {
  const job = await pollJob(jobId, pollAfterMs, { signal })
  const ready = audioFromJob(job)
  if (ready) return ready
  if (job.status === 'failed' || job.status === 'timeout') {
    throw new ApiError(422, '录音处理失败，请重试', 'AUDIO_INVALID')
  }
  throw new ApiError(504, '录音处理超时，请重试', 'AUDIO_INVALID')
}
