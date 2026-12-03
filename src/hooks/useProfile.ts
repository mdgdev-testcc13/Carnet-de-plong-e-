import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { removeAllUserFiles } from '@/lib/storage'
import { removeFromOutbox, listOutbox } from '@/lib/offline/outbox'
import { invalidateDiveData, qk, queryClient } from '@/lib/queryClient'
import type { Profile } from '@/lib/types'
import type { PriorLog } from '@/lib/badges'
import { useUser } from './useAuth'

export function useProfile() {
  const user = useUser()
  return useQuery({
    queryKey: qk.profile,
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
      if (error) throw error
      return data
    },
  })
}

/** Historique antérieur au carnet numérique (badges, numérotation) */
export function usePriorLog(): PriorLog {
  const { data } = useProfile()
  return { dives: data?.prior_dives ?? 0, minutes: data?.prior_minutes ?? 0 }
}

/** Nom à afficher : profil › métadonnées d'inscription › début de l'e-mail */
export function useDisplayName(): string {
  const user = useUser()
  const { data } = useProfile()
  const meta = user.user_metadata as { display_name?: string; full_name?: string } | undefined
  return data?.display_name || meta?.display_name || meta?.full_name || user.email?.split('@')[0] || 'Plongeur'
}

type ProfileUpdate = Partial<Pick<Profile, 'display_name' | 'certification_level' | 'club' | 'email_reminders' | 'prior_dives' | 'prior_minutes' | 'packing_list'>>

export function useUpdateProfile() {
  const user = useUser()
  return useMutation({
    mutationFn: async (values: ProfileUpdate) => {
      const { data, error } = await supabase.from('profiles').update(values).eq('id', user.id).select('*').single()
      if (error) throw error
      return data
    },
    onSuccess: async (data, values) => {
      queryClient.setQueryData(qk.profile, data)
      // L'historique antérieur change la numérotation et les totaux
      if ('prior_dives' in values || 'prior_minutes' in values) await invalidateDiveData()
    },
  })
}

/** Suppression définitive du compte : fichiers, données (cascade SQL) puis session. */
export function useDeleteAccount() {
  const user = useUser()
  return useMutation({
    mutationFn: async () => {
      await removeAllUserFiles(user.id)
      const { error } = await supabase.rpc('delete_my_account')
      if (error) throw error
      for (const e of await listOutbox(user.id)) await removeFromOutbox(e.id)
      await supabase.auth.signOut({ scope: 'local' })
    },
  })
}
