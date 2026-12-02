import { CloudOff, RefreshCw } from 'lucide-react'
import { useOnline } from '@/hooks/useOnline'
import { useOutbox } from '@/hooks/useOutbox'

/** Bandeau discret : hors ligne / plongées en attente d'envoi. */
export function OfflineBanner() {
  const online = useOnline()
  const { data: pending = [] } = useOutbox()
  if (online && pending.length === 0) return null

  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-2 px-4 py-1.5 text-center text-[13px] font-semibold ${online ? 'bg-ocean-50 text-ocean-800' : 'bg-slate-800 text-white'}`}
    >
      {online ? <RefreshCw className="size-3.5 animate-spin" aria-hidden /> : <CloudOff className="size-3.5" aria-hidden />}
      {online
        ? `Envoi de ${pending.length} plongée${pending.length > 1 ? 's' : ''} enregistrée${pending.length > 1 ? 's' : ''} hors ligne…`
        : pending.length
          ? `Hors ligne · ${pending.length} plongée${pending.length > 1 ? 's' : ''} en attente d'envoi`
          : 'Hors ligne · vos nouvelles plongées seront envoyées au retour du réseau'}
    </div>
  )
}
