import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { ChevronRight, Fish, Plus, UserRound } from 'lucide-react'
import { useAvatarUrl } from '@/hooks/useAvatar'
import { findClub } from '@/lib/clubs'
import { usePassport, useStamps } from '@/hooks/usePassport'
import { useDiveLog } from '@/hooks/useDives'
import { computeVisas } from '@/lib/visas'
import { evaluateBadges } from '@/lib/badges'
import { VisaStamp } from '@/components/VisaStamp'
import { BadgeSeal } from '@/components/BadgeSeal'
import { useDisplayName, usePriorLog, useProfile } from '@/hooks/useProfile'
import { formatInstant, formatStampDate, padNumber, parseLocalDateTime } from '@/lib/format'
import { STAMP_INKS } from '@/lib/stamps'
import type { PassportStamp as Stamp } from '@/lib/types'
import { PassportStamp } from '@/components/PassportStamp'
import { ButtonLink } from '@/components/ui/Button'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/components/ui/cn'

type SortMode = 'obtained' | 'dive'
type Tab = 'stamps' | 'visas' | 'badges'

export default function PassportPage() {
  const { data: stamps, isPending, isError, error, refetch } = useStamps()
  const { data: passport } = usePassport()
  const { data: profile } = useProfile()
  const name = useDisplayName()
  const { hash } = useLocation()
  const [sort, setSort] = useState<SortMode>('obtained')
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'visas' ? 'visas' : params.get('tab') === 'badges' ? 'badges' : 'stamps'
  const { data: dives } = useDiveLog()
  const visas = useMemo(() => computeVisas(dives ?? []), [dives])
  const prior = usePriorLog()
  const badges = useMemo(() => evaluateBadges(dives ?? [], { dives: prior.dives, minutes: prior.minutes }), [dives, prior.dives, prior.minutes])
  const earnedBadges = badges.filter((b) => b.earned)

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

        <div className="relative mt-7 flex items-start gap-4">
          <PassportPhoto />
          <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-5 gap-y-3 text-sm sm:grid-cols-4">
            <CoverField label="Titulaire" value={name} />
            <CoverField label="Niveau" value={profile?.certification_level || '—'} />
            <CoverField label="N° de passeport" value={passport?.passport_number ?? '—'} mono />
            <CoverField label="Délivré le" value={passport ? formatInstant(passport.issued_at) : '—'} />
          </dl>
        </div>
        {profile?.club && <CoverClub name={profile.club} />}
        <div className="relative mt-6 grid grid-cols-3 border-t border-gold/25 pt-4 text-sm">
          <CoverCount label="Tampons" value={padNumber(count)} />
          <CoverCount label="Visas" value={padNumber(visas.length, 2)} />
          <CoverCount label="Badges" value={`${earnedBadges.length}/${badges.length}`} />
        </div>
      </section>

      {/* Onglets */}
      <div role="tablist" aria-label="Pages du passeport" className="grid grid-cols-3 rounded-2xl bg-slate-200/60 p-1">
        {(
          [
            ['stamps', 'Tampons', count],
            ['visas', 'Visas', visas.length],
            ['badges', 'Badges', earnedBadges.length],
          ] as const
        ).map(([value, label, n]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setParams(value === 'stamps' ? {} : { tab: value }, { replace: true })}
            className={cn(
              'rounded-xl px-2 py-2.5 text-sm font-semibold transition',
              tab === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800',
            )}
          >
            {label} <span className="text-slate-400 tabular-nums">{n}</span>
          </button>
        ))}
      </div>

      {tab === 'visas' && <VisasTab visas={visas} />}
      {tab === 'badges' && <BadgesTab badges={badges} />}

      {tab === 'stamps' && (
      <>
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
      </>
      )}
    </div>
  )
}

function CoverCount({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold tracking-[0.2em] text-gold/60 uppercase">{label}</p>
      <p className="font-stamp text-2xl text-gold tabular-nums">{value}</p>
    </div>
  )
}

