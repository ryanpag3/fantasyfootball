/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Sleeper league id to load. Defaults to a public sample league when unset. */
  readonly VITE_SLEEPER_LEAGUE_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
