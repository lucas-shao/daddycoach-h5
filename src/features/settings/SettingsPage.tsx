import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { logout } from '../../api/resources'
import { session } from '../../api/session'
import { queryClient } from '../../app/queryClient'
import { audioPlayer } from '../../audio/AudioPlayer'
import { cancelRecording } from '../../audio/recorder'
import { resolveChildNickname, resolveDadAvatar } from '../../api/validate'
import { useSession } from '../../app/useSession'
import styles from './SettingsPage.module.css'

export function SettingsPage() {
  const navigate = useNavigate()
  const current = useSession()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nickname = resolveChildNickname(current.family)
  const avatar = resolveDadAvatar(current.family)

  async function onLogout() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await logout()
      cancelRecording()
      audioPlayer.releaseAll()
      queryClient.clear()
      session.markLoggedOut()
      navigate('/login', { replace: true })
    } catch {
      setError('退出失败，请重试。当前仍保持登录。')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link to="/report" className={styles.back}>
          返回日报
        </Link>
        <h1>设置</h1>
      </header>
      <section className={styles.card}>
        <div className={styles.profile}>
          <img src={avatar} alt="" width={48} height={48} />
          <div>
            <b>家庭会话</b>
            <p>当前关注：{nickname}</p>
          </div>
        </div>
      </section>
      <section className={styles.card}>
        <h2>隐私与数据期限</h2>
        <ul>
          <li>女儿说明语音、转写和标签自首次确认起保留 30 天。</li>
          <li>爸爸留言语音和转写自目标日起保留 30 天，手输文字保留 365 天。</li>
          <li>已提交英文录音保留 7 天，学习详情保留 180 天。</li>
          <li>日报摘要、周计划和分配保留 365 天。</li>
        </ul>
      </section>
      <button className={styles.logout} type="button" onClick={() => void onLogout()} disabled={pending}>
        {pending ? '正在退出…' : '退出登录'}
      </button>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </main>
  )
}
