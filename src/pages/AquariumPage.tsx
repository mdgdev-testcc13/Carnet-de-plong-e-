import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import { useDiveLog } from '@/hooks/useDives'
import { buildAquarium, SPECIES_CATALOG, SPECIES_GROUPS, groupOf, speciesEmoji, type SpeciesGroup } from '@/lib/species'
import { formatDate } from '@/lib/format'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { cn } from '@/components/ui/cn'

export default function AquariumPage() {
  const { data, isPending, isError, error, refetch } = useDiveLog()
  const [filter, setFilter] = useState<SpeciesGroup | 'all'>('all')
  const aquarium = useMemo(() => buildAquarium(data ?? []), [data])
  const observations = aquarium.reduce((n, a) => n + a.count, 0)
  const seen = new Set(aquarium.map((a) => a.name.toLowerCase()))
  const toDiscover = SPECIES_CATALOG.filter((s) => !seen.has(s.name.toLowerCase()) && (filter === 'all' || s.group === filter))
  const shown = aquarium.filter((a) => filter === 'all' || groupOf(a.name).id === filter)

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        back
        title="Mon aquarium"
        subtitle={isPending ? ' ' : `${aquarium.length} espèce${aquarium.length > 1 ? 's' : ''} · ${observations} observation${observations > 1 ? 's' : ''}`}
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : (
        <>
          <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
            {[{ id: 'all' as const, label: 'Toutes', emoji: '🌊' }, ...SPECIES_GROUPS].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setFilter(g.id)}
                className={cn(
                  'shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition',
                  filter === g.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50',
                )}
              >
                {g.emoji} {g.label}
              </button>
            ))}
          </div>

          {aquarium.length === 0 ? (
            <div className="card">
              <EmptyState
                illustration={<div className="mb-4 text-6xl">🐠</div>}
                title="Votre aquarium est vide"
                description="Notez la faune observée dans vos plongées (section « Faune observée ») : chaque espèce rejoint votre collection."
                action={<ButtonLink to="/dives/new" icon={<Plus className="size-5" />}>Nouvelle plongée</ButtonLink>}
              />
            </div>
          ) : (
            <section>
              <SectionTitle>Observées</SectionTitle>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {shown.map((a) => (
                  <li key={a.name}>
                    <Link
                      to={`/dives/${a.diveIds[a.diveIds.length - 1]}`}
                      className="card flex h-full flex-col p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                      <div className="flex items-start justify-between">
                        <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-teal-50 to-ocean-100 text-2xl">{speciesEmoji(a.name)}</span>
                        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700 tabular-nums">× {a.count}</span>
                      </div>
                      <p className="mt-3 leading-tight font-bold text-slate-900">{a.name}</p>
                      <p className="mt-1 text-xs text-slate-500">Première fois le {formatDate(a.firstSeen)}</p>
                      <p className="truncate text-xs text-slate-500">Dernière : {a.lastSite}</p>
                    </Link>
                  </li>
                ))}
              </ul>
              {shown.length === 0 && <p className="text-sm text-slate-500">Aucune espèce observée dans cette catégorie.</p>}
            </section>
          )}

          {toDiscover.length > 0 && (
            <section>
              <SectionTitle>À découvrir</SectionTitle>
              <ul className="flex flex-wrap gap-2">
                {toDiscover.map((s) => (
                  <li key={s.name} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-sm text-slate-400">
                    <span className="opacity-40 grayscale" aria-hidden>
                      {SPECIES_GROUPS.find((g) => g.id === s.group)?.emoji}
                    </span>
                    {s.name}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
