import { useState, type FormEvent } from 'react'
import { Check, Copy, Inbox, RefreshCw, Share2, UserMinus, UserPlus, Users, X } from 'lucide-react'
import { useAddBuddy, useBuddies, useIncomingShares, useRegenerateBuddyCode, useRemoveBuddy, useRespondShare } from '@/hooks/useBuddies'
import { useProfile } from '@/hooks/useProfile'
import { countryFlag } from '@/lib/countries'
import { errorMessage } from '@/lib/errors'
import { formatDepth, formatDuration, formatLongDate, formatTime } from '@/lib/format'
import type { Buddy, DiveShare } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Field'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { useNavigate } from 'react-router'

export default function BuddiesPage() {
  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader back title="Binômes" subtitle="Partagez vos plongées entre carnets" />
      <IncomingShares />
      <MyCode />
      <BuddyList />
    </div>
  )
}

function MyCode() {
  const toast = useToast()
  const { data: profile } = useProfile()
  const regenerate = useRegenerateBuddyCode()
  const add = useAddBuddy()
  const [code, setCode] = useState('')
  const [confirmRegen, setConfirmRegen] = useState(false)
  const mine = profile?.buddy_code ?? ''
  const pretty = mine.replace(/(.{5})(.+)/, '$1 $2')

  async function share() {
    const text = `Ajoute-moi comme binôme dans mon carnet de plongée : code ${mine}`
    if (navigator.share) await navigator.share({ title: 'Mon code binôme', text }).catch(() => undefined)
    else {
      await navigator.clipboard.writeText(mine)
      toast.success('Code copié.')
    }
  }

  function onAdd(e: FormEvent) {
    e.preventDefault()
    if (!code.trim()) return
    add.mutate(code, {
      onSuccess: (b) => {
        setCode('')
        toast.success(b ? `${b.display_name} est maintenant votre binôme.` : 'Binôme ajouté.')
      },
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  return (
    <section className="grid gap-3 sm:grid-cols-2">
      <div className="card p-4">
        <p className="text-sm font-semibold text-slate-500">Mon code binôme</p>
        {profile ? (
          <p className="mt-1 font-stamp text-3xl tracking-[0.15em] text-slate-900 select-all">{pretty}</p>
        ) : (
          <Skeleton className="mt-2 h-9 w-48" />
        )}
        <p className="mt-1 text-xs text-slate-500">Donnez-le à votre binôme : il l’ajoute de son côté, et vous voilà liés.</p>
        <div className="mt-3 flex gap-2">
          <Button variant="secondary" size="sm" className="flex-1" icon={<Share2 className="size-4" />} onClick={share} disabled={!mine}>
            Partager
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<Copy className="size-4" />}
            onClick={() => navigator.clipboard.writeText(mine).then(() => toast.success('Code copié.'))}
            disabled={!mine}
            aria-label="Copier le code"
          />
          <Button variant="ghost" size="sm" icon={<RefreshCw className="size-4" />} onClick={() => setConfirmRegen(true)} aria-label="Changer de code" title="Changer de code" />
        </div>
      </div>
      <form onSubmit={onAdd} className="card flex flex-col p-4">
        <label htmlFor="buddy-code" className="text-sm font-semibold text-slate-500">
          Ajouter un binôme
        </label>
        <Input
          id="buddy-code"
          className="mt-2 font-stamp text-lg tracking-[0.15em] uppercase placeholder:font-sans placeholder:text-base placeholder:tracking-normal placeholder:normal-case"
          placeholder="Code à 10 caractères"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={14}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Button type="submit" size="sm" className="mt-3" icon={<UserPlus className="size-4" />} loading={add.isPending} disabled={code.replace(/\W/g, '').length < 6}>
          Ajouter
        </Button>
      </form>
      <ConfirmDialog
        open={confirmRegen}
        title="Changer de code binôme ?"
        description="L’ancien code ne fonctionnera plus. Vos binômes actuels restent liés."
        confirmLabel="Changer"
        loading={regenerate.isPending}
        onCancel={() => setConfirmRegen(false)}
        onConfirm={() =>
          regenerate.mutate(undefined, {
            onSuccess: () => {
              setConfirmRegen(false)
              toast.success('Nouveau code créé.')
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
    </section>
  )
}

function BuddyList() {
  const buddies = useBuddies()
  const [removing, setRemoving] = useState<Buddy | null>(null)
  const remove = useRemoveBuddy()
  const toast = useToast()

  return (
    <section>
      <SectionTitle>Mes binômes</SectionTitle>
      {buddies.isPending ? (
        <Skeleton className="h-24" />
      ) : buddies.isError ? (
        <ErrorState error={buddies.error} onRetry={() => buddies.refetch()} />
      ) : !buddies.data.length ? (
        <div className="card">
          <EmptyState
            icon={<Users className="size-7" />}
            title="Pas encore de binôme lié"
            description="Échangez vos codes : vous pourrez ensuite vous envoyer vos plongées communes, qui s’ajoutent au carnet de l’autre avec son tampon."
          />
        </div>
      ) : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {buddies.data.map((b) => (
            <li key={b.buddy_id} className="flex items-center gap-3 p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ocean-50 font-bold text-ocean-700">
                {b.display_name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-slate-900">{b.display_name}</p>
                <p className="truncate text-xs text-slate-500">{[b.certification_level, b.club].filter(Boolean).join(' · ') || 'Plongeur'}</p>
              </div>
              <button
                type="button"
                onClick={() => setRemoving(b)}
                className="grid size-10 place-items-center rounded-2xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                aria-label={`Retirer ${b.display_name}`}
              >
                <UserMinus className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-400">
        Seuls votre nom, votre niveau et votre club sont visibles par vos binômes. Une plongée partagée transmet le lieu, la date, la profondeur, la durée,
        les conditions et la faune — jamais vos photos, notes ni votre matériel.
      </p>
      <ConfirmDialog
        open={Boolean(removing)}
        title={`Retirer ${removing?.display_name ?? ''} ?`}
        description="Vous ne pourrez plus vous partager de plongées. Les plongées déjà ajoutées restent dans vos carnets."
        confirmLabel="Retirer"
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.buddy_id, {
            onSuccess: () => setRemoving(null),
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
    </section>
  )
}

function IncomingShares() {
  const shares = useIncomingShares()
  if (!shares.data?.length) return null
  return (
    <section>
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <Inbox className="size-4" aria-hidden /> Plongées reçues
        </span>
      </SectionTitle>
      <ul className="flex flex-col gap-3">
        {shares.data.map((s) => (
          <ShareCard key={s.id} share={s} />
        ))}
      </ul>
    </section>
  )
}

function ShareCard({ share }: { share: DiveShare }) {
  const toast = useToast()
  const navigate = useNavigate()
  const respond = useRespondShare()
  const s = share.snapshot
  const busy = respond.isPending

  return (
    <li className="card overflow-hidden">
      <div className="bg-gradient-to-br from-ocean-900 to-ocean-700 p-4 text-white">
        <p className="text-xs font-semibold text-lagoon-300">{s.sharer_name} vous propose cette plongée</p>
        <p className="mt-1 text-lg font-extrabold">
          {s.country_code && <span aria-hidden>{countryFlag(s.country_code)} </span>}
          {s.site_name}
        </p>
        <p className="text-sm text-white/80 first-letter:uppercase">
          {formatLongDate(s.started_at)} · {formatTime(s.started_at)} · {formatDepth(Number(s.max_depth_m))} · {formatDuration(s.duration_min)}
        </p>
      </div>
      <div className="flex gap-2 p-3">
        <Button
          variant="secondary"
          size="sm"
          className="flex-1"
          icon={<X className="size-4" />}
          disabled={busy}
          onClick={() => respond.mutate({ shareId: share.id, accept: false }, { onError: (e) => toast.error(errorMessage(e)) })}
        >
          Refuser
        </Button>
        <Button
          size="sm"
          className="flex-[2]"
          icon={<Check className="size-4" />}
          loading={busy && respond.variables?.accept}
          disabled={busy}
          onClick={() =>
            respond.mutate(
              { shareId: share.id, accept: true },
              {
                onSuccess: (id) => {
                  toast.success('Plongée ajoutée à votre carnet, avec son tampon.')
                  if (id) navigate(`/dives/${id}`)
                },
                onError: (e) => toast.error(errorMessage(e)),
              },
            )
          }
        >
          Ajouter à mon carnet
        </Button>
      </div>
    </li>
  )
}
