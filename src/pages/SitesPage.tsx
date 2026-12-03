import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, MapPin, NotebookPen, Star } from 'lucide-react'
import { useDiveLog } from '@/hooks/useDives'
import { siteKey, useFavorites, useSaveFavoriteNotes, useToggleFavorite } from '@/hooks/useFavorites'
import { countryFlag } from '@/lib/countries'
import { errorMessage } from '@/lib/errors'
import { formatDate, formatDepth } from '@/lib/format'
import type { DiveEntry, FavoriteSite } from '@/lib/types'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Textarea } from '@/components/ui/Field'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { StarRatingView } from '@/components/StarRating'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/components/ui/cn'

type Site = { key: string; name: string; dives: DiveEntry[]; last: DiveEntry; maxDepth: number; rating: number | null; country: string | null; location: string | null }

export default function SitesPage() {
  const dives = useDiveLog()
  const favorites = useFavorites()

  const sites = useMemo(() => {
    const map = new Map<string, DiveEntry[]>()
    for (const d of dives.data ?? []) map.set(siteKey(d.site_name), [...(map.get(siteKey(d.site_name)) ?? []), d])
    return [...map.entries()].map(([key, list]): Site => {
      const rated = list.filter((d) => d.rating)
      return {
        key,
        name: list[0]!.site_name,
        dives: list,
        last: list[0]!,
        maxDepth: Math.max(...list.map((d) => d.max_depth_m)),
        rating: rated.length ? Math.round(rated.reduce((a, d) => a + (d.rating ?? 0), 0) / rated.length) : null,
        country: list.find((d) => d.country_code)?.country_code ?? null,
        location: list.find((d) => d.location)?.location ?? null,
      }
    })
  }, [dives.data])

  const favByKey = new Map((favorites.data ?? []).map((f) => [siteKey(f.site_name), f]))
  const favSites = sites.filter((s) => favByKey.has(s.key))
  const others = sites.filter((s) => !favByKey.has(s.key)).sort((a, b) => b.dives.length - a.dives.length || a.name.localeCompare(b.name, 'fr'))
  // Favoris sans plongée (site noté pour plus tard)
  const orphanFavs = (favorites.data ?? []).filter((f) => !sites.some((s) => s.key === siteKey(f.site_name)))

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        back
        title="Mes sites"
        subtitle={`${sites.length} site${sites.length > 1 ? 's' : ''} plongé${sites.length > 1 ? 's' : ''}`}
        actions={
          <Link to="/map" className="grid size-11 place-items-center rounded-2xl text-slate-600 hover:bg-slate-900/5" aria-label="Carte des sites" title="Carte">
            <MapPin className="size-5" />
          </Link>
        }
      />
      {dives.isPending || favorites.isPending ? (
        <Skeleton className="h-60" />
      ) : dives.isError ? (
        <ErrorState error={dives.error} onRetry={() => dives.refetch()} />
      ) : !sites.length && !orphanFavs.length ? (
        <div className="card">
          <EmptyState icon={<MapPin className="size-7" />} title="Aucun site pour l’instant" description="Vos sites apparaissent ici au fil des plongées. Marquez vos préférés d’une étoile." />
        </div>
      ) : (
        <>
          {(favSites.length > 0 || orphanFavs.length > 0) && (
            <section>
              <SectionTitle>Favoris</SectionTitle>
              <ul className="flex flex-col gap-3">
                {favSites.map((s) => (
                  <SiteCard key={s.key} site={s} favorite={favByKey.get(s.key)!} />
                ))}
                {orphanFavs.map((f) => (
                  <SiteCard key={f.id} site={null} favorite={f} />
                ))}
              </ul>
            </section>
          )}
          {others.length > 0 && (
            <section>
              <SectionTitle>Tous les sites</SectionTitle>
              <ul className="card divide-y divide-slate-100 overflow-hidden">
                {others.map((s) => (
                  <SiteRow key={s.key} site={s} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}

function FavButton({ name, favorite }: { name: string; favorite: FavoriteSite | null }) {
  const toggle = useToggleFavorite()
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={() => toggle.mutate({ siteName: name, favorite }, { onError: (e) => toast.error(errorMessage(e)) })}
      disabled={toggle.isPending}
      aria-pressed={Boolean(favorite)}
      aria-label={favorite ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`}
      className="grid size-10 shrink-0 place-items-center rounded-2xl hover:bg-amber-50"
    >
      <Star className={cn('size-5', favorite ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
    </button>
  )
}

function SiteRow({ site }: { site: Site }) {
  return (
    <li className="flex items-center gap-2 py-1 pr-3 pl-1">
      <FavButton name={site.name} favorite={null} />
      <Link to={`/dives/${site.last.id}`} className="flex min-w-0 flex-1 items-center gap-2 py-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-slate-900">
            {site.country && <span aria-hidden>{countryFlag(site.country)} </span>}
            {site.name}
          </span>
          <span className="block truncate text-xs text-slate-500">
            {site.dives.length} plongée{site.dives.length > 1 ? 's' : ''} · max {formatDepth(site.maxDepth)} · dernière le {formatDate(site.last.started_at)}
          </span>
        </span>
        <StarRatingView value={site.rating} size="compact" className="shrink-0" />
        <ChevronRight className="size-4 shrink-0 text-slate-300" aria-hidden />
      </Link>
    </li>
  )
}

function SiteCard({ site, favorite }: { site: Site | null; favorite: FavoriteSite }) {
  const toast = useToast()
  const save = useSaveFavoriteNotes()
  const [notes, setNotes] = useState(favorite.notes ?? '')
  const [editing, setEditing] = useState(false)
  const name = site?.name ?? favorite.site_name

  return (
    <li className="card p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-bold text-slate-900">
            {site?.country && <span aria-hidden>{countryFlag(site.country)} </span>}
            {name}
          </p>
          <p className="truncate text-xs text-slate-500">
            {site
              ? `${site.location ? `${site.location} · ` : ''}${site.dives.length} plongée${site.dives.length > 1 ? 's' : ''} · max ${formatDepth(site.maxDepth)}`
              : 'Pas encore plongé'}
          </p>
          {site?.rating ? <StarRatingView value={site.rating} className="mt-1" /> : null}
        </div>
        <FavButton name={name} favorite={favorite} />
      </div>
      {editing ? (
        <div className="mt-3 flex flex-col gap-2">
          <Textarea
            aria-label={`Notes sur ${name}`}
            rows={3}
            className="min-h-24"
            maxLength={2000}
            placeholder="Mouillage, meilleure saison, courant, faune, centre conseillé…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            autoFocus
          />
          <button
            type="button"
            onClick={() =>
              save.mutate(
                { id: favorite.id, notes },
                { onSuccess: () => setEditing(false), onError: (e) => toast.error(errorMessage(e)) },
              )
            }
            disabled={save.isPending}
            className="self-end rounded-full bg-ocean-600 px-4 py-2 text-sm font-bold text-white hover:bg-ocean-700 disabled:opacity-50"
          >
            Enregistrer
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="mt-3 flex w-full items-start gap-2 rounded-2xl bg-slate-50 p-3 text-left text-sm hover:bg-slate-100">
          <NotebookPen className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
          <span className={cn('whitespace-pre-line', favorite.notes ? 'text-slate-700' : 'text-slate-400')}>{favorite.notes || 'Ajouter mes notes sur ce site'}</span>
        </button>
      )}
      {site && (
        <Link to={`/dives/${site.last.id}`} className="mt-2 inline-block text-sm font-bold text-ocean-700 hover:underline">
          Dernière plongée le {formatDate(site.last.started_at)} →
        </Link>
      )}
    </li>
  )
}
