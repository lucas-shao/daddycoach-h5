import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { audioPlayer, type PlayerSnapshot } from '../../audio/AudioPlayer'
import { fetchIncompleteVoice } from '../../api/resources'
import { session } from '../../api/session'
import { IconPlay } from './icons'
import styles from './ReportPage.module.css'

type Props = {
  resourceId: string
  durationSec: number
  waveform: number[] | null
}

export function VoiceBar({ resourceId, durationSec, waveform }: Props) {
  const [player, setPlayer] = useState<PlayerSnapshot>(audioPlayer.snapshot())
  const voiceQuery = useQuery({
    queryKey: ['incomplete-voice', session.epoch, resourceId],
    queryFn: ({ signal }) => fetchIncompleteVoice(resourceId, signal),
  })
  const src = useMemo(() => {
    if (!voiceQuery.data) return null
    const url = URL.createObjectURL(voiceQuery.data)
    audioPlayer.rememberObjectUrl(url)
    return url
  }, [voiceQuery.data])
  const active = player.resourceId === resourceId
  const playing = active && player.status === 'playing'
  const bars = waveform && waveform.length > 0 ? waveform : [8, 16, 12, 20, 10, 14, 9, 18]

  useEffect(() => audioPlayer.subscribe(setPlayer), [])

  function onClick() {
    if (playing) {
      audioPlayer.pause()
      return
    }
    if (!src) {
      void voiceQuery.refetch()
      return
    }
    audioPlayer.playFromClick(resourceId, src, durationSec)
  }

  const progress =
    active && player.duration > 0 ? Math.min(1, player.currentTime / player.duration) : playing ? 0.15 : 0

  return (
    <div>
      <button className={styles.voiceBtn} type="button" onClick={onClick} aria-label={playing ? '暂停说明语音' : '播放说明语音'}>
        <IconPlay />
        <span className={styles.wave} aria-hidden="true">
          {bars.map((height, index) => (
            <i
              key={`${resourceId}-${index}`}
              style={{
                height: `${Math.max(6, height)}px`,
                opacity: index / bars.length <= progress || !active ? 1 : 0.35,
              }}
            />
          ))}
        </span>
        <span>{durationSec > 0 ? `${durationSec} 秒` : '播放说明'}</span>
      </button>
      {voiceQuery.isLoading || (active && player.status === 'loading') ? <p className={styles.hint}>正在加载语音…</p> : null}
      {voiceQuery.isError || (active && player.status === 'error') ? (
        <button className={styles.retry} type="button" onClick={() => void voiceQuery.refetch()}>
          再试一次
        </button>
      ) : null}
    </div>
  )
}
