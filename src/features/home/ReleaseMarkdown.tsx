import type { ReactNode } from 'react'
import styles from './HomePage.module.css'

const DATE_LINE = /^\*\*\d{4}-\d{2}-\d{2} · v[\d.]+\*\*$/
const SIGNATURE = /^——\s+/

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\[([^\]]+)\]\((https?:\/\/[^)]+)\))/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let token = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    const raw = match[0]
    if (raw.startsWith('**') && raw.endsWith('**')) {
      nodes.push(<strong key={`${keyPrefix}-b-${token}`}>{raw.slice(2, -2)}</strong>)
    } else if (match[2] && match[3]) {
      nodes.push(
        <a key={`${keyPrefix}-a-${token}`} href={match[3]}>
          {match[2]}
        </a>,
      )
    }
    lastIndex = match.index + raw.length
    token += 1
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

export function ReleaseMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let index = 0
  let block = 0

  while (index < lines.length) {
    const line = lines[index] ?? ''
    const trimmed = line.trim()

    if (!trimmed) {
      index += 1
      continue
    }

    if (trimmed.startsWith('# ')) {
      index += 1
      continue
    }

    if (DATE_LINE.test(trimmed)) {
      index += 1
      continue
    }

    if (trimmed.startsWith('## ')) {
      blocks.push(
        <h3 key={`h3-${block}`} className={styles.releaseH3}>
          {trimmed.slice(3)}
        </h3>,
      )
      block += 1
      index += 1
      continue
    }

    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h4 key={`h4-${block}`} className={styles.releaseH4}>
          {trimmed.slice(4)}
        </h4>,
      )
      block += 1
      index += 1
      continue
    }

    if (trimmed.startsWith('- ')) {
      const items: string[] = []
      while (index < lines.length && (lines[index] ?? '').trim().startsWith('- ')) {
        items.push((lines[index] ?? '').trim().slice(2))
        index += 1
      }
      blocks.push(
        <ul key={`ul-${block}`} className={styles.releaseList}>
          {items.map((item, itemIndex) => (
            <li key={`li-${block}-${itemIndex}`}>{renderInline(item, `li-${block}-${itemIndex}`)}</li>
          ))}
        </ul>,
      )
      block += 1
      continue
    }

    if (SIGNATURE.test(trimmed)) {
      blocks.push(
        <p key={`sig-${block}`} className={styles.releaseSignature}>
          {trimmed}
        </p>,
      )
      block += 1
      index += 1
      continue
    }

    blocks.push(
      <p key={`p-${block}`} className={styles.releaseP}>
        {renderInline(trimmed, `p-${block}`)}
      </p>,
    )
    block += 1
    index += 1
  }

  return <div className={styles.releaseMarkdown}>{blocks}</div>
}
