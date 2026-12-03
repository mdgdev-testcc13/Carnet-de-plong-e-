import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { qk, queryClient } from '@/lib/queryClient'
import type { Json } from '@/lib/database.types'
import type { Gear, GearKind, MaintenanceItem } from '@/lib/types'

export type GearInput = {
  kind: GearKind
  name: string
  brand: string | null
  model: string | null
  serial_number: string | null
  purchased_on: string | null
  maintenance: MaintenanceItem[]
  notes: string | null
}

export function useGear() {
  return useQuery({
    queryKey: qk.gear,
    queryFn: async (): Promise<Gear[]> => {
      const { data, error } = await supabase.from('gear').select('*').order('kind').order('name')
      if (error) throw error
      return (data ?? []).map((g) => ({ ...g, kind: g.kind as GearKind, maintenance: (g.maintenance ?? []) as MaintenanceItem[] }))
    },
  })
}

export function useSaveGear() {
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: GearInput }) => {
      const row = { ...values, maintenance: values.maintenance as unknown as Json }
      const { error } = id ? await supabase.from('gear').update(row).eq('id', id) : await supabase.from('gear').insert(row)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.gear }),
  })
}

export function useDeleteGear() {
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('gear').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.gear }),
  })
}
