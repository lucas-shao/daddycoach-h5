import { useMemo, useState } from 'react'
import { IconChevronDown } from './HomeIcons'
import { ReleaseMarkdown } from './ReleaseMarkdown'
import { sortReleaseNotes, type ReleaseNote } from './releaseNotes'
import styles from './HomePage.module.css'

function bodyId(version: string): string {
  return `release-body-${version}`
}

export function ReleaseNotesSection({ notes }: { notes: readonly ReleaseNote[] }) {
  const sorted = useMemo(() => sortReleaseNotes(notes), [notes])
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    sorted.forEach((note, index) => {
      initial[note.version] = index === 0
    })
    return initial
  })

  const multi = sorted.length > 1

  return (
    <section id="release-notes" className={`${styles.section} ${styles.proseSection}`} aria-labelledby="release-notes-title">
      <div className={styles.proseContainer}>
        <h2 id="release-notes-title" className={styles.sectionTitle}>
          更新日志
        </h2>
        <p className={styles.sectionDesc}>记录 DaddyCoach 一点一点长大的过程。</p>
        <div className={`${styles.timeline} ${multi ? styles.timelineMulti : ''}`}>
          {sorted.map((note, index) => {
            const isLatest = index === 0
            const isOpen = expanded[note.version] ?? isLatest
            return (
              <article
                key={note.version}
                className={`${styles.releaseCard} ${multi ? styles.releaseCardMulti : ''}`}
              >
                {multi ? (
                  <span
                    className={`${styles.timelineDot} ${isLatest ? styles.timelineDotLatest : ''}`}
                    aria-hidden="true"
                  />
                ) : null}
                <div className={styles.releaseCardInner}>
                  <button
                    type="button"
                    className={styles.releaseToggle}
                    aria-expanded={isOpen}
                    aria-controls={bodyId(note.version)}
                    onClick={() =>
                      setExpanded((current) => ({
                        ...current,
                        [note.version]: !isOpen,
                      }))
                    }
                  >
                    <span className={styles.releaseMeta}>
                      <span className={styles.releaseMetaRow}>
                        <span className={styles.versionBadge}>{note.version}</span>
                        {isLatest ? <span className={styles.latestBadge}>最新版本</span> : null}
                        <span className={styles.releaseDate}>{note.date}</span>
                      </span>
                      <span className={styles.releaseTitle}>{note.title}</span>
                    </span>
                    <span className={styles.releaseAction}>
                      <span className={styles.releaseActionText}>{isOpen ? '收起全文' : '展开全文'}</span>
                      <span className={`${styles.releaseChevron} ${isOpen ? styles.releaseChevronOpen : ''}`}>
                        <IconChevronDown />
                      </span>
                    </span>
                  </button>
                  <div
                    id={bodyId(note.version)}
                    className={`${styles.releaseBodyWrap} ${isOpen ? styles.releaseBodyOpen : ''}`}
                    aria-hidden={!isOpen}
                  >
                    <div className={styles.releaseBodyInner}>
                      <div className={styles.releaseBody}>
                        <ReleaseMarkdown content={note.content} />
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
