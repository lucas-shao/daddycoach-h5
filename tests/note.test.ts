import { describe, expect, it } from 'vitest'
import { countGraphemes, trimNoteText } from '../src/features/note/graphemes'
import { fetchCsrf, fetchDadNote, fetchSession, login, putDadNote } from '../src/api/resources'
import { session } from '../src/api/session'
import { NOTE_TEXT_LIMIT } from '../src/api/types'

describe('120 字校验与留言发布', () => {
  it('按字素计数，组合表情算一字', () => {
    expect(countGraphemes('你好')).toBe(2)
    expect(countGraphemes('👨‍👩‍👧‍👦')).toBe(1)
    expect(countGraphemes('a'.repeat(NOTE_TEXT_LIMIT))).toBe(120)
  })

  it('发布纯文字留言后可回读', async () => {
    const csrf = await fetchCsrf()
    session.setCsrf(csrf.csrfToken)
    const loggedIn = await login('family-demo')
    session.setCsrf(loggedIn.csrfToken)
    const snapshot = await fetchSession()
    session.applySession(snapshot!)
    const saved = await putDadNote(
      '2026-12-24',
      {
        version: 0,
        content: trimNoteText('  今天也辛苦了  '),
        keepAudio: true,
        transcribe: false,
      },
      'req-note-1',
    )
    expect(saved.published).toBe(true)
    expect(saved.content).toBe('今天也辛苦了')
    const loaded = await fetchDadNote('2026-12-24')
    expect(loaded.version).toBe(1)
    expect(loaded.transcript).toBeNull()
  })
})
