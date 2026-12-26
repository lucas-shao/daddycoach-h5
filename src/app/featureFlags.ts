const LEARNING_CODES = new Set(['math', 'english'])
const LEARNING_NAMES = new Set(['数学', '英文', '英语'])
export const LEARNING_COPY_RE = /数学|英文|英语|跟读|错题|今日挑战|单词|做题/

export function isLearningEnabled(): boolean {
  return import.meta.env.VITE_FEATURE_LEARNING === 'true'
}

export function isLearningActivity(item: { code?: string | null; name?: string | null }): boolean {
  const code = item.code?.trim().toLowerCase()
  if (code && LEARNING_CODES.has(code)) return true
  const name = item.name?.trim() ?? ''
  return LEARNING_NAMES.has(name)
}

export function containsLearningCopy(text: string | null | undefined): boolean {
  return Boolean(text && LEARNING_COPY_RE.test(text))
}

export function filterLearningNames(names: string[] | undefined): string[] {
  if (!names) return []
  if (isLearningEnabled()) return names
  return names.filter((name) => !isLearningActivity({ name }))
}

export function filterLearningCopy(items: string[]): string[] {
  if (isLearningEnabled()) return items
  return items.filter((item) => !containsLearningCopy(item))
}
