import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { qk } from '@/lib/queryClient'
import type { AdminStats } from '@/lib/types'

/**
 * Le compte connecté est-il administrateur ? Décidé par la base (`app_admins`) :
 * ce n'est qu'un affichage, la fonction `admin_stats` refuse elle-même les autres comptes.
 */
export function useIsAdmin() {
  return useQuery({
    queryKey: qk.isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_app_admin')
      if (error) {
        // Base pas encore migrée : personne n'est administrateur
        if (error.code === 'PGRST202' || error.code === '42883') return false
        throw error
      }
      return data === true
    },
    staleTime: 10 * 60_000,
  })
}

/** Chiffres globaux du site (inscriptions, activité, espace utilisé) */
export function useAdminStats(enabled: boolean) {
  return useQuery({
    queryKey: qk.adminStats,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_stats')
      if (error) throw error
      return data as unknown as AdminStats
    },
    enabled,
    staleTime: 60_000,
  })
}
