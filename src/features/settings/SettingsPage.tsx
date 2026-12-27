import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  clearAvatarPlaybackCache,
  createPairingCode,
  deleteDevice,
  fetchDevices,
  logout,
} from '../../api/resources'
import { session } from '../../api/session'
import { queryClient } from '../../app/queryClient'
import { audioPlayer } from '../../audio/AudioPlayer'
import { cancelRecording } from '../../audio/recorder'
import { ApiError } from '../../api/errors'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import type { PairingCode } from '../../api/types'
import styles from './SettingsPage.module.css'

export function SettingsPage() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pairing, setPairing] = useState<PairingCode | null>(null)
  const [revokeId, setRevokeId] = useState<string | null>(null)

  const devicesQuery = useQuery({
    queryKey: ['devices', session.epoch],
    queryFn: ({ signal }) => fetchDevices(signal),
  })

  async function onLogout() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await logout()
      cancelRecording()
      audioPlayer.releaseAll()
      queryClient.clear()
      clearAvatarPlaybackCache()
      session.markLoggedOut()
      navigate('/login', { replace: true })
    } catch {
      setError('退出失败，请重试。当前仍保持登录。')
    } finally {
      setPending(false)
    }
  }

  async function onPair() {
    setError(null)
    try {
      const code = await createPairingCode()
      setPairing(code)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '配对码生成失败')
    }
  }

  async function onRevoke() {
    if (!revokeId) return
    try {
      await deleteDevice(revokeId)
      await client.invalidateQueries({ queryKey: ['devices'] })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '撤销失败，请重试')
    } finally {
      setRevokeId(null)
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
        <h2>学习设备</h2>
        {devicesQuery.isLoading ? <p>正在加载设备…</p> : null}
        {devicesQuery.data?.length === 0 ? <p>还没有绑定学习设备。</p> : null}
        {devicesQuery.data?.map((device) => (
          <div key={device.id} className={styles.device}>
            <div>
              <b>{device.deviceName}</b>
              <p>最近在线 {device.lastSeenAt ?? '未知'}</p>
            </div>
            <button className={styles.smallBtn} type="button" onClick={() => setRevokeId(device.id)}>
              撤销
            </button>
          </div>
        ))}
        <button className={styles.smallBtn} type="button" onClick={() => void onPair()}>
          生成 10 分钟配对码
        </button>
        {pairing ? (
          <p className={styles.code}>
            配对码 {pairing.pairingCode}，仅展示一次，将于 {pairing.expiresAt} 过期。
          </p>
        ) : null}
      </section>

      <button className={styles.logout} type="button" onClick={() => void onLogout()} disabled={pending}>
        {pending ? '正在退出…' : '退出登录'}
      </button>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {revokeId ? (
        <ConfirmDialog
          title="撤销学习设备"
          message="撤销后这台 iPad 需要重新配对才能继续使用。确定撤销吗？"
          confirmLabel="确认撤销"
          danger
          onCancel={() => setRevokeId(null)}
          onConfirm={() => void onRevoke()}
        />
      ) : null}
    </main>
  )
}
