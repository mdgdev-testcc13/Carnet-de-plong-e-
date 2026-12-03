import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { BookOpen, ChartColumn, CloudUpload, Download, Map, Plus, Search, X } from 'lucide-react'
import { useOutbox } from '@/hooks/useOutbox'
import { formatDepth as depthText, formatShortDate, formatTime } from '@/lib/format'
import { useDiveLog } from '@/hooks/useDives'
import { useSignedUrls } from '@/hooks/useSignedUrls'
import { BUCKETS } from '@/lib/supabase'
import { formatDepth, formatDuration, formatMonthYear } from '@/lib/format'
import { downloadDivesCsv } from '@/lib/export'
import type { DiveEntry } from '@/lib/types'
import { DiveListItem } from '@/components/DiveListItem'
import { successiveDiveIds } from '@/lib/safety'
import { DiverIllustration } from '@/components/Brand'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { PageHeader } from '@/components/ui/PageHeader'

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

function groupByMonth(dives: DiveEntry[]) {
  const groups: { key: string; label: string; dives: DiveEntry[]; minutes: number; maxDepth: number }[] = []
  for (const dive of dives) {
    const key = dive.started_at.slice(0, 7)
    let group = groups[groups.length - 1]
    if (!group || group.key !== key) {
      group = { key, label: formatMonthYear(dive.started_at), dives: [], minutes: 0, maxDepth: 0 }
      groups.push(group)
    }
    group.dives.push(dive)
    group.minutes += dive.duration_min
    group.maxDepth = Math.max(group.maxDepth, dive.max_depth_m)
  }
  return groups
}

export default function LogbookPage() {
  const { data, isPending, isError, error, refetch } = useDiveLog()
  const { data: outbox = [] } = useOutbox()
  // Une plongée déjà arrivée sur le serveur n'est plus « en attente »
  const pending = outbox.filter((e) => !(data ?? []).some((d) => d.id === e.id))
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)

  const filtered = useMemo(() => {
    const q = normalize(deferredQuery.trim())
    if (!q) return data ?? []
    return (data ?? []).filter((d) =>
      normalize([d.site_name, d.location, d.buddy, d.dive_center, d.notes].filter(Boolean).join(' ')).includes(q),
    )
  }, [data, deferredQuery])

  const groups = useMemo(() => groupByMonth(filtered), [filtered])
  const successive = useMemo(() => successiveDiveIds(data ?? []), [data])
  const covers = useSignedUrls(
    BUCKETS.divePhotos,
    filtered.slice(0, 60).map((d) => d.cover_path),
  )

  const total = data?.length ?? 0

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Carnet"
        subtitle={isPending ? ' ' : total === 0 ? 'Aucune plongée' : `${total} plongée${total > 1 ? 's' : ''}`}
        actions={
          total > 0 && (
            <>
              <Link to="/map" className="grid size-11 place-items-center rounded-2xl text-slate-600 hover:bg-slate-900/5" aria-label="Carte des sites" title="Carte des sites">
                <Map className="size-5" />
              </Link>
              <Link to="/stats" className="grid size-11 place-items-center rounded-2xl text-slate-600 hover:bg-slate-900/5" aria-label="Statistiques" title="Statistiques">
                <ChartColumn className="size-5" />
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => downloadDivesCsv(data ?? [])}
                aria-label="Exporter le carnet (CSV)"
                title="Exporter le carnet (CSV)"
              >
                <Download className="size-5" />
              </Button>
              <ButtonLink to="/dives/new" size="sm" icon={<Plus className="size-4" />} className="max-lg:hidden">
                Ajouter
              </ButtonLink>
            </>
          )
        }
      />

      {total > 0 && (
        <div className="relative mb-5">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un site, un lieu, un binôme…"
            className="input pl-12"
            aria-label="Rechercher dans le carnet"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100"
              aria-label="Effacer la recherche"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      )}

      {pending.length > 0 && (
        <section aria-label="En attente d'envoi" className="mb-6 rounded-3xl border border-dashed border-ocean-300 bg-ocean-50/60 p-3">
          <p className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-bold text-ocean-800">
            <CloudUpload className="size-4" aria-hidden />
            En attente d'envoi : {pending.length} plongée{pending.length > 1 ? 's' : ''} enregistrée{pending.length > 1 ? 's' : ''} hors ligne
          </p>
          <ul className="flex flex-col gap-1.5">
            {pending.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-900">{e.values.site_name}</p>
                  <p className="text-[13px] text-slate-500">
                    {formatShortDate(e.values.started_at)} · {formatTime(e.values.started_at)} · {depthText(e.values.max_depth_m)} · {e.values.duration_min} min
                    {e.photos.length ? ` · ${e.photos.length} photo(s)` : ''}
                  </p>
                  {e.lastError && <p className="mt-0.5 text-xs font-medium text-rose-600">Échec de l'envoi : {e.lastError}</p>}
                </div>
                <span className="rounded-full bg-ocean-100 px-2.5 py-1 text-[11px] font-bold text-ocean-800">Tampon à venir</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-[84px]" />
          ))}
        </div>
      ) : total === 0 && pending.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration={<DiverIllustration />}
            title="Aucune plongée pour l'instant"
            description="Date, durée, profondeur, lieu, photos et équipement : tout tient dans une fiche."
            action={
              <ButtonLink to="/dives/new" size="lg" icon={<Plus className="size-5" />}>
                Ajouter ma première plongée
              </ButtonLink>
            }
          />
        </div>
      ) : total === 0 ? null : groups.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="size-7" />}
          title="Aucun résultat"
          description={`Aucune plongée ne correspond à « ${query} ».`}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <div className="sticky top-[calc(env(safe-area-inset-top)+60px)] z-10 -mx-1 mb-1 flex items-baseline justify-between bg-foam/90 px-1 py-2 backdrop-blur lg:top-0">
                <h2 className="text-[15px] font-bold text-slate-900 first-letter:uppercase">{group.label}</h2>
                <p className="text-xs font-semibold text-slate-500 tabular-nums">
                  {group.dives.length} · {formatDuration(group.minutes)} · max {formatDepth(group.maxDepth)}
                </p>
              </div>
              <div className="-mx-2.5 flex flex-col">
                {group.dives.map((dive) => (
                  <DiveListItem key={dive.id} dive={dive} coverUrl={covers.data?.[dive.cover_path ?? '']} successive={successive.has(dive.id)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
