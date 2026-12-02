import { useCallback, useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { MapPinOff, Plus } from 'lucide-react'
import { useDiveLog } from '@/hooks/useDives'
import { countryFlag, countryName } from '@/lib/countries'
import { formatDepth, formatShortDate } from '@/lib/format'
import { SiteMap, type MapSite } from '@/components/SiteMap'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'

export default function MapPage() {
  const navigate = useNavigate()
  const { data, isPending, isError, error, refetch } = useDiveLog()
  const dives = useMemo(() => data ?? [], [data])

  const { sites, withoutGps, countries } = useMemo(() => {
    const map = new Map<string, MapSite>()
    let withoutGps = 0
    for (const d of dives) {
      if (d.latitude === null || d.longitude === null) {
        withoutGps++
        continue
      }
      // Même site = même nom et coordonnées proches (~100 m)
      const key = `${d.site_name.toLowerCase()}|${d.latitude.toFixed(3)}|${d.longitude.toFixed(3)}`
      const s = map.get(key)
      if (s) {
        s.count++
        s.maxDepth = Math.max(s.maxDepth, d.max_depth_m)
        if (d.started_at > s.lastDate) {
          s.lastDate = d.started_at
          s.href = `/dives/${d.id}`
        }
      } else {
        map.set(key, { key, name: d.site_name, lat: d.latitude, lng: d.longitude, count: 1, lastDate: d.started_at, href: `/dives/${d.id}`, maxDepth: d.max_depth_m })
      }
    }
    const countries = [...new Set(dives.map((d) => d.country_code).filter(Boolean))] as string[]
    return { sites: [...map.values()].sort((a, b) => b.count - a.count), withoutGps, countries }
  }, [dives])

  const open = useCallback((href: string) => navigate(href), [navigate])

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        back="/dives"
        title="Carte des sites"
        subtitle={isPending ? ' ' : `${sites.length} site${sites.length > 1 ? 's' : ''} · ${countries.length} pays`}
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <Skeleton className="h-[55dvh] rounded-3xl" />
      ) : dives.length === 0 ? (
        <div className="card">
          <EmptyState
            title="Aucune plongée à placer"
            description="Ajoutez une plongée avec ses coordonnées GPS (bouton « ma position ») pour la voir apparaître sur la carte."
            action={<ButtonLink to="/dives/new" icon={<Plus className="size-5" />}>Ajouter une plongée</ButtonLink>}
          />
        </div>
      ) : (
        <>
          <div className="card overflow-hidden p-0">
            <SiteMap sites={sites} onOpen={open} className="h-[55dvh] min-h-80 w-full" />
          </div>

          {withoutGps > 0 && (
            <p className="flex items-center gap-2 rounded-2xl bg-white/70 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
              <MapPinOff className="size-4 shrink-0 text-slate-400" aria-hidden />
              {withoutGps} plongée{withoutGps > 1 ? 's' : ''} sans coordonnées GPS : ajoutez-les depuis « Modifier » pour les voir ici.
            </p>
          )}

          {countries.length > 0 && (
            <section>
              <SectionTitle>Pays</SectionTitle>
              <div className="flex flex-wrap gap-2">
                {countries.map((c) => (
                  <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200">
                    <span aria-hidden>{countryFlag(c)}</span>
                    {countryName(c)}
                  </span>
                ))}
              </div>
            </section>
          )}

          {sites.length > 0 && (
            <section>
              <SectionTitle>Sites</SectionTitle>
              <ul className="card divide-y divide-slate-100 overflow-hidden">
                {sites.map((s) => (
                  <li key={s.key}>
                    <Link to={s.href} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-slate-900">{s.name}</span>
                        <span className="text-[13px] text-slate-500">Dernière : {formatShortDate(s.lastDate)} · max {formatDepth(s.maxDepth)}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-ocean-50 px-2.5 py-1 text-xs font-bold text-ocean-700 tabular-nums">
                        {s.count} plongée{s.count > 1 ? 's' : ''}
                      </span>
                    </Link>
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
