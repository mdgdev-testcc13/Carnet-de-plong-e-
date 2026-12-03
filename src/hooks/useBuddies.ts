import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { invalidateDiveData, qk, queryClient } from '@/lib/queryClient'
import type { Buddy, DiveShare } from '@/lib/types'
import { useUser } from './useAuth'

export function useBuddies() {
  return useQuery({
    queryKey: qk.buddies,
    queryFn: async (): Promise<Buddy[]> => {
      const { data, error } = await supabase.rpc('my_buddies')
      if (error) throw error
      return (data ?? []) as Buddy[]
    },
  })
}

export function useAddBuddy() {
  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.rpc('add_buddy', { p_code: code })
      if (error) throw error
      return data?.[0] ?? null
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.buddies }),
  })
}

export function useRemoveBuddy() {
  const user = useUser()
  return useMutation({
    mutationFn: async (buddyId: string) => {
      const [a, b] = [user.id, buddyId].sort()
      const { error } = await supabase.from('buddy_links').delete().eq('user_a', a!).eq('user_b', b!)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.buddies }),
  })
}

export function useRegenerateBuddyCode() {
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('regenerate_buddy_code')
      if (error) throw error
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.profile }),
  })
}

/** Plongées partagées par mes binômes, en attente de réponse */
export function useIncomingShares() {
  const user = useUser()
  return useQuery({
    queryKey: qk.shares,
    queryFn: async (): Promise<DiveShare[]> => {
      const { data, error } = await supabase
        .from('dive_shares')
        .select('*')
        .eq('to_user', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as DiveShare[]
    },
  })
}

/** Mes partages envoyés pour une plongée (pour afficher « déjà partagée avec… ») */
export function useOutgoingShares(diveId: string | undefined) {
  const user = useUser()
  return useQuery({
    queryKey: [...qk.shares, 'out', diveId],
    enabled: Boolean(diveId),
    queryFn: async (): Promise<DiveShare[]> => {
      const { data, error } = await supabase.from('dive_shares').select('*').eq('from_user', user.id).eq('source_dive_id', diveId!)
      if (error) throw error
      return (data ?? []) as unknown as DiveShare[]
    },
  })
}

export function useShareDive() {
  return useMutation({
    mutationFn: async ({ diveId, buddyId }: { diveId: string; buddyId: string }) => {
      const { error } = await supabase.rpc('share_dive', { p_dive_id: diveId, p_buddy: buddyId })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.shares }),
  })
}

export function useRespondShare() {
  return useMutation({
    mutationFn: async ({ shareId, accept }: { shareId: string; accept: boolean }) => {
      const { data, error } = await supabase.rpc('respond_dive_share', { p_share_id: shareId, p_accept: accept })
      if (error) throw error
      return data as string | null
    },
    onSuccess: async (newDiveId) => {
      await queryClient.invalidateQueries({ queryKey: qk.shares })
      if (newDiveId) await invalidateDiveData()
    },
  })
}
