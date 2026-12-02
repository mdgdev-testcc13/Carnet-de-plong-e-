import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Plus } from 'lucide-react'
import { usePassport, useStamps } from '@/hooks/usePassport'
import { useDisplayName, useProfile } from '@/hooks/useProfile'
import { formatInstant, formatStampDate, padNumber, parseLocalDateTime } from '@/lib/format'
import { STAMP_INKS } from '@/lib/stamps'
import type { PassportStamp as Stamp } from '@/lib/types'
import { PassportStamp } from '@/components/PassportStamp'
import { ButtonLink } from '@/components/ui/Button'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/components/ui/cn'

type SortMode = 'obtained' | 'dive'

export default function PassportPage() {
  const { data: stamps, isPending, isError, error, refetch } = useStamps()
  const { data: passport } = usePassport()
  const { data: profile } = useProfile()
  const name = useDisplayName()
  const { hash } = useLocation()
  const [sort, setSort] = useState<SortMode>('obtained')

  const pages = useMemo(() => {
    const list = [...(stamps ?? [])]
    if (sort === 'dive') list.sort((a, b) => a.dive_started_at.localeCompare(b.dive_started_at) || a.stamp_number - b.stamp_number)
    // Une page par année de plongée
    const byYear = new Map<number, Stamp[]>()
    for (const s of list) {
      const year = parseLocalDateTime(s.dive_started_at).getFullYear()
      const key = sort === 'dive' ? year : 0
      byYear.set(key, [...(byYear.get(key) ?? []), s])
    }
    return [...byYear.entries()]
  }, [stamps, sort])

  // Défilement vers un tampon précis (lien depuis la fiche de plongée)
  useEffect(() => {
    if (!hash || isPending) return
    const el = document.getElementById(hash.slice(1))
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.add('ring-4', 'ring-lagoon-400/60')
    const t = setTimeout(() => el.classList.remove('ring-4', 'ring-lagoon-400/60'), 2200)
    return () => clearTimeout(t)
  }, [hash, isPending])

  const count = stamps?.length ?? 0

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader title="Passeport" subtitle="Un tampon pour chaque plongée enregistrée." />

      {/* Couverture */}
      <section className="passport-cover relative overflow-hidden rounded-[28px] p-6 text-gold shadow-float sm:p-8">
        <div className="pointer-events-none absolute inset-3 rounded-[20px] border border-gold/30" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.3em] text-gold/80 uppercase">République des profondeurs</p>
            <h2 className="mt-2 font-stamp text-3xl tracking-wide text-gold sm:text-4xl">PASSEPORT</h2>
            <p className="font-stamp text-lg tracking-[0.2em] text-gold/90">DE PLONGÉE</p>
          </div>
          <CoverEmblem />
        </div>

        <dl className="relative mt-8 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          <CoverField label="Titulaire" value={name} />
          <CoverField label="Niveau" value={profile?.certification_level || '—'} />
          <CoverField label="N° de passeport" value={passport?.passport_number ?? '—'} mono />
          <CoverField label="Délivré le" value={passport ? formatInstant(passport.issued_at) : '—'} />
        </dl>
        <div className="relative mt-6 flex items-center justify-between border-t border-gold/25 pt-4 text-sm">
          <span className="text-gold/80">Tampons</span>
          <span className="font-stamp text-2xl text-gold tabular-nums">{padNumber(count)}</span>
        </div>
      </section>

      {/* Tri */}
      {count > 1 && (
        <div className="flex items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Ordre des tampons" className="inline-flex rounded-2xl bg-slate-200/60 p-1">
            {(
              [
                ['obtained', "Ordre d'obtention"],
                ['dive', 'Date de plongée'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={sort === value}
                onClick={() => setSort(value)}
                className={cn(
                  'rounded-xl px-3.5 py-2 text-sm font-semibold transition',
                  sort === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <Skeleton className="h-80 bg-paper-dark/50" />
      ) : count === 0 ? (
        <section className="passport-paper rounded-[28px] p-8 text-center ring-1 ring-paper-dark">
          <div className="mx-auto grid size-36 place-items-center rounded-full border-4 border-dashed border-[#c9b88f] font-stamp text-[#a8956a]">
            VOTRE
            <br />
            PREMIER
            <br />
            TAMPON
          </div>
          <p className="mx-auto mt-6 max-w-sm text-[15px] text-[#5b4a2a]">
            Les pages de votre passeport sont encore vierges. Chaque plongée enregistrée y appose automatiquement un tampon daté.
          </p>
          <ButtonLink to="/dives/new" className="mt-6" icon={<Plus className="size-5" />}>
            Enregistrer une plongée
          </ButtonLink>
        </section>
      ) : (
        pages.map(([year, list], pageIndex) => (
          <section
            key={year}
            aria-label={sort === 'dive' ? `Année ${year}` : 'Tampons'}
            className="passport-paper relative rounded-[28px] p-4 pt-12 ring-1 ring-paper-dark sm:p-8 sm:pt-14"
          >
            <div className="absolute inset-x-5 top-4 flex items-center justify-between font-stamp text-sm text-[#8a7650] sm:inset-x-8 sm:top-5">
              <span>{sort === 'dive' ? year : 'VISAS · IMMERSIONS'}</span>
              <span>
                PAGE {pageIndex + 1} · {list.length} tampon{list.length > 1 ? 's' : ''}
              </span>
            </div>
            <ol className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
              {list.map((stamp, i) => (
                <li key={stamp.id}>
                  <Link
                    id={`stamp-${stamp.id}`}
                    to={`/dives/${stamp.dive_id}`}
                    className="group block rounded-3xl p-1.5 transition hover:bg-white/40 focus-visible:bg-white/40"
                    style={{ transform: `translateY(${(i % 3) * 3 - 3}px)` }}
                  >
                    <PassportStamp stamp={stamp} className="transition group-hover:scale-[1.04]" />
                    <p className="mt-1 truncate text-center text-[11px] font-semibold text-[#8a7650]">
                      {formatStampDate(stamp.dive_started_at)}
                    </p>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))
      )}

      {count > 0 && (
        <section aria-label="Légende des encres" className="flex flex-wrap gap-x-4 gap-y-2 px-1">
          {Object.entries(STAMP_INKS).map(([key, ink]) => (
            <span key={key} className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <span className="size-3 rounded-full" style={{ backgroundColor: ink.color }} />
              {ink.range}
            </span>
          ))}
        </section>
      )}
    </div>
  )
}

function CoverField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-bold tracking-[0.2em] text-gold/60 uppercase">{label}</dt>
      <dd className={cn('truncate text-[15px] text-gold', mono && 'font-stamp')}>{value}</dd>
    </div>
  )
}

/** Emblème doré : rose des vents + vague */
function CoverEmblem() {
  return (
    <svg viewBox="0 0 80 80" className="size-16 shrink-0 text-gold sm:size-20" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="40" cy="40" r="36" />
        <circle cx="40" cy="40" r="30" strokeDasharray="2 3" />
        <path d="M40 8 L45 40 L40 72 L35 40 Z" fill="currentColor" fillOpacity=".25" />
        <path d="M8 40 L40 35 L72 40 L40 45 Z" fill="currentColor" fillOpacity=".15" />
        <path d="M22 50c4 0 4-3 9-3s5 3 9 3 5-3 9-3 5 3 9 3" strokeLinecap="round" />
      </g>
      <circle cx="40" cy="40" r="3" fill="currentColor" />
    </svg>
  )
}
