import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { qk, queryClient } from '@/lib/queryClient'
import type { Json } from '@/lib/database.types'
import type { EmergencyData } from '@/lib/types'

/** Fiche d'urgence : gardée en cache sur l'appareil, consultable sans réseau. */
export function useEmergencyCard() {
  return useQuery({
    queryKey: qk.emergency,
    // Toujours disponible hors ligne : on ne l'oublie jamais du cache
    gcTime: Infinity,
    queryFn: async (): Promise<EmergencyData> => {
      const { data, error } = await supabase.from('emergency_cards').select('data').maybeSingle()
      if (error) throw error
      return (data?.data ?? {}) as EmergencyData
    },
  })
}

export function useSaveEmergencyCard() {
  return useMutation({
    mutationFn: async (data: EmergencyData) => {
      const { error } = await supabase.from('emergency_cards').upsert({ data: data as unknown as Json, updated_at: new Date().toISOString() })
      if (error) throw error
      return data
    },
    onSuccess: (data) => queryClient.setQueryData(qk.emergency, data),
  })
}
