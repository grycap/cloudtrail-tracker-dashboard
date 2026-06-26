/// <reference types="vite/client" />
/// <reference types=".vuestic" />

interface ImportMetaEnv {
  readonly VITE_API_URL_GENERAL: string
  readonly VITE_API_URL_OTEADOR: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module 'epic-spinners' {
  import type { DefineComponent } from 'vue'

  export const AtomSpinner: DefineComponent<{
    animationDuration?: number
    size?: number
    color?: string
  }>
}
