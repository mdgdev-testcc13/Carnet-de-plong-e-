import { Link } from 'react-router'
import { ArrowDown, ChartColumn, ChevronRight, Clock, Fish, Hash, Inbox, Map, Medal, Plus, Siren, Stamp, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import { evaluateBadges } from '@/lib/badges'
import { buildAquarium } from '@/lib/species'
import { useDisplayName, usePriorLog } from '@/hooks/useProfile'
import { useIncomingShares } from '@/hooks/useBuddies'
import { NoFlyCard } from '@/components/NoFlyCard'
import { useDiveStats } from '@/hooks/useStats'
import { useDiveLog } from '@/hooks/useDives'
import { useStamps } from '@/hooks/usePassport'
import { useDocuments } from '@/hooks/useDocuments'
import { useSignedUrls } from '@/hooks/useSignedUrls'
import { BUCKETS } from '@/lib/supabase'
import { expiryLabel, expiryStatus } from '@/lib/documents'
import {
  formatDate,
  formatDepth,
  formatHoursDecimal,
  formatRelativeDays,
  splitDuration,
} from '@/lib/format'
import { StatCard } from '@/components/StatCard'
import { DiveListItem } from '@/components/DiveListItem'
import { PassportStamp } from '@/components/PassportStamp'
import { DiverIllustration, WaveDecor } from '@/components/Brand'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SectionTitle } from '@/components/ui/PageHeader'

function greeting() {
  const h = new Date().getHours()
  if (h < 5 || h >= 18) return 'Bonsoir'
  return 'Bonjour'
}

