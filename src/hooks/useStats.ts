import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { qk } from '@/lib/queryClient'
import type { DiveStats } from '@/lib/types'

const EMPTY: DiveStats = {
  total_dives: 0,
  total_minutes: 0,
  logged_dives: 0,
  prior_dives: 0,
  prior_minutes: 0,
  max_depth_m: null,
  last_dive_at: null,
  record_dive_id: null,
  record_site_name: null,
  record_started_at: null,
}

/** Statistiques calculées par la vue SQL `dive_stats`. */
export function useDiveStats() {
  return useQuery({
    queryKey: qk.stats,
    queryFn: async (): Promise<DiveStats> => {
      const { data, error } = await supabase.from('dive_stats').select('*').maybeSingle()
      if (error) throw error
      if (!data) return EMPTY
      return {
        total_dives: data.total_dives ?? 0,
        total_minutes: data.total_minutes ?? 0,
        logged_dives: data.logged_dives ?? 0,
        prior_dives: data.prior_dives ?? 0,
        prior_minutes: data.prior_minutes ?? 0,
        max_depth_m: data.max_depth_m === null ? null : Number(data.max_depth_m),
        last_dive_at: data.last_dive_at,
        record_dive_id: data.record_dive_id,
        record_site_name: data.record_site_name,
        record_started_at: data.record_started_at,
      }
    },
  })
}
