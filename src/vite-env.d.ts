/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Set in vite.config.ts from API_BASE_URL, VITE_API_BASE_URL or REACT_APP_API_BASE_URL. */
  readonly VITE_API_BASE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
