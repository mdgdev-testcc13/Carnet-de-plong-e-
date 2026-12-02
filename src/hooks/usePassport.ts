import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { qk } from '@/lib/queryClient'
import type { Passport, PassportStamp } from '@/lib/types'

export function usePassport() {
  return useQuery({
    queryKey: qk.passport,
    queryFn: async (): Promise<Passport | null> => {
      const { data, error } = await supabase.from('passports').select('*').maybeSingle()
      if (error) throw error
      return data
    },
  })
}

/** Tous les tampons, dans l'ordre d'obtention. */
export function useStamps() {
  return useQuery({
    queryKey: qk.stamps,
    queryFn: async (): Promise<PassportStamp[]> => {
      const { data, error } = await supabase.from('passport_stamps').select('*').order('stamp_number')
      if (error) throw error
      return (data ?? []).map((s) => ({ ...s, max_depth_m: Number(s.max_depth_m) }) as PassportStamp)
    },
  })
}
