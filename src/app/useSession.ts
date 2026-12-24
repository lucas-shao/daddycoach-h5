import { useSyncExternalStore } from 'react'
import { session, type SessionView } from '../api/session'

let cached: SessionView = session.view()

function getSnapshot(): SessionView {
  const next = session.view()
  if (next.version !== cached.version) {
    cached = next
  }
  return cached
}

export function useSession(): SessionView {
  return useSyncExternalStore(
    (listener) => session.subscribe(listener),
    getSnapshot,
    getSnapshot,
  )
}
