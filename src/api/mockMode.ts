export type ApiMode = 'mock' | 'real'

function readModeFlag(): string {
  return (import.meta.env.VITE_API_MODE ?? '').trim().toLowerCase()
}

export function resolveApiMode(): ApiMode {
  const mode = readModeFlag()
  if (mode === 'mock' || mode === 'real') return mode

  const legacy = import.meta.env.VITE_USE_MOCK
  if (legacy === 'true' || legacy === '1') return 'mock'
  if (legacy === 'false' || legacy === '0') return 'real'

  // 生产构建默认真实后端，禁止因缺少配置而隐式回退 Mock。
  if (import.meta.env.PROD) return 'real'
  return 'mock'
}

export function shouldUseMock(): boolean {
  return resolveApiMode() === 'mock'
}

export function apiBase(): string {
  const configured = import.meta.env.VITE_API_BASE?.replace(/\/$/, '')
  return configured ? `${configured}/api/v1` : '/api/v1'
}

export function mockPassphrase(): string {
  return import.meta.env.VITE_MOCK_PASSPHRASE || 'family-demo'
}
