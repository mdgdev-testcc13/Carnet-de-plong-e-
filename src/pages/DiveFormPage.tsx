import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { History, LocateFixed, Stamp } from 'lucide-react'
import { useDive, useDiveLog, useDivePhotos, useSaveDive, useDeleteDivePhoto } from '@/hooks/useDives'
import { useSignedUrls } from '@/hooks/useSignedUrls'
import { BUCKETS } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { formatNumber, parseDecimal, splitLocalTimestamp, toDateInput, toLocalTimestamp } from '@/lib/format'
import {
  TECHNICAL_FIELDS,
  TECHNICAL_GROUPS,
  parseTechnicalDraft,
  technicalToDraft,
  type TechnicalDraft,
} from '@/lib/technical-fields'
import type { DiveEntry, DiveInput, DivePhoto, PassportStamp } from '@/lib/types'
import { PhotoPicker } from '@/components/PhotoPicker'
import { StampRevealModal } from '@/components/StampRevealModal'
import { Button } from '@/components/ui/Button'
import { ChipSelect } from '@/components/ui/ChipSelect'
import { Field, Input, Textarea, UnitInput } from '@/components/ui/Field'
import { EmptyState, FullPageSpinner } from '@/components/ui/Feedback'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/components/ui/cn'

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

  if (id && dive.isPending) return <FullPageSpinner />
  if (id && !dive.data) {
    return <EmptyState title="Plongée introuvable" description="Elle a peut-être été supprimée." />
  }

  return <DiveForm key={dive.data?.id ?? 'new'} dive={dive.data ?? null} photos={photos.data ?? []} />
}

