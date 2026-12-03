import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  Activity,
  Wind,
  ArrowDown,
  ArrowLeft,
  Building2,
  Camera,
  Clock,
  ExternalLink,
  MapPin,
  NotebookPen,
  Pencil,
  Star,
  Timer,
  Trash2,
  Users,
} from 'lucide-react'
import { useDeleteDive, useDive, useDivePhotos, useDiveProfile, useDiveStamp } from '@/hooks/useDives'
import { airConsumption } from '@/lib/consumption'
import { countryFlag, countryName } from '@/lib/countries'
import { speciesEmoji } from '@/lib/species'
import { formatNumber } from '@/lib/format'
import { ProfileChart } from '@/components/charts/ProfileChart'
import { ValidationSection } from '@/components/ValidationSection'
import { DiveInsights } from '@/components/DiveInsights'
import { ShareDiveSection } from '@/components/ShareDiveSection'
import { StarRatingView } from '@/components/StarRating'
import { useFavorite, useToggleFavorite } from '@/hooks/useFavorites'
import { findClub } from '@/lib/clubs'
import { useSignedUrls } from '@/hooks/useSignedUrls'
import { BUCKETS } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { formatDepth, formatDuration, formatInstant, formatLongDate, formatTime, padNumber } from '@/lib/format'
import {
  TECHNICAL_FIELDS,
  TECHNICAL_FIELD_BY_KEY,
  UNKNOWN_FIELD_ICON,
  formatTechnicalValue,
  technicalLabel,
} from '@/lib/technical-fields'
import type { DiveEntry } from '@/lib/types'
import { PassportStamp } from '@/components/PassportStamp'
import { PhotoGallery } from '@/components/PhotoGallery'
import { WaveDecor } from '@/components/Brand'
import { FadeImage } from '@/components/SignedImage'
import { ButtonLink } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState, FullPageSpinner, Skeleton } from '@/components/ui/Feedback'
import { SectionTitle } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'

