import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Activity, History, LocateFixed, Stamp, Trash2 } from 'lucide-react'
import { useDive, useDiveLog, useDivePhotos, useDiveProfile, useSaveDive, useDeleteDivePhoto } from '@/hooks/useDives'
import { useSignedUrls } from '@/hooks/useSignedUrls'
import { useOnline } from '@/hooks/useOnline'
import { BUCKETS } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { formatNumber, parseDecimal, splitLocalTimestamp, toDateInput, toLocalTimestamp } from '@/lib/format'
import {
  TECH,
  TECHNICAL_FIELDS,
  TECHNICAL_GROUPS,
  parseTechnicalDraft,
  technicalToDraft,
  type TechnicalDraft,
} from '@/lib/technical-fields'
import { guessCountryCode, reverseGeocode } from '@/lib/countries'
import { buildAquarium } from '@/lib/species'
import { newlyEarned, type BadgeDef } from '@/lib/badges'
import type { ImportedDive } from '@/lib/importers'
import type { ProfileInput } from '@/lib/diveService'
import type { DiveEntry, DiveInput, DivePhoto, PassportStamp } from '@/lib/types'
import { PhotoPicker } from '@/components/PhotoPicker'
import { ClubLogo } from '@/components/ClubPicker'
import { CLUBS, clubLabel, findClub } from '@/lib/clubs'
import { usePriorLog, useProfile } from '@/hooks/useProfile'
import { StampRevealModal } from '@/components/StampRevealModal'
import { StarRatingInput } from '@/components/StarRating'
import { NitroxHint } from '@/components/NitroxHint'
import { CountrySelect } from '@/components/CountrySelect'
import { SpeciesPicker } from '@/components/SpeciesPicker'
import { ImportSheet } from '@/components/ImportSheet'
import { Button } from '@/components/ui/Button'
import { ChipSelect } from '@/components/ui/ChipSelect'
import { TagSelect } from '@/components/ui/TagSelect'
import { Field, Input, Textarea, UnitInput } from '@/components/ui/Field'
import { EmptyState, FullPageSpinner } from '@/components/ui/Feedback'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'

type FormValues = {
  date: string
  time: string
  duration: string
  depth: string
  site_name: string
  location: string
  latitude: string
  longitude: string
  map_url: string
  buddy: string
  dive_center: string
  notes: string
}

type Errors = Partial<Record<keyof FormValues | string, string>>

function initialValues(dive: DiveEntry | null): FormValues {
  if (!dive) {
    const now = new Date()
    now.setMinutes(Math.floor(now.getMinutes() / 5) * 5)
    return {
      date: toDateInput(now),
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      duration: '',
      depth: '',
      site_name: '',
      location: '',
      latitude: '',
      longitude: '',
      map_url: '',
      buddy: '',
      dive_center: '',
      notes: '',
    }
  }
  const { date, time } = splitLocalTimestamp(dive.started_at)
  return {
    date,
    time,
    duration: String(dive.duration_min),
    depth: formatNumber(dive.max_depth_m).replace(/\s/g, ''),
    site_name: dive.site_name,
    location: dive.location ?? '',
    latitude: dive.latitude?.toString() ?? '',
    longitude: dive.longitude?.toString() ?? '',
    map_url: dive.map_url ?? '',
    buddy: dive.buddy ?? '',
    dive_center: dive.dive_center ?? '',
    notes: dive.notes ?? '',
  }
}

const orNull = (s: string) => (s.trim() === '' ? null : s.trim())
const decimalText = (n: number) => formatNumber(n, 2).replace(/\s/g, '')

