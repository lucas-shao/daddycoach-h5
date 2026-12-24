import type { Capabilities, FamilyConfig } from './types'

type ExpireHandler = () => void
type Listener = () => void

export type SessionView = {
  epoch: number
  csrf: string | null
  authenticated: boolean
  businessDate: string | null
  family: FamilyConfig
  capabilities: Capabilities
  version: number
}

class SessionStore {
  epoch = 0
  csrf: string | null = null
  authenticated = false
  businessDate: string | null = null
  family: FamilyConfig = { dadAvatarUrl: null, childNickname: null }
  capabilities: Capabilities = { whisper: false }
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
      family: this.family,
      capabilities: this.capabilities,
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

  applySession(input: {
    csrfToken: string
    businessDate: string
    family: FamilyConfig
    capabilities: Capabilities
  }): void {
    this.csrf = input.csrfToken
    this.businessDate = input.businessDate
    this.family = input.family
    this.capabilities = input.capabilities
    this.authenticated = true
    this.expiring = false
    this.emit()
  }

  markLoggedOut(): void {
    this.authenticated = false
    this.csrf = null
    this.businessDate = null
    this.family = { dadAvatarUrl: null, childNickname: null }
    this.capabilities = { whisper: false }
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
    this.family = { dadAvatarUrl: null, childNickname: null }
    this.capabilities = { whisper: false }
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
