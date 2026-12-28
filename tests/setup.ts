import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { resetMockServer } from '../src/api/mock/server'
import { resetReportSnapshots, resetSessionRuntime } from '../src/api/resources'
import { resetHomeSessionProbe } from '../src/features/home/probeHomeSession'
import { resetNoteDrafts } from '../src/features/note/drafts'
import { session } from '../src/api/session'
import { queryClient } from '../src/app/queryClient'
import { audioPlayer } from '../src/audio/AudioPlayer'

class FakeAudio {
  src = ''
  preload = 'none'
  currentTime = 0
  duration = 5
  paused = true
  private listeners = new Map<string, Set<EventListener>>()

  setAttribute(): void {}
  removeAttribute(name: string): void {
    if (name === 'src') this.src = ''
  }
  load(): void {}
  pause(): void {
    this.paused = true
  }
  play(): Promise<void> {
    this.paused = false
    this.dispatch('playing')
    return Promise.resolve()
  }
  addEventListener(type: string, listener: EventListener): void {
    const set = this.listeners.get(type) ?? new Set()
    set.add(listener)
    this.listeners.set(type, set)
  }
  dispatch(type: string): void {
    const event = new Event(type)
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event)
    }
  }
}

configure({ asyncUtilTimeout: 5000 })

beforeEach(() => {
  resetMockServer()
  resetReportSnapshots()
  resetSessionRuntime()
  resetHomeSessionProbe()
  resetNoteDrafts()
  session.epoch = 0
  session.csrf = null
  session.authenticated = false
  session.businessDate = null
  session.tomorrow = null
  session.family = {
    dadAvatarUrl: null,
    childNickname: null,
    settingsVersion: 0,
    dadNoteTranscriptionAvailable: false,
  }
  session.capabilities = { whisper: false, dadNoteTranscriptionAvailable: false }
  session.familyHydrated = false
  session.resetExpireLock()
  session.version += 1
  window.scrollTo = () => undefined
  Element.prototype.scrollIntoView = () => undefined
  queryClient.clear()
  vi.stubGlobal('Audio', FakeAudio)
  audioPlayer.reconnect()
  audioPlayer.releaseAll()
  if (!URL.createObjectURL) {
    URL.createObjectURL = () => 'blob:mock'
    URL.revokeObjectURL = () => undefined
  }
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    } as unknown as typeof ResizeObserver
  }
  vi.stubEnv('VITE_API_MODE', 'mock')
  vi.stubEnv('VITE_USE_MOCK', 'true')
  vi.stubEnv('VITE_MOCK_PASSPHRASE', 'family-demo')
  vi.stubEnv('VITE_FEATURE_LEARNING', 'false')
})

afterEach(() => {
  cleanup()
  queryClient.clear()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
