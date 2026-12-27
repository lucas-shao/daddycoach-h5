import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { clearAvatarPlaybackCache, ensureSessionReady, isSessionHydrated } from '../api/resources'
import { session } from '../api/session'
import { queryClient } from './queryClient'
import { audioPlayer } from '../audio/AudioPlayer'
import { cancelRecording } from '../audio/recorder'
import { sanitizeReturnPath } from './safeRedirect'
import { ApiError } from '../api/errors'

export function SessionGuard({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [ready, setReady] = useState(isSessionHydrated())
  const [allowed, setAllowed] = useState(isSessionHydrated())

  useEffect(() => {
    const unsubscribe = session.onExpire(() => {
      cancelRecording()
      audioPlayer.releaseAll()
      queryClient.clear()
      clearAvatarPlaybackCache()
      setAllowed(false)
      setReady(true)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    let cancelled = false
    async function verify(force = false) {
      try {
        const ok = await ensureSessionReady({ force })
        if (cancelled) return
        setAllowed(ok)
        setReady(true)
      } catch (error) {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 429 && session.authenticated) {
          setAllowed(true)
          setReady(true)
          return
        }
        setAllowed(false)
        setReady(true)
      }
    }
    void verify()
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void verify(true)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => {
      cancelled = true
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [])

  if (!ready) {
    return (
      <main style={{ padding: 24, color: 'var(--muted)' }} aria-live="polite">
        正在确认登录状态…
      </main>
    )
  }

  if (!allowed) {
    return <Navigate to="/login" replace state={{ from: sanitizeReturnPath(location.pathname) }} />
  }

  return children
}
