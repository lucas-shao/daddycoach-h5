import type { Capabilities, FamilyConfig } from './types'

type ExpireHandler = () => void
type Listener = () => void

export type SessionView = {
  epoch: number
  csrf: string | null
  authenticated: boolean
  businessDate: string | null
  tomorrow: string | null
  family: FamilyConfig
  capabilities: Capabilities
  familyHydrated: boolean
  version: number
}

const emptyFamily: FamilyConfig = {
  dadAvatarUrl: null,
  childNickname: null,
  settingsVersion: 0,
  dadNoteTranscriptionAvailable: false,
}

class SessionStore {
  epoch = 0
  csrf: string | null = null
  authenticated = false
  businessDate: string | null = null
  tomorrow: string | null = null
  family: FamilyConfig = { ...emptyFamily }
  capabilities: Capabilities = { whisper: false, dadNoteTranscriptionAvailable: false }
  familyHydrated = false
  version = 0
  private expireHandlers = new Set<ExpireHandler>()
  private listeners = new Set<Listener>()
  private expiring = false

  view(): SessionView {
    return {
      epoch: this.epoch,
      csrf: this.csrf,
      authenticated: this.authenticated,
      businessDate: this.businessDate,
      tomorrow: this.tomorrow,
      family: this.family,
      capabilities: this.capabilities,
      familyHydrated: this.familyHydrated,
      version: this.version,
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  onExpire(handler: ExpireHandler): () => void {
    this.expireHandlers.add(handler)
    return () => {
      this.expireHandlers.delete(handler)
    }
  }

  setCsrf(token: string | null): void {
    this.csrf = token
    this.emit()
  }

  applySession(input: { csrfToken: string; serverBusinessDate: string; tomorrow: string }): void {
    this.csrf = input.csrfToken
    this.businessDate = input.serverBusinessDate
    this.tomorrow = input.tomorrow
    this.authenticated = true
    this.expiring = false
    this.emit()
  }

  applyFamily(family: FamilyConfig, capabilities: Capabilities): void {
    this.family = family
    this.capabilities = capabilities
    this.familyHydrated = true
    this.emit()
  }

  markLoggedOut(): void {
    this.authenticated = false
    this.csrf = null
    this.businessDate = null
    this.tomorrow = null
    this.family = { ...emptyFamily }
    this.capabilities = { whisper: false, dadNoteTranscriptionAvailable: false }
    this.familyHydrated = false
    this.emit()
  }

  expire(): void {
    if (this.expiring) return
    this.expiring = true
    if (this.authenticated || this.csrf) {
      this.epoch += 1
    }
    this.authenticated = false
    this.csrf = null
    this.businessDate = null
    this.tomorrow = null
    this.family = { ...emptyFamily }
    this.capabilities = { whisper: false, dadNoteTranscriptionAvailable: false }
    this.familyHydrated = false
    for (const handler of this.expireHandlers) {
      handler()
    }
    this.emit()
  }

  resetExpireLock(): void {
    this.expiring = false
  }

  private emit(): void {
    this.version += 1
    for (const listener of this.listeners) {
      listener()
    }
  }
}

export const session = new SessionStore()
