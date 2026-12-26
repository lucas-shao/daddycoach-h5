/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_MODE?: string
  readonly VITE_USE_MOCK?: string
  readonly VITE_API_BASE?: string
  readonly VITE_API_PROXY_TARGET?: string
  readonly VITE_MOCK_PASSPHRASE?: string
  readonly VITE_FEATURE_LEARNING?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
