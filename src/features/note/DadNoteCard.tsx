import { formatNoteSavedAt } from '../../api/dates'
import type { DadNote } from '../../api/types'
import styles from './DadNoteCard.module.css'

type Props = {
  note: DadNote
  avatar: string
  onEdit: () => void
}

export function DadNoteCard({ note, avatar, onEdit }: Props) {
  const savedLabel = formatNoteSavedAt(note.savedAt)
  return (
    <section className={styles.card} aria-label="爸爸留的话">
      <div className={styles.head}>
        <img src={avatar} alt="" width={28} height={28} />
        <b>爸爸留的话</b>
        {savedLabel ? <time dateTime={note.savedAt ?? undefined}>{savedLabel}</time> : null}
        <button className={styles.edit} type="button" onClick={onEdit}>
          ✎ 修改
        </button>
      </div>
      <p className={styles.body}>{note.content?.trim()}</p>
    </section>
  )
}
