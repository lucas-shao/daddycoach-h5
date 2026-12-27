import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  confirmPrivacy,
  createPairingCode,
  deleteDevice,
  deleteFamilyData,
  fetchDevices,
  fetchFamilySettings,
  fetchReminders,
  clearAvatarPlaybackCache,
  hydrateFamily,
  logout,
} from '../../api/resources'
import { session } from '../../api/session'
import { queryClient } from '../../app/queryClient'
import { audioPlayer } from '../../audio/AudioPlayer'
import { cancelRecording } from '../../audio/recorder'
import { resolveDadAvatar } from '../../api/validate'
import { useSession } from '../../app/useSession'
import { ApiError } from '../../api/errors'
import { shouldUseMock } from '../../api/mockMode'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import { isLearningEnabled } from '../../app/featureFlags'
import type { PairingCode } from '../../api/types'
import styles from './SettingsPage.module.css'

export function SettingsPage() {
  const navigate = useNavigate()
  const current = useSession()
  const client = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pairing, setPairing] = useState<PairingCode | null>(null)
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [wipeOpen, setWipeOpen] = useState(false)
  const [passphrase, setPassphrase] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const avatar = resolveDadAvatar(current.family)

  const settingsQuery = useQuery({
    queryKey: ['family-settings', session.epoch],
    queryFn: ({ signal }) => fetchFamilySettings(signal),
  })
  const devicesQuery = useQuery({
    queryKey: ['devices', session.epoch],
    queryFn: ({ signal }) => fetchDevices(signal),
  })
  const remindersQuery = useQuery({
    queryKey: ['reminders', session.epoch],
    queryFn: ({ signal }) => fetchReminders(signal),
    retry: false,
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

  async function onConfirmPrivacy() {
    try {
      await confirmPrivacy()
      await hydrateFamily()
      await settingsQuery.refetch()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '隐私确认失败')
    }
  }

  async function onWipe() {
    if (confirmText !== 'DELETE' || !passphrase) {
      setError('请输入家庭口令并键入 DELETE')
      return
    }
    try {
      await deleteFamilyData(passphrase, confirmText)
      cancelRecording()
      audioPlayer.releaseAll()
      queryClient.clear()
      clearAvatarPlaybackCache()
      session.markLoggedOut()
      navigate('/login', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '清空失败，请重试')
    } finally {
      setWipeOpen(false)
    }
  }

  const settings = settingsQuery.data
  const reminderUnavailable =
    remindersQuery.isError &&
    remindersQuery.error instanceof ApiError &&
    (remindersQuery.error.status === 403 || remindersQuery.error.status === 404)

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
            <p>配置版本 {settings?.settingsVersion ?? current.family.settingsVersion}</p>
          </div>
        </div>
        <p className={styles.meta}>
          自动转写 {settings?.features.dadNoteTranscriptionAvailable ? '已开启' : '未开启'}
        </p>
      </section>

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

      <section className={styles.card}>
        <h2>提醒设置</h2>
        {reminderUnavailable ? (
          <p>当前在 iPad 端设置，支持查看说明。爸爸端可查看家庭提醒用途，但不能在这里改时间。</p>
        ) : remindersQuery.data ? (
          <>
            <p>
              {remindersQuery.data.enabled ? '已开启' : '未开启'} · 首次 {remindersQuery.data.firstTime}
              {remindersQuery.data.secondEnabled ? ` · 二次 ${remindersQuery.data.secondTime}` : ''}
            </p>
            {shouldUseMock() ? (
              <p className={styles.meta}>Mock 示例状态。真实环境中提醒由 iPad 端配置，爸爸端只读说明。</p>
            ) : (
              <p className={styles.meta}>提醒时间以学习设备上的设置为准。</p>
            )}
          </>
        ) : (
          <p>正在读取提醒说明…</p>
        )}
      </section>

      <section className={styles.card}>
        <h2>隐私与数据期限</h2>
        {isLearningEnabled() ? (
          <ul>
            <li>女儿说明语音、转写和标签自首次确认起保留 30 天。</li>
            <li>爸爸留言语音和转写自目标日起保留 30 天，手输文字保留 365 天。</li>
            <li>已提交英文录音保留 7 天，学习详情保留 180 天。</li>
            <li>日报摘要、周计划和分配保留 365 天。</li>
          </ul>
        ) : (
          <ul>
            <li>爸爸留言语音从目标日起保留 30 天。女儿未完成说明语音从首次确认起保留 30 天，修改不延长。</li>
            <li>爸爸留言手输文字保留 365 天。</li>
            <li>日报摘要、周计划和分配保留 365 天。</li>
          </ul>
        )}
        {settings?.privacyConfirmedAt ? (
          <p className={styles.meta}>已于 {settings.privacyConfirmedAt} 确认隐私说明。</p>
        ) : (
          <button className={styles.smallBtn} type="button" onClick={() => void onConfirmPrivacy()}>
            确认已阅读隐私说明
          </button>
        )}
      </section>

      <section className={`${styles.card} ${styles.dangerZone}`}>
        <h2>清空家庭数据</h2>
        <p>此操作会立即禁止访问家庭数据，并开始后台清理。需要家庭口令并键入 DELETE。</p>
        <button className={styles.dangerBtn} type="button" onClick={() => setWipeOpen(true)}>
          清空家庭数据
        </button>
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

      {wipeOpen ? (
        <div className={styles.wipeBox}>
          <h2>确认清空家庭数据</h2>
          <label>
            家庭口令
            <input
              type="password"
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
            />
          </label>
          <label>
            请键入 DELETE
            <input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} />
          </label>
          <div className={styles.row}>
            <button className={styles.smallBtn} type="button" onClick={() => setWipeOpen(false)}>
              取消
            </button>
            <button className={styles.dangerBtn} type="button" onClick={() => void onWipe()}>
              确认清空
            </button>
          </div>
        </div>
      ) : null}
    </main>
  )
}
