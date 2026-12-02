/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  /** Ancien nom de la clé publique, toujours accepté. */
  readonly VITE_SUPABASE_ANON_KEY?: string
  readonly VITE_AUTH_GOOGLE?: string
  readonly VITE_BASE_PATH?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
