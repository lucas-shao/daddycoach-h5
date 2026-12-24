export function shouldUseMock(): boolean {
  const flag = import.meta.env.VITE_USE_MOCK
  if (flag === 'true' || flag === '1') return true
  if (flag === 'false' || flag === '0') return false
  return !import.meta.env.VITE_API_BASE
}

export function apiBase(): string {
  const configured = import.meta.env.VITE_API_BASE?.replace(/\/$/, '')
  return configured ? `${configured}/api/v1` : '/api/v1'
}

export function mockPassphrase(): string {
  return import.meta.env.VITE_MOCK_PASSPHRASE || 'family-demo'
}
