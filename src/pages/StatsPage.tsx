import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useDiveLog } from '@/hooks/useDives'
import { airConsumption } from '@/lib/consumption'
import { formatDepth, formatDuration, formatNumber, formatShortDate, parseLocalDateTime } from '@/lib/format'
import { TECH, techTags } from '@/lib/technical-fields'
import { buildAquarium } from '@/lib/species'
import { ColumnChart } from '@/components/charts/ColumnChart'
import { LineChart } from '@/components/charts/LineChart'
import { BarList } from '@/components/charts/BarList'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePriorLog } from '@/hooks/useProfile'
import { cn } from '@/components/ui/cn'
import type { DiveEntry } from '@/lib/types'

type Period = '12m' | 'year' | 'all'

const PERIODS: { id: Period; label: string }[] = [
  { id: '12m', label: '12 derniers mois' },
  { id: 'year', label: 'Cette année' },
  { id: 'all', label: 'Tout' },
]

const ZONES = [
  { key: 'z6', label: '0 – 6 m', max: 6 },
  { key: 'z12', label: '6 – 12 m', max: 12 },
  { key: 'z20', label: '12 – 20 m', max: 20 },
  { key: 'z40', label: '20 – 40 m', max: 40 },
  { key: 'z60', label: '+ 40 m', max: Infinity },
]

const monthShort = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const monthLong = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

function filterPeriod(dives: DiveEntry[], period: Period, now = new Date()) {
  if (period === 'all') return dives
  const from =
    period === 'year' ? new Date(now.getFullYear(), 0, 1) : new Date(now.getFullYear(), now.getMonth() - 11, 1)
  return dives.filter((d) => parseLocalDateTime(d.started_at) >= from)
}

/** Mois couverts par la période (au plus 24 colonnes, sinon par année) */
function monthBuckets(dives: DiveEntry[], period: Period, now = new Date()) {
  const start =
    period === '12m'
      ? new Date(now.getFullYear(), now.getMonth() - 11, 1)
      : period === 'year'
        ? new Date(now.getFullYear(), 0, 1)
        : dives.length
          ? (() => {
              const first = parseLocalDateTime(dives[dives.length - 1]!.started_at)
              return new Date(first.getFullYear(), first.getMonth(), 1)
            })()
          : new Date(now.getFullYear(), now.getMonth(), 1)
  const months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() + 1
  if (months > 24) {
    // Par année
    const years = new Map<number, number>()
    for (let y = start.getFullYear(); y <= now.getFullYear(); y++) years.set(y, 0)
    for (const d of dives) {
      const y = parseLocalDateTime(d.started_at).getFullYear()
      years.set(y, (years.get(y) ?? 0) + 1)
    }
    return { unit: 'year' as const, data: [...years.entries()].map(([y, v]) => ({ key: String(y), label: String(y), value: v, detail: `Année ${y}` })) }
  }
  const data = Array.from({ length: months }, (_, i) => {
    const m = new Date(start.getFullYear(), start.getMonth() + i, 1)
    return { key: `${m.getFullYear()}-${m.getMonth()}`, label: monthShort.format(m).replace('.', ''), value: 0, detail: monthLong.format(m), date: m }
  })
  for (const d of dives) {
    const date = parseLocalDateTime(d.started_at)
    const idx = (date.getFullYear() - start.getFullYear()) * 12 + date.getMonth() - start.getMonth()
    if (data[idx]) data[idx]!.value++
  }
  return { unit: 'month' as const, data }
}

