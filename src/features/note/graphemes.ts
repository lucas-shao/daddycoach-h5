export function countGraphemes(text: string): number {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' })
    return [...segmenter.segment(text)].length
  }
  return Array.from(text).length
}

export function trimNoteText(text: string): string {
  return text.trim()
}

export function clipGraphemes(text: string, limit: number): string {
  if (limit <= 0) return ''
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' })
    const parts = [...segmenter.segment(text)]
    if (parts.length <= limit) return text
    return parts
      .slice(0, limit)
      .map((part) => part.segment)
      .join('')
  }
  const chars = Array.from(text)
  return chars.length <= limit ? text : chars.slice(0, limit).join('')
}
