import { audioPlayer } from './AudioPlayer'
import { chooseMime, micErrorMessage, probeRecordingSupport } from './mime'
import { prepareNoteAudio } from './transcode'

export type RecorderResult = {
  blob: Blob
  seconds: number
  mimeType: string
}

type ActiveRun = {
  id: number
  stream: MediaStream | null
  recorder: MediaRecorder | null
  chunks: Blob[]
  startedAt: number
  timer: number | null
  maxTimer: number | null
}

let runSeq = 0
let active: ActiveRun | null = null

function stopTracks(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop())
}

export function currentRunId(): number | null {
  return active?.id ?? null
}

export function cancelRecording(): void {
  if (!active) {
    audioPlayer.setMicLock(false)
    return
  }
  const run = active
  active = null
  if (run.timer) window.clearInterval(run.timer)
  if (run.maxTimer) window.clearTimeout(run.maxTimer)
  try {
    if (run.recorder && run.recorder.state !== 'inactive') run.recorder.stop()
  } catch {
    // ignore
  }
  stopTracks(run.stream)
  audioPlayer.setMicLock(false)
}

export async function startRecording(onTick: (elapsedSec: number) => void): Promise<{ runId: number }> {
  const probe = probeRecordingSupport()
  if (!probe.ok) {
    throw new Error(probe.reason)
  }
  cancelRecording()
  audioPlayer.setMicLock(true)
  const id = ++runSeq
  const run: ActiveRun = {
    id,
    stream: null,
    recorder: null,
    chunks: [],
    startedAt: 0,
    timer: null,
    maxTimer: null,
  }
  active = run

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    if (!active || active.id !== id) {
      stopTracks(stream)
      throw new DOMException('录音已取消', 'AbortError')
    }
    run.stream = stream
    const mime = chooseMime()
    let recorder: MediaRecorder
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
    } catch {
      recorder = new MediaRecorder(stream)
    }
    run.recorder = recorder
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data && event.data.size > 0) run.chunks.push(event.data)
    })
    recorder.start(200)
    run.startedAt = performance.now()
    run.timer = window.setInterval(() => {
      if (!active || active.id !== id) return
      onTick((performance.now() - run.startedAt) / 1000)
    }, 200)
    run.maxTimer = window.setTimeout(() => {
      if (active?.id === id) {
        recorder.stop()
      }
    }, 60_000)
    stream.getAudioTracks().forEach((track) => {
      track.addEventListener('ended', () => {
        if (active?.id === id && recorder.state !== 'inactive') recorder.stop()
      })
      track.addEventListener('mute', () => {
        if (active?.id === id && recorder.state !== 'inactive') recorder.stop()
      })
    })
    return { runId: id }
  } catch (error) {
    if (active?.id === id) {
      stopTracks(run.stream)
      active = null
      audioPlayer.setMicLock(false)
    }
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new Error(micErrorMessage(error), { cause: error })
  }
}

export function stopRecording(runId: number): Promise<RecorderResult> {
  return new Promise((resolve, reject) => {
    const run = active
    if (!run || run.id !== runId || !run.recorder) {
      reject(new Error('录音暂不可用，可以写几句话'))
      return
    }
    const recorder = run.recorder
    const finish = () => {
      if (run.timer) window.clearInterval(run.timer)
      if (run.maxTimer) window.clearTimeout(run.maxTimer)
      stopTracks(run.stream)
      const mimeType = recorder.mimeType || run.chunks[0]?.type || 'audio/webm'
      const blob = new Blob(run.chunks, { type: mimeType })
      const fallbackSeconds = Math.max(0, (performance.now() - run.startedAt) / 1000)
      if (active?.id === runId) active = null
      audioPlayer.setMicLock(false)
      if (blob.size === 0) {
        reject(new Error('录音太短，请重新录制'))
        return
      }
      void prepareNoteAudio(blob, fallbackSeconds)
        .then((prepared) => {
          resolve({ blob: prepared.blob, seconds: prepared.seconds, mimeType: prepared.mimeType })
        })
        .catch((error: unknown) => {
          reject(error instanceof Error ? error : new Error('录音转码失败，请重新录制'))
        })
    }
    recorder.addEventListener('stop', finish, { once: true })
    recorder.addEventListener(
      'error',
      () => {
        stopTracks(run.stream)
        if (active?.id === runId) active = null
        audioPlayer.setMicLock(false)
        reject(new Error('录音暂不可用，可以写几句话'))
      },
      { once: true },
    )
    if (recorder.state !== 'inactive') recorder.stop()
    else finish()
  })
}

export function bindVisibilityStop(onHidden: () => void): () => void {
  const handler = () => {
    if (document.visibilityState === 'hidden') onHidden()
  }
  document.addEventListener('visibilitychange', handler)
  window.addEventListener('pagehide', onHidden)
  return () => {
    document.removeEventListener('visibilitychange', handler)
    window.removeEventListener('pagehide', onHidden)
  }
}
