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
