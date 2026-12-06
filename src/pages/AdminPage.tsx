import type { ReactNode } from 'react'
import { Activity, Clock, Database, RefreshCw, ShieldCheck, UserPlus, Waves } from 'lucide-react'
import { useAdminStats, useIsAdmin } from '@/hooks/useAdmin'
import { countryFlag, countryName } from '@/lib/countries'
import { formatDuration, formatFileSize, plural } from '@/lib/format'
import type { AdminStats, MonthCount } from '@/lib/types'
import { BUCKETS } from '@/lib/supabase'
import { ColumnChart } from '@/components/charts/ColumnChart'
import { BarList } from '@/components/charts/BarList'
import { StatCard } from '@/components/StatCard'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { cn } from '@/components/ui/cn'

/** Limites de l'offre gratuite Supabase */
const FREE_DATABASE_BYTES = 500 * 1024 * 1024
const FREE_FILES_BYTES = 1024 * 1024 * 1024

const BUCKET_LABELS: Record<string, string> = {
  [BUCKETS.divePhotos]: 'Photos de plongée',
  [BUCKETS.documents]: 'Documents',
}

const monthShort = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const monthLong = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const stampTime = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

function monthColumns(months: MonthCount[]) {
  return months.map((m) => {
    const [y, mo] = m.month.split('-').map(Number)
    const date = new Date(y!, mo! - 1, 1)
    return { key: m.month, label: monthShort.format(date).replace('.', ''), value: m.count, detail: monthLong.format(date) }
  })
}

export default function AdminPage() {
  const admin = useIsAdmin()
  const isAdmin = admin.data === true
  const stats = useAdminStats(isAdmin)

  if (admin.isPending) return <Skeleton className="h-96 rounded-3xl" />
  if (!isAdmin)
    return (
      <div className="card">
        <EmptyState
          icon={<ShieldCheck className="size-7" />}
          title="Page réservée"
          description="Ces statistiques ne sont visibles que par l’administrateur du site."
        />
      </div>
    )

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        back
        title="Statistiques du site"
        subtitle="Visible uniquement par vous · chiffres globaux et anonymes"
        actions={
          <button
            type="button"
            onClick={() => void stats.refetch()}
            disabled={stats.isFetching}
            className="grid size-11 place-items-center rounded-2xl text-slate-600 transition hover:bg-slate-900/5 disabled:opacity-60"
            aria-label="Actualiser"
            title="Actualiser"
          >
            <RefreshCw className={cn('size-5', stats.isFetching && 'animate-spin')} />
          </button>
        }
      />
      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
      ) : stats.isPending ? (
        <Skeleton className="h-96 rounded-3xl" />
      ) : (
        <Dashboard s={stats.data} />
      )}
    </div>
  )
}

