import { describe, expect, it } from 'vitest'
import {
  fetchCsrf,
  fetchDadNote,
  fetchSession,
  login,
  putDadNote,
  uploadDadNoteAudio,
} from '../src/api/resources'
import { session } from '../src/api/session'
import { ApiError } from '../src/api/errors'
import { setMockAudioAsync, setMockDateRollover, seedMockNote } from '../src/api/mock/server'
import { toNoteDto } from '../src/api/mock/data'
import { apiJson } from '../src/api/client'

async function loginMock() {
  const csrf = await fetchCsrf()
  session.setCsrf(csrf.csrfToken)
  const loggedIn = await login('family-demo')
  session.setCsrf(loggedIn.csrfToken)
  const snapshot = await fetchSession()
  session.applySession(snapshot!)
}

describe('语音上传与 409 冲突', () => {
  it('同步 200 上传返回 ready 音频', async () => {
    await loginMock()
    const blob = new Blob(['voice'], { type: 'audio/webm' })
    const uploaded = await uploadDadNoteAudio('2026-12-24', blob, 'upload-200')
    expect(uploaded.audioKey).toBeTruthy()
    expect(uploaded.durationSec).toBe(2)
  })

  it('今天的语音上传与明天互不影响', async () => {
    await loginMock()
    const blob = new Blob(['voice'], { type: 'audio/wav' })
    const uploaded = await uploadDadNoteAudio('2026-12-23', blob, 'upload-today')
    expect(uploaded.audioKey).toBeTruthy()
    const saved = await putDadNote(
      '2026-12-23',
      { version: 0, content: '今天的语音留言', audioKey: uploaded.audioKey, transcribe: false },
      'put-today-audio',
    )
    expect(saved.targetDate).toBe('2026-12-23')
    expect((await fetchDadNote('2026-12-24')).published).toBe(false)
  })

  it('异步 202 会轮询任务直到成功', async () => {
    await loginMock()
    setMockAudioAsync(true)
    const blob = new Blob(['voice'], { type: 'audio/webm' })
    const uploaded = await uploadDadNoteAudio('2026-12-24', blob, 'upload-202')
    expect(uploaded.mediaId).toBeTruthy()
    expect(uploaded.durationSec).toBe(2)
  })

  it('VERSION_CONFLICT 带回当前快照与版本', async () => {
    await loginMock()
    seedMockNote(
      toNoteDto({
        targetDate: '2026-12-24',
        version: 2,
        content: '服务端已更新',
        audioKey: null,
        durationSec: null,
      }),
    )
    await expect(
      putDadNote('2026-12-24', { version: 1, content: '我的草稿', transcribe: false }, 'put-conflict'),
    ).rejects.toMatchObject({
      status: 409,
      code: 'VERSION_CONFLICT',
    })
    try {
      await putDadNote('2026-12-24', { version: 1, content: '我的草稿', transcribe: false }, 'put-conflict-2')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      const data = (error as ApiError).data as { currentVersion: number; current: { content: string } }
      expect(data.currentVersion).toBe(2)
      expect(data.current.content).toBe('服务端已更新')
    }
  })

  it('DATE_ROLLED_OVER 不改写目标日', async () => {
    await loginMock()
    setMockDateRollover(true)
    await expect(
      putDadNote('2026-12-24', { version: 0, content: '跨日留言', transcribe: false }, 'put-roll'),
    ).rejects.toMatchObject({ status: 409, code: 'DATE_ROLLED_OVER' })
    const loaded = await fetchDadNote('2026-12-24')
    expect(loaded.published).toBe(false)
  })

  it('IDEMPOTENCY_CONFLICT 在同一键提交不同内容时出现', async () => {
    await loginMock()
    await putDadNote('2026-12-24', { version: 0, content: '第一稿', transcribe: false }, 'same-key')
    await expect(
      apiJson('/dad-notes/2026-12-24', {
        method: 'PUT',
        idempotencyKey: 'same-key',
        body: JSON.stringify({ version: 1, content: '另一稿', transcribe: false }),
      }),
    ).rejects.toMatchObject({ status: 409, code: 'IDEMPOTENCY_CONFLICT' })
  })
})
