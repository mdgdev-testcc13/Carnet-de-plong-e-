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
    let timer: ReturnType<typeof setTimeout> | undefined
    const debounced = (fn: () => unknown) => {
      clearTimeout(timer)
      timer = setTimeout(fn, 400)
    }

    const channel = supabase
      .channel(`carnet:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dives', filter: `user_id=eq.${userId}` }, () =>
        debounced(invalidateDiveData),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'documents', filter: `user_id=eq.${userId}` },
        () => debounced(() => queryClient.invalidateQueries({ queryKey: qk.documents })),
      )
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [userId])
}