function VisasTab({ visas }: { visas: ReturnType<typeof computeVisas> }) {
  if (visas.length === 0) {
    return (
      <section className="passport-paper rounded-[28px] p-8 text-center ring-1 ring-paper-dark">
        <p className="font-stamp text-xl text-[#8a7650]">AUCUN VISA POUR L'INSTANT</p>
        <p className="mx-auto mt-3 max-w-sm text-[15px] text-[#5b4a2a]">
          Renseignez le pays de vos plongées : chaque nouveau pays appose un visa d'entrée sur ces pages.
        </p>
      </section>
    )
  }
  return (
    <section className="passport-paper rounded-[28px] p-4 ring-1 ring-paper-dark sm:p-8">
      <p className="mb-4 font-stamp text-sm text-[#8a7650]">VISAS · {visas.length} PAYS</p>
      <ol className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {visas.map((v) => (
          <li key={v.code}>
            <Link to={`/dives/${v.firstDiveId}`} className="block rounded-3xl p-1 transition hover:bg-white/40">
              <VisaStamp visa={v} />
              <p className="mt-2 truncate px-2 text-center text-xs text-[#8a7650]">{v.sites.slice(0, 3).join(' · ')}{v.sites.length > 3 ? '…' : ''}</p>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}

function BadgesTab({ badges }: { badges: ReturnType<typeof evaluateBadges> }) {
  const earned = badges.filter((b) => b.earned)
  const locked = badges.filter((b) => !b.earned).sort((a, b) => b.progress - a.progress)
  return (
    <div className="flex flex-col gap-5">
      <section className="card p-5">
        <p className="mb-4 text-sm font-bold text-slate-700">
          Obtenus · {earned.length}/{badges.length}
        </p>
        {earned.length ? (
          <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
            {earned.map((b) => (
              <li key={b.badge.id}>
                {b.earnedDiveId ? (
                  <Link to={`/dives/${b.earnedDiveId}`} className="block">
                    <BadgeSeal state={b} />
                  </Link>
                ) : (
                  <BadgeSeal state={b} />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Votre premier badge arrive avec votre première plongée.</p>
        )}
      </section>
      <section className="card p-5">
        <p className="mb-4 text-sm font-bold text-slate-700">À débloquer</p>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
          {locked.map((b) => (
            <li key={b.badge.id}>
              <BadgeSeal state={b} />
            </li>
          ))}
        </ul>
      </section>
      <Link to="/aquarium" className="card flex items-center gap-3 p-4 transition hover:bg-slate-50">
        <span className="grid size-10 place-items-center rounded-2xl bg-teal-50 text-teal-600">
          <Fish className="size-5" aria-hidden />
        </span>
        <span className="flex-1 font-semibold">Mon aquarium : la faune observée</span>
        <ChevronRight className="size-5 text-slate-300" aria-hidden />
      </Link>
    </div>
  )
}

/** Club du titulaire ; le logo n'apparaît que pour un club connu */
function CoverClub({ name }: { name: string }) {
  const club = findClub(name)
  return (
    <div className="relative mt-4 flex items-center gap-3">
      {club && <img src={club.logo} alt={`Logo ${club.name}`} className="size-12 shrink-0 rounded-xl bg-paper object-contain p-0.5" draggable={false} />}
      <div className="min-w-0">
        <p className="text-[10px] font-bold tracking-[0.2em] text-gold/60 uppercase">Club</p>
        <p className="truncate text-[15px] text-gold">{club ? club.name : name}</p>
        {club && <p className="truncate text-xs text-gold/70">{club.fullName}</p>}
      </div>
    </div>
  )
}

/** Photo d'identité du passeport = photo de profil */
function PassportPhoto() {
  const { path, url } = useAvatarUrl()
  return (
    <Link
      to="/profile"
      className="block h-[92px] w-[72px] shrink-0 overflow-hidden rounded-lg bg-white/5 ring-1 ring-gold/50"
      aria-label={path ? 'Photo du titulaire (modifier dans le profil)' : 'Ajouter une photo dans le profil'}
    >
      {path && url ? (
        <img src={url} alt="" className="h-full w-full object-cover saturate-[.85]" draggable={false} />
      ) : (
        <span className="flex h-full flex-col items-center justify-center gap-1 text-gold/50">
          <UserRound className="size-8" aria-hidden />
          <span className="text-[9px] font-bold tracking-widest uppercase">Photo</span>
        </span>
      )}
    </Link>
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
