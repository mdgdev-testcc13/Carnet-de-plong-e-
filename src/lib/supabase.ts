import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const publicKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim()

/** Faux si les variables d'environnement Supabase ne sont pas renseignées. */
export const isSupabaseConfigured = Boolean(url && publicKey)

export const supabase = createClient<Database>(
  // Valeurs factices si non configuré : l'app affiche alors un écran d'aide au lieu de planter.
  url || 'http://localhost:54321',
  publicKey || 'missing-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)

export const BUCKETS = {
  divePhotos: 'dive-photos',
  documents: 'documents',
} as const

export type BucketName = (typeof BUCKETS)[keyof typeof BUCKETS]

export const isGoogleAuthEnabled = import.meta.env.VITE_AUTH_GOOGLE === 'true'

/** URL absolue d'une route de l'app (gère le sous-chemin GitHub Pages). */
export function appUrl(path = '/'): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  return `${window.location.origin}${base}${path.startsWith('/') ? path : `/${path}`}`
}