function DiveForm({ dive, photos }: { dive: DiveEntry | null; photos: DivePhoto[] }) {
  const navigate = useNavigate()
  const toast = useToast()
  const saveDive = useSaveDive()
  const deletePhoto = useDeleteDivePhoto()
  const { data: allDives } = useDiveLog()

  const [values, setValues] = useState<FormValues>(() => initialValues(dive))
  const [technical, setTechnical] = useState<TechnicalDraft>(() => technicalToDraft(dive?.technical))
  const [newPhotos, setNewPhotos] = useState<File[]>([])
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([])
  const [errors, setErrors] = useState<Errors>({})
  const [progress, setProgress] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [reveal, setReveal] = useState<{ stamp: PassportStamp; diveId: string } | null>(null)

  const visiblePhotos = photos.filter((p) => !removedPhotoIds.includes(p.id))
  const photoUrls = useSignedUrls(
    BUCKETS.divePhotos,
    photos.map((p) => p.storage_path),
  )

  // Dernière plongée (autre que celle-ci) : pour reprendre l'équipement et suggérer les sites
  const previous = useMemo(() => (allDives ?? []).filter((d) => d.id !== dive?.id), [allDives, dive?.id])
  const lastDive = previous[0]
  const knownSites = useMemo(() => [...new Map(previous.map((d) => [d.site_name, d])).values()], [previous])

  const set = (key: keyof FormValues) => (value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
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
  }

  function locate() {
    if (!('geolocation' in navigator)) return toast.error("La géolocalisation n'est pas disponible sur cet appareil.")
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setValues((v) => ({
          ...v,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }))
        setErrors((e) => ({ ...e, latitude: undefined, longitude: undefined }))
      },
      () => {
        setLocating(false)
        toast.error('Position indisponible. Autorisez la localisation ou saisissez les coordonnées.')
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    )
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
    }

    try {
      if (newPhotos.length > 0) setProgress(`Envoi des photos 0/${newPhotos.length}`)
      const result = await saveDive.mutateAsync({
        id: dive?.id,
        values: input,
        newPhotos,
        onPhotoProgress: (done, total) => setProgress(`Envoi des photos ${done}/${total}`),
      })
      for (const photoId of removedPhotoIds) {
        const photo = photos.find((p) => p.id === photoId)
        if (photo) await deletePhoto.mutateAsync(photo).catch(() => undefined)
      }
      setProgress(null)

      if (result.failedPhotos > 0) {
        toast.error(`${result.failedPhotos} photo(s) n'ont pas pu être envoyées. Réessayez depuis « Modifier ».`)
      }
      if (result.created && result.stamp) {
        setReveal({ stamp: result.stamp, diveId: result.diveId })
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
            <Field label="Ville, zone ou pays" optional>
              {(p) => (
                <Input {...p} maxLength={160} placeholder="ex. Marseille, France" value={values.location} onChange={(e) => set('location')(e.target.value)} />
              )}
            </Field>
          </div>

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

        <Section title="Photos" hint="Compressées automatiquement avant l'envoi.">
          <PhotoPicker
            existing={visiblePhotos}
            existingUrls={photoUrls.data}
            onRemoveExisting={(photo) => setRemovedPhotoIds((ids) => [...ids, photo.id])}
            files={newPhotos}
            onFilesChange={setNewPhotos}
          />
        </Section>

        <Section
          title="Équipement & paramètres"
          hint="Tout est facultatif."
          action={
            lastDive && Object.keys(lastDive.technical).length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setTechnical((t) => ({ ...technicalToDraft(lastDive.technical), ...Object.fromEntries(Object.entries(t).filter(([, v]) => v)) }))
                  toast.info('Équipement de la dernière plongée repris.')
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
              const choices = fields.filter((f) => f.kind === 'choice')
              const numbers = fields.filter((f) => f.kind === 'number')
              return (
                <fieldset key={group.id} className="flex flex-col gap-4">
                  <legend className="mb-3 text-xs font-bold tracking-wider text-slate-400 uppercase">{group.label}</legend>
                  {choices.map((field) => (
                    <Field key={field.key} label={field.label} error={errors[field.key]}>
                      {(p) => (
                        <ChipSelect
                          id={p.id}
                          aria-describedby={p['aria-describedby']}
                          options={field.options}
                          value={technical[field.key] ?? ''}
                          onChange={(value) => setTechnical((t) => ({ ...t, [field.key]: value }))}
                        />
                      )}
                    </Field>
                  ))}
                  {numbers.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {numbers.map((field) => (
                        <Field key={field.key} label={field.label} error={errors[field.key]}>
                          {(p) => (
                            <UnitInput
                              {...p}
                              unit={field.unit}
                              placeholder={field.placeholder}
                              value={technical[field.key] ?? ''}
                              onChange={(e) => {
                                const value = e.target.value
                                setTechnical((t) => ({ ...t, [field.key]: value }))
                                if (errors[field.key]) setErrors((er) => ({ ...er, [field.key]: undefined }))
                              }}
                            />
                          )}
                        </Field>
                      ))}
                    </div>
                  )}
                </fieldset>
              )
            })}
          </div>
        </Section>

        <Section title="Binôme & notes">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Binôme / palanquée" optional>
              {(p) => <Input {...p} maxLength={120} placeholder="ex. Léa, Hugo" value={values.buddy} onChange={(e) => set('buddy')(e.target.value)} />}
            </Field>
            <Field label="Club / structure" optional>
              {(p) => (
                <Input {...p} maxLength={120} placeholder="ex. Club de plongée du Frioul" value={values.dive_center} onChange={(e) => set('dive_center')(e.target.value)} />
              )}
            </Field>
          </div>
          <Field label="Notes" optional className="mt-3">
            {(p) => (
              <Textarea
                {...p}
                maxLength={5000}
                rows={4}
                placeholder="Faune observée, courant, sensations, paliers…"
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
            {progress ?? (dive ? 'Enregistrer' : 'Enregistrer la plongée')}
          </Button>
        </div>
      </form>

      <StampRevealModal stamp={reveal?.stamp ?? null} diveId={reveal?.diveId ?? null} onClose={() => {
        const target = reveal?.diveId
        setReveal(null)
        if (target && window.location.pathname.endsWith('/dives/new')) navigate(`/dives/${target}`, { replace: true })
      }} />
    </>
  )
}

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={cn('card p-4 sm:p-6')}>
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
