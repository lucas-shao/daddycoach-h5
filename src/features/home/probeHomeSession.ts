import { apiJson } from '../../api/client'
import { endpoints } from '../../api/endpoints'
import { ApiError } from '../../api/errors'
import { session } from '../../api/session'
import { parseCsrf, parseSession } from '../../api/validate'

let inflight: Promise<boolean> | null = null
let probeEpoch = 0

export function resetHomeSessionProbe(): void {
  probeEpoch += 1
  inflight = null
}

async function readSession() {
  try {
    const data = await apiJson<unknown>(endpoints.session(), { skipAuthExpire: true })
    return parseSession(data)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function probeHomeSession(): Promise<boolean> {
  if (session.authenticated) return true
  if (inflight) return inflight

  const current = probeEpoch
  inflight = (async () => {
    const csrfTask = session.csrf
      ? Promise.resolve(session.csrf)
      : apiJson<unknown>(endpoints.csrf(), { skipAuthExpire: true })
          .then(parseCsrf)
          .then((payload) => {
            if (current !== probeEpoch) return payload.csrfToken
            session.setCsrf(payload.csrfToken)
            return payload.csrfToken
          })
    const [, snapshot] = await Promise.all([csrfTask, readSession()])
    if (current !== probeEpoch) return false
    if (!snapshot) return false
    session.applySession(snapshot)
    return true
  })()

  try {
    return await inflight
  } finally {
    inflight = null
  }
}