function validate(v: FormValues, technicalErrors: Record<string, string>) {
  const errors: Errors = { ...technicalErrors }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) errors.date = 'Date requise'
  if (!/^\d{2}:\d{2}/.test(v.time)) errors.time = 'Heure requise'

  const duration = parseDecimal(v.duration)
  if (duration === null) errors.duration = 'Durée requise'
  else if (!Number.isInteger(duration) || duration < 1 || duration > 1440) errors.duration = 'Nombre entier de minutes (1 à 1440)'

  const depth = parseDecimal(v.depth)
  if (depth === null) errors.depth = 'Profondeur requise'
  else if (depth < 0 || depth > 350) errors.depth = 'Entre 0 et 350 m'

  if (!v.site_name.trim()) errors.site_name = 'Nom du site requis'

  const lat = parseDecimal(v.latitude)
  const lng = parseDecimal(v.longitude)
  const hasLat = v.latitude.trim() !== ''
  const hasLng = v.longitude.trim() !== ''
  if (hasLat && (lat === null || lat < -90 || lat > 90)) errors.latitude = 'Entre -90 et 90'
  if (hasLng && (lng === null || lng < -180 || lng > 180)) errors.longitude = 'Entre -180 et 180'
  if (hasLat !== hasLng) errors[hasLat ? 'longitude' : 'latitude'] = 'Renseignez latitude et longitude'

  if (v.map_url.trim() && !/^https?:\/\//i.test(v.map_url.trim())) errors.map_url = 'Lien commençant par https://'

  return { errors, duration, depth, lat, lng }
}

export default function DiveFormPage() {
  const { id } = useParams()
  const dive = useDive(id)
  const photos = useDivePhotos(id)
  const profile = useDiveProfile(id)

  if (id && dive.isPending) return <FullPageSpinner />
  if (id && !dive.data) {
    return <EmptyState title="Plongée introuvable" description="Elle a peut-être été supprimée." />
  }

  return (
    <DiveForm
      key={dive.data?.id ?? 'new'}
      dive={dive.data ?? null}
      photos={photos.data ?? []}
      existingProfileSource={profile.data ? (profile.data.source ?? 'Ordinateur') : null}
    />
  )
}

