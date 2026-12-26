const noteDrafts = new Map<string, string>()

export function getNoteDraft(date: string): string | undefined {
  return noteDrafts.get(date)
}

export function setNoteDraft(date: string, text: string): void {
  noteDrafts.set(date, text)
}

export function clearNoteDraft(date: string): void {
  noteDrafts.delete(date)
}

export function resetNoteDrafts(): void {
  noteDrafts.clear()
}
