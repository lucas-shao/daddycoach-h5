const LEARNING_CODES = new Set(['math', 'english'])
const LEARNING_NAMES = new Set(['数学', '英文'])
export const LEARNING_COPY_RE = /数学|英文|跟读|错题|今日挑战|单词|做题/

export type LearningIdentity = {
  code?: string | null
  name?: string | null
  category?: string | null
  metricType?: string | null
  metric_type?: string | null
}

export function isLearningEnabled(): boolean {
  return import.meta.env.VITE_FEATURE_LEARNING === 'true'
}

function normalized(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? ''
}

export function isLearningActivity(item: LearningIdentity): boolean {
  const code = normalized(item.code)
  if (code && LEARNING_CODES.has(code)) return true
  const category = normalized(item.category)
  if (category === 'learning') return true
  const metric = normalized(item.metricType ?? item.metric_type)
  if (metric === 'learning') return true
  if (code) return false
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