function DiveForm({ dive, photos, existingProfileSource }: { dive: DiveEntry | null; photos: DivePhoto[]; existingProfileSource: string | null }) {
  const navigate = useNavigate()
  const toast = useToast()
  const online = useOnline()
  const saveDive = useSaveDive()
  const deletePhoto = useDeleteDivePhoto()
  const { data: allDives } = useDiveLog()

  const [values, setValues] = useState<FormValues>(() => initialValues(dive))
  const [technical, setTechnical] = useState<TechnicalDraft>(() => technicalToDraft(dive?.technical))
  const [country, setCountry] = useState<string | null>(dive?.country_code ?? null)
  const [species, setSpecies] = useState<string[]>(dive?.species ?? [])
  const [rating, setRating] = useState<number | null>(dive?.rating ?? null)
  const prior = usePriorLog()
  const [newPhotos, setNewPhotos] = useState<File[]>([])
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([])
  const [profile, setProfile] = useState<ProfileInput | null>(null)
  const [removeProfile, setRemoveProfile] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [progress, setProgress] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [reveal, setReveal] = useState<{ stamp: PassportStamp; diveId: string; badges: BadgeDef[] } | null>(null)

  const visiblePhotos = photos.filter((p) => !removedPhotoIds.includes(p.id))
  const photoUrls = useSignedUrls(
    BUCKETS.divePhotos,
    photos.map((p) => p.storage_path),
  )

  // Les autres plongées : reprendre l'équipement, suggérer sites, pays et espèces
  const previous = useMemo(() => (allDives ?? []).filter((d) => d.id !== dive?.id), [allDives, dive?.id])
  const lastDive = previous[0]
  const knownSites = useMemo(() => [...new Map(previous.map((d) => [d.site_name, d])).values()], [previous])
  const recentSpecies = useMemo(() => buildAquarium(previous).map((a) => a.name), [previous])
  const { data: userProfile } = useProfile()
  // Club du profil en premier, puis les structures déjà utilisées, puis les clubs connus
  const clubSuggestions = useMemo(() => {
    const list = [userProfile?.club, ...previous.map((d) => d.dive_center), ...CLUBS.map(clubLabel)].filter((c): c is string => Boolean(c && c.trim()))
    const seen = new Set<string>()
    return list.filter((c) => {
      const key = findClub(c)?.id ?? c.trim().toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }).slice(0, 4)
  }, [userProfile?.club, previous])
  const usedCountries = useMemo(() => previous.map((d) => d.country_code).filter((c): c is string => Boolean(c)), [previous])

  const set = (key: keyof FormValues) => (value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const setTech = (key: string, value: string | string[]) => {
    setTechnical((t) => ({ ...t, [key]: value }))
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }))
  }

  function fillFromKnownSite(name: string) {
    const match = knownSites.find((d) => d.site_name.toLowerCase() === name.trim().toLowerCase())
    if (!match) return
    setValues((v) => ({
      ...v,
      location: v.location || match.location || '',
      latitude: v.latitude || match.latitude?.toString() || '',
      longitude: v.longitude || match.longitude?.toString() || '',
    }))
    setCountry((c) => c ?? match.country_code ?? null)
  }

  function locate() {
    if (!('geolocation' in navigator)) return toast.error("La géolocalisation n'est pas disponible sur cet appareil.")
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setValues((v) => ({ ...v, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }))
        setErrors((e) => ({ ...e, latitude: undefined, longitude: undefined }))
        // Complète pays et lieu si on a du réseau (sinon, tant pis : facultatif)
        try {
          const geo = await reverseGeocode(lat, lng)
          if (geo.countryCode) setCountry((c) => c ?? geo.countryCode)
          if (geo.place) setValues((v) => ({ ...v, location: v.location || geo.place! }))
        } catch {
          /* hors ligne ou service indisponible */
        }
        setLocating(false)
      },
      () => {
        setLocating(false)
        toast.error('Position indisponible. Autorisez la localisation ou saisissez les coordonnées.')
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }

  /** Pré-remplit le formulaire depuis l'ordinateur de plongée (bonus). */
  function applyImport(imp: ImportedDive) {
    setValues((v) => {
      const next = { ...v }
      if (imp.startedAt) {
        next.date = imp.startedAt.slice(0, 10)
        next.time = imp.startedAt.slice(11, 16)
      }
      if (imp.durationMin) next.duration = String(imp.durationMin)
      if (imp.maxDepth !== null) next.depth = decimalText(imp.maxDepth)
      if (imp.latitude !== null && imp.longitude !== null && !v.latitude) {
        next.latitude = String(imp.latitude)
        next.longitude = String(imp.longitude)
      }
      return next
    })
    setTechnical((t) => {
      const next = { ...t }
      if (imp.avgDepth !== null) next[TECH.avgDepth] = decimalText(imp.avgDepth)
      if (imp.minTemp !== null) next[TECH.waterTemp] = decimalText(imp.minTemp)
      if (imp.gasMix) next[TECH.gas] = imp.gasMix
      if (imp.pressureStart !== null) next[TECH.pressureStart] = String(Math.round(imp.pressureStart))
      if (imp.pressureEnd !== null) next[TECH.pressureEnd] = String(Math.round(imp.pressureEnd))
      if (imp.computer && !t[TECH.computer]) next[TECH.computer] = imp.computer
      return next
    })
    if (imp.samples.length > 1) {
      setProfile({ source: imp.source, samples: imp.samples })
      setRemoveProfile(false)
    }
    setErrors({})
    toast.success(`Données importées (${imp.source}). Vérifiez et complétez le site.`)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const tech = parseTechnicalDraft(technical, dive?.technical)
    const { errors: found, duration, depth, lat, lng } = validate(values, tech.errors)
    const cleanErrors = Object.fromEntries(Object.entries(found).filter(([, v]) => v))
    setErrors(cleanErrors)
    if (Object.keys(cleanErrors).length > 0) {
      toast.error('Vérifiez les champs signalés.')
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    const input: DiveInput = {
      started_at: toLocalTimestamp(values.date, values.time),
      duration_min: duration!,
      max_depth_m: Math.round(depth! * 10) / 10,
      site_name: values.site_name.trim(),
      location: orNull(values.location),
      latitude: lat,
      longitude: lng,
      map_url: orNull(values.map_url),
      buddy: orNull(values.buddy),
      dive_center: orNull(values.dive_center),
      notes: orNull(values.notes),
      technical: tech.params,
      country_code: country ?? guessCountryCode(values.location),
      species,
      rating,
    }

    try {
      if (newPhotos.length > 0 && online) setProgress(`Envoi des photos 0/${newPhotos.length}`)
      const result = await saveDive.mutateAsync({
        id: dive?.id,
        values: input,
        newPhotos,
        profile,
        removeProfile,
        onPhotoProgress: (done, total) => setProgress(`Envoi des photos ${done}/${total}`),
      })
      setProgress(null)

      if (result.offline) {
        toast.info('Pas de réseau : plongée enregistrée sur l’appareil. Elle sera envoyée (et tamponnée) au retour du réseau.')
        navigate('/dives', { replace: true })
        return
      }

      for (const photoId of removedPhotoIds) {
        const photo = photos.find((p) => p.id === photoId)
        if (photo) await deletePhoto.mutateAsync(photo).catch(() => undefined)
      }

      if (result.failedPhotos > 0) {
        toast.error(`${result.failedPhotos} photo(s) n'ont pas pu être envoyées. Réessayez depuis « Modifier ».`)
      }
      if (result.created && result.stamp) {
        const draft = { ...input, id: result.diveId, photo_count: newPhotos.length }
        const badges = newlyEarned(previous, [...previous, draft], prior)
        setReveal({ stamp: result.stamp, diveId: result.diveId, badges })
      } else {
        toast.success(result.created ? 'Plongée enregistrée.' : 'Modifications enregistrées.')
        navigate(`/dives/${result.diveId}`, { replace: true })
      }
    } catch (err) {
      setProgress(null)
      toast.error(errorMessage(err))
    }
  }

  const saving = saveDive.isPending || deletePhoto.isPending
  const profileLabel = profile ? profile.source : !removeProfile ? existingProfileSource : null

  return (
    <>
      <PageHeader
        back
        title={dive ? 'Modifier la plongée' : 'Nouvelle plongée'}
        subtitle={
          dive ? (
            `Plongée n° ${dive.dive_number} · ${dive.site_name}`
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Stamp className="size-4 text-teal-600" aria-hidden />
              Un tampon sera apposé dans votre passeport.
            </span>
          )
        }
      />

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 animate-fade-up">
        {/* Bonus facultatif : ordinateur de plongée */}
        <ImportSheet onImport={applyImport} />
        {profileLabel && (
          <div className="-mt-2 flex items-center gap-3 rounded-2xl bg-ocean-50 px-4 py-2.5 text-sm text-ocean-900">
            <Activity className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate">
              Profil de plongée : <strong>{profileLabel}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setProfile(null)
                setRemoveProfile(Boolean(existingProfileSource))
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-ocean-700 hover:underline"
            >
              <Trash2 className="size-3.5" aria-hidden /> Retirer
            </button>
          </div>
        )}

        <Section title="L'essentiel">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date" error={errors.date}>
              {(p) => <Input {...p} type="date" value={values.date} onChange={(e) => set('date')(e.target.value)} required />}
            </Field>
            <Field label="Heure de début" error={errors.time}>
              {(p) => <Input {...p} type="time" value={values.time} onChange={(e) => set('time')(e.target.value)} required />}
            </Field>
            <Field label="Durée" error={errors.duration}>
              {(p) => (
                <UnitInput {...p} unit="min" inputMode="numeric" placeholder="45" value={values.duration} onChange={(e) => set('duration')(e.target.value)} />
              )}
            </Field>
            <Field label="Profondeur max" error={errors.depth}>
              {(p) => <UnitInput {...p} unit="m" placeholder="18,5" value={values.depth} onChange={(e) => set('depth')(e.target.value)} />}
            </Field>
          </div>
        </Section>

        <Section title="Lieu">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Site de plongée" error={errors.site_name}>
              {(p) => (
                <>
                  <Input
                    {...p}
                    list="known-sites"
                    autoComplete="off"
                    maxLength={120}
                    placeholder="ex. Épave du Liban"
                    value={values.site_name}
                    onChange={(e) => set('site_name')(e.target.value)}
                    onBlur={(e) => fillFromKnownSite(e.target.value)}
                  />
                  <datalist id="known-sites">
                    {knownSites.map((d) => (
                      <option key={d.site_name} value={d.site_name} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
            <Field label="Ville ou zone" optional>
              {(p) => (
                <Input
                  {...p}
                  maxLength={160}
                  placeholder="ex. Marseille, France"
                  value={values.location}
                  onChange={(e) => set('location')(e.target.value)}
                  onBlur={(e) => {
                    const guess = guessCountryCode(e.target.value)
                    if (guess && !country) setCountry(guess)
                  }}
                />
              )}
            </Field>
          </div>

          <Field label="Pays" optional hint="Chaque nouveau pays ajoute un visa à votre passeport." className="mt-3">
            {(p) => <CountrySelect id={p.id} value={country} onChange={setCountry} suggestions={usedCountries} />}
          </Field>

          <div className="mt-3 grid grid-cols-[1fr_1fr_auto] items-start gap-2 sm:gap-3">
            <Field label="Latitude" optional error={errors.latitude}>
              {(p) => <Input {...p} inputMode="decimal" placeholder="43.2105" value={values.latitude} onChange={(e) => set('latitude')(e.target.value)} />}
            </Field>
            <Field label="Longitude" optional error={errors.longitude}>
              {(p) => <Input {...p} inputMode="decimal" placeholder="5.3271" value={values.longitude} onChange={(e) => set('longitude')(e.target.value)} />}
            </Field>
            <Button
              variant="secondary"
              size="icon"
              className="mt-[26px] size-12"
              onClick={locate}
              loading={locating}
              icon={!locating && <LocateFixed className="size-5" />}
              aria-label="Utiliser ma position actuelle"
              title="Utiliser ma position actuelle"
            />
          </div>

          <Field label="Lien vers une carte" optional error={errors.map_url} hint="Google Maps, OpenStreetMap, fiche du site…" className="mt-3">
            {(p) => (
              <Input {...p} type="url" inputMode="url" placeholder="https://…" value={values.map_url} onChange={(e) => set('map_url')(e.target.value)} />
            )}
          </Field>
        </Section>

        <Section title="Photos" hint={online ? 'Compressées automatiquement avant l’envoi.' : 'Hors ligne : elles seront envoyées au retour du réseau.'}>
          <PhotoPicker
            existing={visiblePhotos}
            existingUrls={photoUrls.data}
            onRemoveExisting={(photo) => setRemovedPhotoIds((ids) => [...ids, photo.id])}
            files={newPhotos}
            onFilesChange={setNewPhotos}
          />
        </Section>

        <Section title="Faune observée" hint="Elle remplit votre aquarium et débloque des badges.">
          <SpeciesPicker value={species} onChange={setSpecies} recent={recentSpecies} />
        </Section>

        <Section
          title="Plongée & équipement"
          hint="Tout est facultatif."
          action={
            lastDive && Object.keys(lastDive.technical).length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  const keep = Object.fromEntries(
                    Object.entries(technical).filter(([, v]) => (Array.isArray(v) ? v.length > 0 : Boolean(v))),
                  )
                  setTechnical({ ...technicalToDraft(lastDive.technical), ...keep })
                  toast.info('Paramètres de la dernière plongée repris.')
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-ocean-50 px-3 py-1.5 text-xs font-bold text-ocean-700 hover:bg-ocean-100"
              >
                <History className="size-3.5" aria-hidden />
                Reprendre la dernière
              </button>
            ) : null
          }
        >
          <div className="flex flex-col gap-6">
            {TECHNICAL_GROUPS.map((group) => {
              const fields = TECHNICAL_FIELDS.filter((f) => f.group === group.id)
              const wide = fields.filter((f) => f.kind !== 'number')
              const numbers = fields.filter((f) => f.kind === 'number')
              return (
                <fieldset key={group.id} className="flex flex-col gap-4">
                  <legend className="mb-3 text-xs font-bold tracking-wider text-slate-400 uppercase">{group.label}</legend>
                  {wide.map((field) => (
                    <Field key={field.key} label={field.label} error={errors[field.key]} hint={field.hint}>
                      {(p) =>
                        field.kind === 'tags' ? (
                          <TagSelect
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            options={field.options}
                            value={(Array.isArray(technical[field.key]) ? technical[field.key] : technical[field.key] ? [technical[field.key]] : []) as string[]}
                            onChange={(v) => setTech(field.key, v)}
                          />
                        ) : (
                          <ChipSelect
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            options={field.kind === 'choice' ? field.options : []}
                            value={String(technical[field.key] ?? '')}
                            onChange={(v) => setTech(field.key, v)}
                          />
                        )
                      }
                    </Field>
                  ))}
                  {group.id === 'gas' && <NitroxHint gas={technical.gas_mix} depth={values.depth} />}
                  {numbers.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {numbers.map((field) =>
                        field.kind === 'number' ? (
                          <Field key={field.key} label={field.label} error={errors[field.key]}>
                            {(p) => (
                              <UnitInput
                                {...p}
                                unit={field.unit}
                                placeholder={field.placeholder}
                                value={String(technical[field.key] ?? '')}
                                onChange={(e) => setTech(field.key, e.target.value)}
                              />
                            )}
                          </Field>
                        ) : null,
                      )}
                    </div>
                  )}
                </fieldset>
              )
            })}
          </div>
        </Section>

        <Section title="Binôme, notes & appréciation">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Binôme / palanquée" optional>
              {(p) => <Input {...p} maxLength={120} placeholder="ex. Léa, Hugo" value={values.buddy} onChange={(e) => set('buddy')(e.target.value)} />}
            </Field>
            <Field label="Club / structure" optional>
              {(p) => (
                <>
                  <Input {...p} maxLength={120} placeholder="ex. Club de plongée du Frioul" value={values.dive_center} onChange={(e) => set('dive_center')(e.target.value)} />
                  {clubSuggestions.filter((c) => c !== values.dive_center).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {clubSuggestions
                        .filter((c) => c !== values.dive_center)
                        .map((c) => {
                          const known = findClub(c)
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => set('dive_center')(c)}
                              className="inline-flex h-9 max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white pr-3.5 pl-1 text-sm font-medium text-slate-700 hover:border-ocean-300 hover:bg-ocean-50"
                            >
                              {known ? (
                                <ClubLogo logo={known.logo} className="size-7" />
                              ) : (
                                <span className="grid size-7 place-items-center rounded-full bg-slate-100 text-xs" aria-hidden>
                                  🏠
                                </span>
                              )}
                              <span className="truncate">{known ? known.name : c}</span>
                            </button>
                          )
                        })}
                    </div>
                  )}
                </>
              )}
            </Field>
          </div>
          <Field label="Appréciation" optional className="mt-3">
            {(p) => <StarRatingInput id={p.id} value={rating} onChange={setRating} />}
          </Field>
          <Field label="Notes" optional className="mt-3">
            {(p) => (
              <Textarea
                {...p}
                maxLength={5000}
                rows={4}
                placeholder="Courant, sensations, paliers, anecdotes…"
                value={values.notes}
                onChange={(e) => set('notes')(e.target.value)}
              />
            )}
          </Field>
        </Section>

        {/* Barre d'action collante */}
        <div className="sticky bottom-0 z-20 -mx-4 mt-2 flex gap-3 border-t border-slate-200/70 bg-foam/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:mx-0 sm:rounded-3xl sm:border sm:px-3 sm:pb-3">
          <Button variant="secondary" className="flex-1 sm:flex-none" onClick={() => navigate(-1)} disabled={saving}>
            Annuler
          </Button>
          <Button type="submit" className="flex-[2] sm:ml-auto sm:flex-none sm:px-8" loading={saving}>
            {progress ?? (dive ? 'Enregistrer' : online ? 'Enregistrer la plongée' : 'Enregistrer hors ligne')}
          </Button>
        </div>
      </form>

      <StampRevealModal
        stamp={reveal?.stamp ?? null}
        diveId={reveal?.diveId ?? null}
        badges={reveal?.badges ?? []}
        onClose={() => {
          const target = reveal?.diveId
          setReveal(null)
          if (target && window.location.pathname.endsWith('/dives/new')) navigate(`/dives/${target}`, { replace: true })
        }}
      />
    </>
  )
}

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-4 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-slate-900">{title}</h2>
          {hint && <p className="text-[13px] text-slate-500">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
