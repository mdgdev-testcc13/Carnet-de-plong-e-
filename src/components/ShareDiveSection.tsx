import { Check, Send, UserPlus } from 'lucide-react'
import { Link } from 'react-router'
import { useBuddies, useOutgoingShares, useShareDive } from '@/hooks/useBuddies'
import { errorMessage } from '@/lib/errors'
import { Skeleton } from './ui/Feedback'
import { useToast } from './ui/Toast'

/** Envoyer la plongée à un binôme lié : il la reçoit et peut l'ajouter à son carnet (avec tampon). */
export function ShareDiveSection({ diveId }: { diveId: string }) {
  const toast = useToast()
  const buddies = useBuddies()
  const sent = useOutgoingShares(diveId)
  const share = useShareDive()

  if (buddies.isPending) return <Skeleton className="h-16" />
  if (buddies.isError) return null

  if (!buddies.data?.length) {
    return (
      <Link to="/buddies" className="card flex items-center gap-3 p-4 text-sm transition hover:bg-slate-50">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-ocean-50 text-ocean-600">
          <UserPlus className="size-5" aria-hidden />
        </span>
        <span className="text-slate-600">
          <strong className="block text-[15px] text-slate-900">Lier mes binômes</strong>
          Partagez vos plongées : elles s’ajoutent à leur carnet en un clic.
        </span>
      </Link>
    )
  }

  return (
    <div className="card divide-y divide-slate-100 overflow-hidden">
      {buddies.data.map((b) => {
        const status = sent.data?.find((s) => s.to_user === b.buddy_id)?.status
        const busy = share.isPending && share.variables?.buddyId === b.buddy_id
        return (
          <div key={b.buddy_id} className="flex items-center gap-3 p-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">
              {b.display_name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-slate-900">{b.display_name}</p>
              <p className="truncate text-xs text-slate-500">
                {status === 'accepted' ? 'Ajoutée à son carnet' : status === 'pending' ? 'Envoyée, en attente' : status === 'declined' ? 'Refusée' : b.certification_level || 'Binôme'}
              </p>
            </div>
            {status === 'accepted' ? (
              <Check className="size-5 text-emerald-600" aria-label="Ajoutée" />
            ) : (
              <button
                type="button"
                disabled={busy || status === 'pending'}
                onClick={() =>
                  share.mutate(
                    { diveId, buddyId: b.buddy_id },
                    {
                      onSuccess: () => {
                        toast.success(`Plongée envoyée à ${b.display_name}.`)
                        void sent.refetch()
                      },
                      onError: (e) => toast.error(errorMessage(e)),
                    },
                  )
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ocean-50 px-3 text-sm font-bold text-ocean-700 transition hover:bg-ocean-100 disabled:opacity-50"
              >
                <Send className="size-4" aria-hidden />
                {status === 'pending' ? 'Envoyée' : status === 'declined' ? 'Renvoyer' : 'Envoyer'}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
