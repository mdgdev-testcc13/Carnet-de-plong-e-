import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { queryClient } from '@/lib/queryClient'
import { claimCache, clearPersistedCache } from '@/lib/offline/persist'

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

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      if (claimCache(data.session?.user.id ?? null)) void wipeLocalData()
      setSession(data.session)
      setLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (next && claimCache(next.user.id)) void wipeLocalData()
      setSession(next)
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
      user: session?.user ?? null,
      loading,
      passwordRecovery,
      clearPasswordRecovery: () => setPasswordRecovery(false),
      signOut: async () => {
        await supabase.auth.signOut()
        claimCache(null)
        await wipeLocalData()
      },
    }),
    [session, loading, passwordRecovery],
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