export default function DiveDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { data: dive, isPending } = useDive(id)
  const photos = useDivePhotos(id)
  const profile = useDiveProfile(id)
  const stamp = useDiveStamp(id)
  const deleteDive = useDeleteDive()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const favorite = useFavorite(dive?.site_name)
  const toggleFavorite = useToggleFavorite()

  const photoUrls = useSignedUrls(
    BUCKETS.divePhotos,
    (photos.data ?? []).map((p) => p.storage_path),
  )

  if (isPending) return <FullPageSpinner />
  if (!dive) {
    return (
      <EmptyState
        title="Plongée introuvable"
        description="Elle a peut-être été supprimée."
        action={<ButtonLink to="/dives" variant="secondary">Retour au carnet</ButtonLink>}
      />
    )
  }

  const sac = airConsumption(dive)
  const cover = photos.data?.[0]
  const coverUrl = cover ? photoUrls.data?.[cover.storage_path] : undefined

  async function onDelete() {
    try {
      await deleteDive.mutateAsync(dive!.id)
      toast.success('Plongée supprimée.')
      navigate('/dives', { replace: true })
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <article className="flex flex-col gap-5 animate-fade-up">
      {/* En-tête visuel */}
      <header className="relative -mx-4 -mt-3 overflow-hidden text-white sm:mx-0 sm:mt-0 sm:rounded-[28px]">
        {cover ? (
          <>
            <div className="absolute inset-0">
              <FadeImage src={coverUrl} className="h-full w-full" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-ocean-950 via-ocean-950/50 to-ocean-950/10" />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-ocean-950 via-ocean-800 to-[#1a6fa8]">
            <WaveDecor />
          </div>
        )}
        <div className="relative flex min-h-64 flex-col p-4 sm:min-h-72 sm:p-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="grid size-11 place-items-center rounded-2xl bg-white/15 backdrop-blur hover:bg-white/25"
              aria-label="Retour"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  toggleFavorite.mutate(
                    { siteName: dive.site_name, favorite },
                    {
                      onSuccess: (added) => toast.success(added ? 'Site ajouté à vos favoris.' : 'Site retiré des favoris.'),
                      onError: (e) => toast.error(errorMessage(e)),
                    },
                  )
                }
                disabled={toggleFavorite.isPending}
                className="grid size-11 place-items-center rounded-2xl bg-white/15 backdrop-blur hover:bg-white/25"
                aria-pressed={Boolean(favorite)}
                aria-label={favorite ? 'Retirer le site des favoris' : 'Ajouter le site aux favoris'}
                title={favorite ? 'Site favori' : 'Ajouter aux sites favoris'}
              >
                <Star className={favorite ? 'size-5 fill-amber-400 text-amber-400' : 'size-5'} />
              </button>
              <Link
                to={`/dives/${dive.id}/edit`}
                className="grid size-11 place-items-center rounded-2xl bg-white/15 backdrop-blur hover:bg-white/25"
                aria-label="Modifier"
                title="Modifier"
              >
                <Pencil className="size-5" />
              </Link>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="grid size-11 place-items-center rounded-2xl bg-white/15 backdrop-blur hover:bg-rose-500/80"
                aria-label="Supprimer"
                title="Supprimer"
              >
                <Trash2 className="size-5" />
              </button>
            </div>
          </div>
          <div className="mt-auto pt-10">
            <p className="text-sm font-bold tracking-wider text-lagoon-300 uppercase">Plongée n° {dive.dive_number}</p>
            <h1 className="mt-1 text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">{dive.site_name}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-white/80">
              {(dive.location || dive.country_code) && (
                <span className="inline-flex items-center gap-1">
                  {dive.country_code ? <span aria-hidden>{countryFlag(dive.country_code)}</span> : <MapPin className="size-4" aria-hidden />}
                  {dive.location || countryName(dive.country_code)}
                </span>
              )}
              <span className="first-letter:uppercase">
                {formatLongDate(dive.started_at)} · {formatTime(dive.started_at)}
              </span>
            </p>
            {dive.rating ? <StarRatingView value={dive.rating} size="md" className="mt-2" /> : null}
          </div>
        </div>
      </header>

      {/* Indicateurs */}
      <div className={sac ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-4' : 'grid grid-cols-3 gap-2.5'}>
        <Metric icon={<ArrowDown className="size-4" />} label="Prof. max" value={formatDepth(dive.max_depth_m)} />
        <Metric icon={<Timer className="size-4" />} label="Durée" value={formatDuration(dive.duration_min)} />
        <Metric icon={<Clock className="size-4" />} label="Début" value={formatTime(dive.started_at)} />
        {sac && (
          <Metric
            icon={<Wind className="size-4" />}
            label={sac.estimated ? 'Conso. (estimée)' : 'Consommation'}
            value={`${formatNumber(sac.litersPerMin)} L/min`}
          />
        )}
      </div>

      <DiveInsights dive={dive} />

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-5">
          {/* Photos */}
          {(photos.isPending || (photos.data?.length ?? 0) > 0) && (
            <section>
              <SectionTitle>
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="size-4" aria-hidden /> Photos
                </span>
              </SectionTitle>
              {photos.isPending ? (
                <Skeleton className="h-40" />
              ) : (
                <PhotoGallery photos={photos.data ?? []} urls={photoUrls.data} />
              )}
            </section>
          )}

          {profile.data && profile.data.samples.length > 1 && (
            <section>
              <SectionTitle>
                <span className="inline-flex items-center gap-1.5">
                  <Activity className="size-4" aria-hidden /> Profil de plongée
                </span>
              </SectionTitle>
              <div className="card p-4">
                <ProfileChart samples={profile.data.samples} />
                <p className="mt-1 text-xs text-slate-400">Source : {profile.data.source ?? 'ordinateur de plongée'}</p>
              </div>
            </section>
          )}

          {dive.species.length > 0 && (
            <section>
              <SectionTitle
                action={
                  <Link to="/aquarium" className="text-sm font-bold text-ocean-700 hover:underline">
                    Aquarium
                  </Link>
                }
              >
                Faune observée
              </SectionTitle>
              <ul className="flex flex-wrap gap-2">
                {dive.species.map((name) => (
                  <li key={name} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200">
                    <span aria-hidden>{speciesEmoji(name)}</span>
                    {name}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <TechnicalSection dive={dive} />

          {(dive.buddy || dive.dive_center || dive.notes) && (
            <section className="card p-5">
              <div className="flex flex-col gap-4">
                {dive.buddy && <InfoRow icon={<Users className="size-5" />} label="Binôme / palanquée" value={dive.buddy} />}
                {dive.dive_center && (
                  <InfoRow
                    icon={
                      findClub(dive.dive_center) ? (
                        <img src={findClub(dive.dive_center)!.logo} alt="" className="size-10 object-contain" />
                      ) : (
                        <Building2 className="size-5" />
                      )
                    }
                    label="Club / structure"
                    value={dive.dive_center}
                  />
                )}
                {dive.notes && (
                  <InfoRow
                    icon={<NotebookPen className="size-5" />}
                    label="Notes"
                    value={<span className="whitespace-pre-line">{dive.notes}</span>}
                  />
                )}
              </div>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-5">
          {/* Tampon */}
          <section>
            <SectionTitle>Tampon du passeport</SectionTitle>
            <Link
              to={stamp.data ? `/passport#stamp-${stamp.data.id}` : '/passport'}
              className="passport-paper flex items-center gap-4 rounded-3xl p-4 ring-1 ring-paper-dark transition hover:shadow-card"
            >
              <div className="w-28 shrink-0">
                {stamp.data ? <PassportStamp stamp={stamp.data} /> : <Skeleton className="aspect-square bg-paper-dark/60" />}
              </div>
              {stamp.data && (
                <div className="min-w-0 text-[#5b4a2a]">
                  <p className="font-stamp text-lg">N° {padNumber(stamp.data.stamp_number)}</p>
                  <p className="text-sm">Apposé le {formatInstant(stamp.data.stamped_at)}</p>
                  <p className="mt-2 text-sm font-bold text-ocean-700">Voir dans le passeport →</p>
                </div>
              )}
            </Link>
          </section>

          <section>
            <SectionTitle>Validation</SectionTitle>
            <ValidationSection target={{ diveId: dive.id }} />
          </section>

          <section>
            <SectionTitle>Partager avec un binôme</SectionTitle>
            <ShareDiveSection diveId={dive.id} />
          </section>

          {favorite && (
            <Link to="/sites" className="card flex items-start gap-3 p-4 transition hover:bg-slate-50">
              <Star className="mt-0.5 size-5 shrink-0 fill-amber-400 text-amber-400" aria-hidden />
              <span className="min-w-0 text-sm text-slate-600">
                <strong className="block text-[15px] text-slate-900">Site favori</strong>
                {favorite.notes ? <span className="line-clamp-3 whitespace-pre-line">{favorite.notes}</span> : 'Ajoutez vos notes sur ce site (mouillage, faune, conseils).'}
              </span>
            </Link>
          )}

          <LocationSection dive={dive} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Supprimer cette plongée ?"
        description="La fiche, ses photos et son tampon seront définitivement supprimés. Le numéro de tampon ne sera pas réattribué."
        loading={deleteDive.isPending}
        onConfirm={onDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </article>
  )
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="card p-3.5 sm:p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <span className="text-ocean-500">{icon}</span>
        {label}
      </p>
      <p className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-2xl">{value}</p>
    </div>
  )
}

function InfoRow({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-500">{icon}</span>
      <div className="min-w-0 pt-0.5">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <p className="text-[15px] text-slate-900">{value}</p>
      </div>
    </div>
  )
}

function TechnicalSection({ dive }: { dive: DiveEntry }) {
  const entries = Object.entries(dive.technical)
  if (entries.length === 0) return null

  // Ordre du registre, puis clés inconnues
  const order = new Map(TECHNICAL_FIELDS.map((f, i) => [f.key, i]))
  entries.sort(([a], [b]) => (order.get(a) ?? 999) - (order.get(b) ?? 999))

  return (
    <section>
      <SectionTitle>Équipement & paramètres</SectionTitle>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {entries.map(([key, value]) => {
          const Icon = TECHNICAL_FIELD_BY_KEY.get(key)?.icon ?? UNKNOWN_FIELD_ICON
          return (
            <div key={key} className="card p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Icon className="size-4 text-teal-600" aria-hidden />
                {technicalLabel(key)}
              </p>
              <p className="mt-1 text-[15px] font-bold text-slate-900">{formatTechnicalValue(key, value)}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function LocationSection({ dive }: { dive: DiveEntry }) {
  const hasGps = dive.latitude !== null && dive.longitude !== null
  // N'affiche que des liens http(s) (jamais de « javascript: »)
  const mapUrl = dive.map_url && /^https?:\/\//i.test(dive.map_url) ? dive.map_url : null
  if (!hasGps && !mapUrl) return null
  const lat = dive.latitude ?? 0
  const lng = dive.longitude ?? 0
  const bbox = [lng - 0.02, lat - 0.012, lng + 0.02, lat + 0.012].map((n) => n.toFixed(5)).join(',')

  return (
    <section>
      <SectionTitle>Localisation</SectionTitle>
      <div className="card overflow-hidden">
        {hasGps && (
          <iframe
            title={`Carte de ${dive.site_name}`}
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`}
            className="h-52 w-full border-0"
            loading="lazy"
          />
        )}
        <div className="flex flex-col gap-1 p-4">
          {hasGps && (
            <p className="text-sm text-slate-500 tabular-nums">
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </p>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {hasGps && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-bold text-ocean-700 hover:underline"
              >
                Ouvrir la carte <ExternalLink className="size-3.5" />
              </a>
            )}
            {mapUrl && (
              <a href={mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-bold text-ocean-700 hover:underline">
                Lien enregistré <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