export default function DashboardPage() {
  const name = useDisplayName()
  const stats = useDiveStats()
  const dives = useDiveLog()
  const stamps = useStamps()
  const documents = useDocuments()
  const shares = useIncomingShares()
  const prior = usePriorLog()

  const recent = (dives.data ?? []).slice(0, 4)
  const covers = useSignedUrls(
    BUCKETS.divePhotos,
    recent.map((d) => d.cover_path),
  )
  const lastStamps = (stamps.data ?? []).slice(-3).reverse()
  const alerts = (documents.data ?? [])
    .map((doc) => ({ doc, status: expiryStatus(doc.expires_on) }))
    .filter(({ status }) => status.kind === 'soon' || status.kind === 'expired')

  const s = stats.data
  const extras = useMemo(() => {
    const list = dives.data ?? []
    const badges = evaluateBadges(list, { dives: prior.dives, minutes: prior.minutes })
    return {
      sites: new Set(list.filter((d) => d.latitude !== null).map((d) => d.site_name.toLowerCase())).size,
      countries: new Set(list.map((d) => d.country_code).filter(Boolean)).size,
      species: buildAquarium(list).length,
      badges: `${badges.filter((b) => b.earned).length}/${badges.length}`,
    }
  }, [dives.data, prior.dives, prior.minutes])
  const { hours, minutes } = splitDuration(s?.total_minutes)
  // Carnet vide : aucune plongée saisie dans l'app (l'historique antérieur seul ne compte pas)
  const isEmpty = s && s.logged_dives === 0

  return (
    <div className="flex flex-col gap-7 animate-fade-up">
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium text-slate-500">{greeting()},</p>
          <h1 className="truncate text-[28px] leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl">{name}</h1>
        </div>
        <Link
          to="/emergency"
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-rose-50 px-3.5 text-sm font-extrabold text-rose-700 ring-1 ring-rose-100 transition hover:bg-rose-100"
          aria-label="Urgence : numéros et fiche d’urgence"
        >
          <Siren className="size-5" aria-hidden />
          SOS
        </Link>
      </div>

      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
      ) : (
        <section aria-label="Statistiques" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {/* Carte héros : temps total */}
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-ocean-950 via-ocean-800 to-[#1a6fa8] p-5 text-white shadow-float col-span-2 sm:p-6 lg:col-span-3">
            <WaveDecor />
            <div className="relative flex items-center gap-2 text-sm font-semibold text-ocean-100">
              <span className="grid size-8 place-items-center rounded-xl bg-white/15 backdrop-blur">
                <Clock className="size-4" aria-hidden />
              </span>
              Temps total sous l'eau
            </div>
            {stats.isPending ? (
              <Skeleton className="relative mt-5 h-14 w-48 bg-white/15" />
            ) : (
              <p className="relative mt-4 flex items-baseline gap-1 font-extrabold tracking-tight tabular-nums">
                <span className="text-[56px] leading-none sm:text-7xl">{hours}</span>
                <span className="mr-2 text-2xl text-ocean-200">h</span>
                <span className="text-[40px] leading-none sm:text-5xl">{String(minutes).padStart(2, '0')}</span>
                <span className="text-2xl text-ocean-200">min</span>
              </p>
            )}
            <p className="relative mt-3 text-[15px] text-ocean-100/80">
              {s ? (
                <>
                  soit <strong className="text-white">{formatHoursDecimal(s.total_minutes)}</strong> d'immersion
                </>
              ) : (
                ' '
              )}
            </p>
          </div>

          <StatCard
            icon={<ArrowDown className="size-5" />}
            label="Record de profondeur"
            value={stats.isPending ? <Skeleton className="mt-1 h-8 w-24" /> : formatDepth(s?.max_depth_m)}
            detail={
              s?.record_site_name && s.record_started_at
                ? `${s.record_site_name} · ${formatDate(s.record_started_at)}`
                : 'Votre plus grande profondeur'
            }
            to={s?.record_dive_id ? `/dives/${s.record_dive_id}` : undefined}
            accent="indigo"
          />
          <StatCard
            icon={<Hash className="size-5" />}
            label="Plongées enregistrées"
            value={stats.isPending ? <Skeleton className="mt-1 h-8 w-16" /> : (s?.total_dives ?? 0)}
            detail={
              s && s.prior_dives > 0
                ? `dont ${s.prior_dives} avant ce carnet`
                : s?.last_dive_at
                  ? `Dernière ${formatRelativeDays(s.last_dive_at)}`
                  : 'Aucune pour le moment'
            }
            to="/dives"
            accent="lagoon"
          />
          <StatCard
            icon={<Stamp className="size-5" />}
            label="Tampons au passeport"
            value={stamps.isPending ? <Skeleton className="mt-1 h-8 w-16" /> : (stamps.data?.length ?? 0)}
            detail="Un tampon par plongée"
            to="/passport"
            className="max-lg:hidden"
          />
        </section>
      )}

      {/* Raccourcis */}
      {!isEmpty && (
        <nav aria-label="Raccourcis" className="grid grid-cols-4 gap-2 sm:gap-3">
          <Shortcut to="/map" icon={<Map className="size-5" />} label="Carte" value={`${extras.sites} site${extras.sites > 1 ? 's' : ''}`} />
          <Shortcut to="/stats" icon={<ChartColumn className="size-5" />} label="Stats" value={`${extras.countries} pays`} />
          <Shortcut to="/aquarium" icon={<Fish className="size-5" />} label="Aquarium" value={`${extras.species} esp.`} />
          <Shortcut to="/passport?tab=badges" icon={<Medal className="size-5" />} label="Badges" value={extras.badges} />
        </nav>
      )}

      <NoFlyCard dives={dives.data ?? []} />

      {/* Plongées partagées par les binômes */}
      {(shares.data?.length ?? 0) > 0 && (
        <Link to="/buddies" className="flex items-center gap-3 rounded-3xl border border-ocean-300 bg-ocean-50 p-4 transition hover:bg-ocean-100">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-ocean-600 text-white">
            <Inbox className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ocean-900">
              {shares.data!.length === 1 ? `${shares.data![0]!.snapshot.sharer_name} a partagé une plongée` : `${shares.data!.length} plongées partagées par vos binômes`}
            </p>
            <p className="truncate text-sm text-ocean-800">{shares.data!.map((x) => x.snapshot.site_name).join(' · ')}</p>
          </div>
          <ChevronRight className="size-5 shrink-0 text-ocean-700" aria-hidden />
        </Link>
      )}

      {/* Alertes documents */}
      {alerts.length > 0 && (
        <Link
          to="/documents"
          className="flex items-center gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-4 transition hover:bg-amber-100/70"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-amber-950">
              {alerts.length === 1 ? '1 document à renouveler' : `${alerts.length} documents à renouveler`}
            </p>
            <p className="truncate text-sm text-amber-800">
              {alerts.map(({ doc, status }) => `${doc.title} (${expiryLabel(status).toLowerCase()})`).join(' · ')}
            </p>
          </div>
          <ChevronRight className="size-5 shrink-0 text-amber-700" aria-hidden />
        </Link>
      )}

      {isEmpty ? (
        <div className="card">
          <EmptyState
            illustration={<DiverIllustration />}
            title="Votre carnet attend sa première plongée"
            description="Ajoutez une plongée : vos heures et votre record se calculent tout seuls, et un premier tampon arrive dans votre passeport."
            action={
              <ButtonLink to="/dives/new" size="lg" icon={<Plus className="size-5" />}>
                Enregistrer une plongée
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <div className="grid gap-7 lg:grid-cols-[1.4fr_1fr]">
          <section>
            <SectionTitle
              action={
                <Link to="/dives" className="text-sm font-bold text-ocean-700 hover:underline">
                  Tout voir
                </Link>
              }
            >
              Dernières plongées
            </SectionTitle>
            <div className="-mx-2.5 flex flex-col">
              {dives.isPending
                ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="mx-2.5 my-1.5 h-[76px]" />)
                : recent.map((dive) => <DiveListItem key={dive.id} dive={dive} coverUrl={covers.data?.[dive.cover_path ?? '']} />)}
            </div>
          </section>

          <section>
            <SectionTitle
              action={
                <Link to="/passport" className="text-sm font-bold text-ocean-700 hover:underline">
                  Ouvrir
                </Link>
              }
            >
              Derniers tampons
            </SectionTitle>
            <Link to="/passport" className="passport-paper block rounded-3xl p-4 ring-1 ring-paper-dark transition hover:shadow-card">
              {stamps.isPending ? (
                <Skeleton className="h-28 bg-paper-dark/60" />
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {lastStamps.map((stamp) => (
                    <PassportStamp key={stamp.id} stamp={stamp} texture={false} />
                  ))}
                </div>
              )}
            </Link>
          </section>
        </div>
      )}
    </div>
  )
}

function Shortcut({ to, icon, label, value }: { to: string; icon: React.ReactNode; label: string; value: string }) {
  return (
    <Link to={to} className="card flex flex-col items-center gap-1 px-1 py-3 text-center transition hover:-translate-y-0.5 hover:shadow-lg">
      <span className="grid size-9 place-items-center rounded-xl bg-ocean-50 text-ocean-600">{icon}</span>
      <span className="text-[13px] font-bold text-slate-900">{label}</span>
      <span className="text-[11px] text-slate-500 tabular-nums">{value}</span>
    </Link>
  )
}
