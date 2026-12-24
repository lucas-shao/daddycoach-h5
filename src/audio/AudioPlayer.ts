export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

export type PlayerSnapshot = {
  resourceId: string | null
  status: PlayerStatus
  currentTime: number
  duration: number
  error: string | null
}

type Listener = (snapshot: PlayerSnapshot) => void

class AudioPlayer {
  private audio: HTMLAudioElement
  private generation = 0
  private resourceId: string | null = null
  private status: PlayerStatus = 'idle'
  private error: string | null = null
  private locked = false
  private listeners = new Set<Listener>()
  private objectUrls = new Set<string>()

  constructor() {
    this.audio = this.createAudio()
  }

  private createAudio(): HTMLAudioElement {
    if (typeof Audio === 'undefined') return {} as HTMLAudioElement
    const audio = new Audio()
    audio.preload = 'none'
    audio.setAttribute('playsinline', '')
    audio.setAttribute('playsInline', '')
    this.audio = audio
    this.bind()
    return audio
  }

  private ensureAudio(): void {
    if (!this.audio || typeof this.audio.play !== 'function') {
      this.audio = this.createAudio()
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    listener(this.snapshot())
    return () => {
      this.listeners.delete(listener)
    }
  }

  snapshot(): PlayerSnapshot {
    return {
      resourceId: this.resourceId,
      status: this.status,
      currentTime: this.audio.currentTime || 0,
      duration: Number.isFinite(this.audio.duration) ? this.audio.duration : 0,
      error: this.error,
    }
  }

  setMicLock(locked: boolean): void {
    this.locked = locked
    if (locked) this.reset()
  }

  rememberObjectUrl(url: string): void {
    this.objectUrls.add(url)
  }

  playFromClick(resourceId: string, src: string, durationHint?: number): void {
    if (this.locked) return
    this.ensureAudio()
    const ticket = ++this.generation
    this.resourceId = resourceId
    this.error = null
    this.status = 'loading'
    this.emit()
    if (this.audio.src !== src) {
      this.audio.pause()
      this.audio.src = src
    }
    if (durationHint && Number.isFinite(durationHint)) {
      // duration hint is used by UI until metadata arrives
    }
    void this.audio.play().then(
      () => {
        if (ticket !== this.generation) return
        this.status = 'playing'
        this.emit()
      },
      () => {
        if (ticket !== this.generation) return
        this.status = 'error'
        this.error = '播放失败，请再试一次'
        this.emit()
      },
    )
  }

  pause(): void {
    this.generation += 1
    this.audio.pause()
    if (this.status === 'playing' || this.status === 'loading') {
      this.status = 'paused'
      this.emit()
    }
  }

  reset(): void {
    this.generation += 1
    this.audio.pause()
    this.audio.removeAttribute('src')
    this.audio.load()
    this.resourceId = null
    this.status = 'idle'
    this.error = null
    this.emit()
  }

  releaseAll(): void {
    this.reset()
    for (const url of this.objectUrls) {
      URL.revokeObjectURL(url)
    }
    this.objectUrls.clear()
  }

  reconnect(): void {
    this.audio = this.createAudio()
  }

  private bind(): void {
    this.audio.addEventListener('playing', () => {
      this.status = 'playing'
      this.emit()
    })
    this.audio.addEventListener('waiting', () => {
      if (this.status === 'playing' || this.status === 'loading') {
        this.status = 'loading'
        this.emit()
      }
    })
    this.audio.addEventListener('timeupdate', () => this.emit())
    this.audio.addEventListener('ended', () => {
      this.status = 'idle'
      this.audio.currentTime = 0
      this.emit()
    })
    this.audio.addEventListener('error', () => {
      if (!this.resourceId) return
      this.status = 'error'
      this.error = '播放失败，请再试一次'
      this.emit()
    })
  }

  private emit(): void {
    const snap = this.snapshot()
    for (const listener of this.listeners) {
      listener(snap)
    }
  }
}

export const audioPlayer = new AudioPlayer()
