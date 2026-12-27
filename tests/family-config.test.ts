import { describe, expect, it } from 'vitest'
import { resolveChildNickname, resolveDadAvatar } from '../src/api/validate'

describe('家庭素材兜底', () => {
  it('缺失时使用默认头像和中性称呼', () => {
    expect(resolveDadAvatar({ dadAvatarUrl: null })).toBe('/dad-avatar.png')
    expect(resolveChildNickname({ childNickname: null })).toBe('孩子')
  })

  it('优先使用接口返回值', () => {
    expect(resolveDadAvatar({ dadAvatarUrl: '/custom-dad.png' })).toBe('/custom-dad.png')
    expect(resolveChildNickname({ childNickname: '小朋友' })).toBe('小朋友')
  })
})