export default function StatsPage() {
  const { data, isPending, isError, error, refetch } = useDiveLog()
  const [period, setPeriod] = useState<Period>('12m')
  const dives = useMemo(() => filterPeriod(data ?? [], period), [data, period])

  const s = useMemo(() => {
    const n = dives.length
    const minutes = dives.reduce((a, d) => a + d.duration_min, 0)
    const sac = [...dives]
      .reverse()
      .map((d) => ({ d, c: airConsumption(d) }))
      .filter((x): x is { d: DiveEntry; c: NonNullable<ReturnType<typeof airConsumption>> } => x.c !== null)
    const zones = ZONES.map((z, i) => ({
      key: z.key,
      label: z.label,
      value: dives.filter((d) => d.max_depth_m <= z.max && (i === 0 || d.max_depth_m > ZONES[i - 1]!.max)).length,
    }))
    const typeCounts = new Map<string, number>()
    for (const d of dives) for (const t of techTags(d.technical, TECH.diveType)) typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1)
    const sites = new Map<string, { name: string; count: number; lastId: string }>()
    for (const d of dives) {
      const k = d.site_name.toLowerCase()
      const e = sites.get(k)
      if (e) e.count++
      else sites.set(k, { name: d.site_name, count: 1, lastId: d.id })
    }
    return {
      n,
      minutes,
      avgDepth: n ? dives.reduce((a, d) => a + d.max_depth_m, 0) / n : null,
      avgDuration: n ? minutes / n : null,
      sac,
      avgSac: sac.length ? sac.reduce((a, x) => a + x.c.litersPerMin, 0) / sac.length : null,
      zones,
      types: [...typeCounts.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ key: label, label, value })),
      sites: [...sites.values()].sort((a, b) => b.count - a.count).slice(0, 5),
      countries: new Set(dives.map((d) => d.country_code).filter(Boolean)).size,
      species: buildAquarium(dives).length,
    }
  }, [dives])

  const months = useMemo(() => monthBuckets(dives, period), [dives, period])
  const prior = usePriorLog()

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        back
        title="Statistiques"
        subtitle={
          prior.dives > 0 || prior.minutes > 0
            ? `Plongées du carnet numérique. Historique antérieur : ${prior.dives} plongées, ${formatDuration(prior.minutes)} (inclus dans les totaux de l’accueil).`
            : 'Calculées automatiquement à partir du carnet.'
        }
      />

      {/* Filtre de période : une ligne, au-dessus de tout ce qu'il concerne */}
      <div role="radiogroup" aria-label="Période" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={period === p.id}
            onClick={() => setPeriod(p.id)}
            className={cn(
              'shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition',
              period === p.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <Skeleton className="h-96 rounded-3xl" />
      ) : s.n === 0 ? (
        <div className="card">
          <EmptyState title="Pas encore de données" description="Aucune plongée sur cette période." />
        </div>
      ) : (
        <>
          <section aria-label="Chiffres clés" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <Tile label="Plongées" value={String(s.n)} />
            <Tile label="Temps sous l'eau" value={formatDuration(s.minutes)} />
            <Tile label="Profondeur max moyenne" value={formatDepth(s.avgDepth)} />
            <Tile label="Durée moyenne" value={s.avgDuration ? `${Math.round(s.avgDuration)} min` : '—'} />
            <Tile label="Consommation moyenne" value={s.avgSac ? `${formatNumber(s.avgSac)} L/min` : '—'} hint={s.avgSac ? 'ramenée à la surface' : 'pressions + bouteille requises'} />
            <Tile label="Pays" value={String(s.countries)} />
            <Tile label="Espèces observées" value={String(s.species)} />
          </section>

          <ChartCard title={months.unit === 'year' ? 'Plongées par année' : 'Plongées par mois'}>
            <ColumnChart data={months.data} valueLabel="Plongées" labelEvery={months.data.length > 12 ? 2 : 1} />
          </ChartCard>

          <div className="grid gap-5 lg:grid-cols-2">
            <ChartCard title="Profondeur maximale atteinte" subtitle="Nombre de plongées par zone">
              <BarList data={s.zones} />
            </ChartCard>
            {s.types.length > 0 && (
              <ChartCard title="Types de plongée">
                <BarList data={s.types.slice(0, 6)} />
              </ChartCard>
            )}
          </div>

          <ChartCard
            title="Consommation d'air"
            subtitle={
              s.sac.length
                ? 'L/min ramenés à la surface, plongée par plongée. Plus c’est bas, plus vous êtes économe.'
                : undefined
            }
          >
            {s.sac.length >= 2 ? (
              <LineChart
                data={s.sac.slice(-20).map(({ d, c }) => ({
                  key: d.id,
                  label: formatShortDate(d.started_at),
                  value: c.litersPerMin,
                  detail: `${d.site_name} · ${formatShortDate(d.started_at)}${c.estimated ? ' (estimée)' : ''}`,
                }))}
                valueLabel="Consommation (L/min)"
                format={(v) => `${formatNumber(v)} L/min`}
              />
            ) : (
              <p className="text-sm text-slate-500">
                Renseignez la <strong>bouteille</strong> et les <strong>pressions de début et de fin</strong> sur au moins deux plongées pour
                suivre votre consommation. La profondeur moyenne (fournie par un ordinateur) affine le calcul.
              </p>
            )}
          </ChartCard>

          <ChartCard title="Sites les plus plongés">
            <ol className="divide-y divide-slate-100">
              {s.sites.map((site, i) => (
                <li key={site.name}>
                  <Link to={`/dives/${site.lastId}`} className="flex items-center gap-3 py-2.5 hover:text-ocean-700">
                    <span className="w-5 text-sm font-bold text-slate-400 tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{site.name}</span>
                    <span className="text-sm text-slate-500 tabular-nums">{site.count}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </ChartCard>
        </>
      )}
    </div>
  )
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-[13px] font-semibold text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p>}
    </div>
  )
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="text-[17px] font-bold text-slate-900">{title}</h2>
      {subtitle && <p className="mt-0.5 text-[13px] text-slate-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}
