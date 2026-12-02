import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listOutbox } from '@/lib/offline/outbox'
import { syncOutbox } from '@/lib/offline/sync'
import { invalidateDiveData, qk, queryClient } from '@/lib/queryClient'
import { padNumber } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { useUser } from './useAuth'

/** Plongées enregistrées hors ligne, en attente d'envoi. */
export function useOutbox() {
  const user = useUser()
  return useQuery({
    queryKey: qk.outbox,
    queryFn: () => listOutbox(user.id),
    networkMode: 'always',
    staleTime: 0,
  })
}

/** Envoie automatiquement la file d'attente : au démarrage, au retour du réseau, puis chaque minute. */
export function useOutboxSync() {
  const user = useUser()
  const toast = useToast()

  useEffect(() => {
    let disposed = false

    const trigger = async () => {
      if (!navigator.onLine) return
      const pending = await listOutbox(user.id)
      if (!pending.length || disposed) return
      const result = await syncOutbox(user.id)
      await queryClient.invalidateQueries({ queryKey: qk.outbox })
      if (disposed) return
      if (result.sent.length) {
        await invalidateDiveData()
        const stamps = result.sent
          .map((s) => s.stamp?.stamp_number)
          .filter((n): n is number => typeof n === 'number')
          .map((n) => `n° ${padNumber(n)}`)
        toast.success(
          result.sent.length === 1
            ? `Plongée « ${result.sent[0]!.site} » synchronisée${stamps.length ? ` : tampon ${stamps[0]} apposé` : ''}.`
            : `${result.sent.length} plongées synchronisées${stamps.length ? ` : tampons ${stamps.join(', ')} apposés` : ''}.`,
        )
      }
      if (result.failed) toast.error(`${result.failed} plongée(s) en attente n'ont pas pu être envoyées. Ouvrez le carnet pour les voir.`)
    }

    void trigger()
    const onVisible = () => document.visibilityState === 'visible' && void trigger()
    window.addEventListener('online', trigger)
    document.addEventListener('visibilitychange', onVisible)
    const interval = setInterval(trigger, 60_000)
    return () => {
      disposed = true
      window.removeEventListener('online', trigger)
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(interval)
    }
  }, [user.id, toast])
}
