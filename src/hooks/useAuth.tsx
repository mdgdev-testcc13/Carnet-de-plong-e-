import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { queryClient } from '@/lib/queryClient'
import { claimCache, clearPersistedCache } from '@/lib/offline/persist'
import { isLogoId, setLogo } from '@/lib/logos'
import { getTheme, isThemeChoice, setTheme } from '@/lib/theme'

/** Applique le logo et le thème enregistrés dans le compte (choix faits sur un autre appareil). */
function syncPrefs(user: User | null | undefined) {
  const logo = user?.user_metadata?.logo
  if (isLogoId(logo)) setLogo(logo)
  const theme = user?.user_metadata?.theme
  if (isThemeChoice(theme) && theme !== getTheme()) setTheme(theme)
}

/** Efface toutes les données mises en cache sur l'appareil (déconnexion, changement de compte). */
async function wipeLocalData() {
  queryClient.clear()
  await clearPersistedCache().catch(() => undefined)
  if ('caches' in window) {
    for (const name of await caches.keys()) if (name.startsWith('carnet-')) await caches.delete(name)
  }
}

type AuthContextValue = {
  session: Session | null
  user: User | null
  /** Vrai tant que la session initiale n'est pas connue */
  loading: boolean
  /** Vrai après un clic sur le lien « mot de passe oublié » */
  passwordRecovery: boolean
  clearPasswordRecovery: () => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  // Profil utilisateur relu sur le serveur (photo, logo… modifiés depuis un autre appareil)
  const [freshUser, setFreshUser] = useState<User | null>(null)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      if (claimCache(data.session?.user.id ?? null)) void wipeLocalData()
      setSession(data.session)
      syncPrefs(data.session?.user)
      setLoading(false)
      // Relit le compte au démarrage : photo et logo choisis sur un autre appareil s'appliquent aussitôt
      if (data.session && navigator.onLine) {
        void supabase.auth.getUser().then(({ data: fresh }) => {
          if (!active || !fresh.user) return
          setFreshUser(fresh.user)
          syncPrefs(fresh.user)
        })
      }
    })

    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (next && claimCache(next.user.id)) void wipeLocalData()
      setSession(next)
      syncPrefs(next?.user)
      // INITIAL_SESSION vient du stockage local (éventuellement ancien) ; les autres événements sont frais
      if (event !== 'INITIAL_SESSION') setFreshUser(next?.user ?? null)
      setLoading(false)
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') void wipeLocalData()
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session ? (freshUser?.id === session.user.id ? freshUser : session.user) : null,
      loading,
      passwordRecovery,
      clearPasswordRecovery: () => setPasswordRecovery(false),
      signOut: async () => {
        await supabase.auth.signOut()
        claimCache(null)
        await wipeLocalData()
      },
    }),
    [session, freshUser, loading, passwordRecovery],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>')
  return ctx
}

/** Utilisateur connecté (à n'utiliser que sous une route protégée). */
export function useUser(): User {
  const { user } = useAuth()
  if (!user) throw new Error('Utilisateur non connecté')
  return user
}
