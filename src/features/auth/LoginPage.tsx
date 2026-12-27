import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { fetchCsrf, fetchSession, hydrateFamily, login } from '../../api/resources'
import { session } from '../../api/session'
import { ApiError } from '../../api/errors'
import { sanitizeReturnPath } from '../../app/safeRedirect'
import { shouldUseMock, mockPassphrase } from '../../api/mockMode'
import { DEFAULT_DAD_AVATAR } from '../../api/types'
import styles from './LoginPage.module.css'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [passphrase, setPassphrase] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const from = sanitizeReturnPath((location.state as { from?: string } | null)?.from)

  useEffect(() => {
    session.resetExpireLock()
    void (async () => {
      try {
        const csrf = await fetchCsrf()
        session.setCsrf(csrf.csrfToken)
        const snapshot = await fetchSession()
        if (snapshot) {
          session.applySession(snapshot)
          await hydrateFamily()
          navigate(from, { replace: true })
        }
      } catch {
        // 登录页允许在会话探测失败时继续输入口令
      }
    })()
  }, [from, navigate])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError(null)
    try {
      if (!session.csrf) {
        const csrf = await fetchCsrf()
        session.setCsrf(csrf.csrfToken)
      }
      const loggedIn = await login(passphrase)
      session.setCsrf(loggedIn.csrfToken)
      const snapshot = await fetchSession()
      if (!snapshot) {
        throw new ApiError(401, '口令无效，请重试', 'UNAUTHENTICATED')
      }
      session.applySession(snapshot)
      await hydrateFamily()
      setPassphrase('')
      navigate(from, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || err.code === 'RATE_LIMITED')) {
        setError(err.message)
      } else if (err instanceof ApiError && err.code === 'CSRF_INVALID') {
        setError('登录校验失败，请重试')
      } else {
        setError('口令无效，请重试')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <img className={styles.avatar} src={DEFAULT_DAD_AVATAR} alt="" width={56} height={56} />
        <h1>daddycoach.me</h1>
        <p className={styles.lead}>请输入家庭口令，查看今日总结。</p>
        <form onSubmit={onSubmit}>
          <label className={styles.label} htmlFor="family-passphrase">
            家庭口令
          </label>
          <input
            id="family-passphrase"
            className={styles.input}
            type="password"
            autoComplete="current-password"
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
            disabled={pending}
            required
          />
          <button className={styles.submit} type="submit" disabled={pending || passphrase.length === 0}>
            {pending ? '正在验证…' : '进入日报'}
          </button>
        </form>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {shouldUseMock() ? <p className={styles.mock}>演示口令：{mockPassphrase()}</p> : null}
      </section>
    </main>
  )
}