function Dashboard({ s }: { s: AdminStats }) {
  const fileBytes = s.storage.buckets.reduce((sum, b) => sum + b.bytes, 0)
  const fileCount = s.storage.buckets.reduce((sum, b) => sum + b.count, 0)
  const usage: { label: string; value: number }[] = [
    { label: 'Photos de plongée', value: s.usage.photos },
    { label: 'Documents dans le coffre-fort', value: s.usage.documents },
    { label: 'Équipements suivis', value: s.usage.gear },
    { label: 'Objectifs de formation', value: s.usage.skills },
    { label: 'Validations signées par un moniteur', value: s.usage.validations_signed },
    { label: 'Sites favoris', value: s.usage.favorites },
    { label: 'Fiches d’urgence remplies', value: s.usage.emergency_cards },
    { label: 'Binômes liés', value: s.usage.buddy_links },
    { label: 'Plongées partagées et acceptées', value: s.usage.shares_accepted },
    { label: 'Profils importés d’un ordinateur', value: s.usage.computer_profiles },
    { label: 'Plongées déclarées « avant le carnet »', value: s.dives.prior },
  ]

  return (
    <>
      <section aria-label="Chiffres clés" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={<UserPlus className="size-5" />}
          label="Comptes créés"
          value={s.users.total}
          detail={s.users.new_7d ? `+${s.users.new_7d} cette semaine` : 'Aucun cette semaine'}
        />
        <StatCard
          icon={<Activity className="size-5" />}
          accent="lagoon"
          label="Actifs sur 30 jours"
          value={s.users.active_30d}
          detail={`${plural(s.users.active_7d, 'connecté')} cette semaine`}
        />
        <StatCard
          icon={<Waves className="size-5" />}
          accent="indigo"
          label="Plongées enregistrées"
          value={s.dives.total}
          detail={`par ${plural(s.users.with_dives, 'plongeur')}`}
        />
        <StatCard
          icon={<Clock className="size-5" />}
          label="Temps sous l'eau"
          value={formatDuration(s.dives.minutes)}
          detail="toutes plongées enregistrées"
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Inscriptions par mois" subtitle={`${plural(s.users.confirmed, 'adresse confirmée', 'adresses confirmées')} sur ${s.users.total}`}>
          <ColumnChart data={monthColumns(s.signups_by_month)} valueLabel="Inscriptions" />
        </ChartCard>
        <ChartCard title="Plongées enregistrées par mois" subtitle="Date de saisie dans l’appli">
          <ColumnChart data={monthColumns(s.dives_by_month)} valueLabel="Plongées" />
        </ChartCard>
      </div>

      <section className="card p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[17px] font-bold text-slate-900">
          <Database className="size-5 text-ocean-600" aria-hidden /> Espace utilisé
        </h2>
        <p className="mt-0.5 text-[13px] text-slate-500">Par rapport aux limites de l’offre gratuite de Supabase.</p>
        <div className="mt-4 flex flex-col gap-4">
          <Meter label="Base de données" used={s.storage.database_bytes} limit={FREE_DATABASE_BYTES} />
          <Meter
            label="Fichiers"
            used={fileBytes}
            limit={FREE_FILES_BYTES}
            detail={
              s.storage.buckets.length
                ? s.storage.buckets
                    .map((b) => `${BUCKET_LABELS[b.bucket] ?? b.bucket} : ${plural(b.count, 'fichier')}, ${formatFileSize(b.bytes) || '0 o'}`)
                    .join(' · ')
                : 'Aucun fichier'
            }
          />
        </div>
        <p className="mt-3 text-xs text-slate-400">
          {plural(fileCount, 'fichier')} au total. Le trafic mensuel (5 Go) se suit dans Supabase › Usage.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Niveaux des plongeurs">
          <BarList
            data={s.levels.map((l) => ({ key: l.label || '—', label: l.label || 'Inconnu', value: l.count }))}
          />
        </ChartCard>
        <ChartCard title="Pays les plus plongés">
          {s.countries.length ? (
            <BarList
              data={s.countries.map((c) => ({ key: c.code, label: `${countryFlag(c.code)} ${countryName(c.code)}`, value: c.count }))}
            />
          ) : (
            <p className="text-sm text-slate-500">Aucun pays renseigné pour l’instant.</p>
          )}
        </ChartCard>
      </div>

      <section>
        <SectionTitle>Fonctions utilisées</SectionTitle>
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {usage.map((u) => (
            <li key={u.label} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-[15px] text-slate-700">{u.label}</span>
              <span className={cn('text-[15px] font-bold tabular-nums', u.value ? 'text-slate-900' : 'text-slate-400')}>{u.value}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-slate-400">
        Chiffres calculés par la base à la demande (le {stampTime.format(new Date(s.generated_at))}). Aucune adresse e-mail ni aucun contenu de carnet n’est
        transmis à cette page. Le détail des comptes se consulte dans Supabase › Authentication › Users.
      </p>
    </>
  )
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="text-[17px] font-bold text-slate-900">{title}</h2>
      {subtitle && <p className="mt-0.5 text-[13px] text-slate-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Meter({ label, used, limit, detail }: { label: string; used: number; limit: number; detail?: string }) {
  const ratio = Math.min(1, used / limit)
  const pct = ratio * 100
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="text-slate-500 tabular-nums">
          <strong className="text-slate-900">{formatFileSize(used) || '0 o'}</strong> / {formatFileSize(limit)}
        </span>
      </div>
      <div
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
        aria-valuetext={`${pct < 1 && used > 0 ? 'moins de 1' : Math.round(pct)} %`}
      >
        <div
          className={cn('h-full rounded-full', pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-ocean-600')}
          style={{ width: `${pct}%`, minWidth: used > 0 ? 6 : 0 }}
        />
      </div>
      {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
    </div>
  )
}
