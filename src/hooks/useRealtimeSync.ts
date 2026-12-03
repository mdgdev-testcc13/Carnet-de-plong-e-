import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { invalidateDiveData, qk, queryClient } from '@/lib/queryClient'

/**
 * Synchronisation multi-appareils : une plongée ajoutée sur le téléphone
 * apparaît instantanément sur l'ordinateur (et inversement).
 */
export function useRealtimeSync(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return
    // Un minuteur par table : deux tables modifiées ensemble sont toutes deux rafraîchies
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const debounced = (key: string, fn: () => unknown) => {
      clearTimeout(timers.get(key))
      timers.set(key, setTimeout(fn, 400))
    }

    const channel = supabase
      .channel(`carnet:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dives', filter: `user_id=eq.${userId}` }, () =>
        debounced('dives', invalidateDiveData),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'documents', filter: `user_id=eq.${userId}` },
        () => debounced('documents', () => queryClient.invalidateQueries({ queryKey: qk.documents })),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dive_shares', filter: `to_user=eq.${userId}` },
        () => debounced('shares', () => queryClient.invalidateQueries({ queryKey: qk.shares })),
      )
      .subscribe()

    return () => {
      timers.forEach(clearTimeout)
      void supabase.removeChannel(channel)
    }
  }, [userId])
}
