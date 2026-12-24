import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { fetchCsrf, fetchSession, hydrateFamily } from '../api/resources'
import { session } from '../api/session'
import { queryClient } from './queryClient'
import { audioPlayer } from '../audio/AudioPlayer'
import { cancelRecording } from '../audio/recorder'
import { sanitizeReturnPath } from './safeRedirect'
import { ApiError } from '../api/errors'

export function SessionGuard({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [ready, setReady] = useState(session.authenticated)
  const [allowed, setAllowed] = useState(session.authenticated)

  useEffect(() => {
    const unsubscribe = session.onExpire(() => {
      cancelRecording()
      audioPlayer.releaseAll()
      queryClient.clear()
      setAllowed(false)
      setReady(true)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    let cancelled = false
    async function verify() {
      try {
        if (!session.csrf) {
          const csrf = await fetchCsrf()
          if (cancelled) return
          session.setCsrf(csrf.csrfToken)
        }
        const snapshot = await fetchSession()
        if (cancelled) return
        if (!snapshot) {
          setAllowed(false)
          setReady(true)
          return
        }
        session.applySession(snapshot)
        await hydrateFamily()
        if (cancelled) return
        setAllowed(true)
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
      if (event.persisted) void verify()
    }
    window.addEventListener('pageshow', onPageShow)
    return () => {
      cancelled = true
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [location.pathname])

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
