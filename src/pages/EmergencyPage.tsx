import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { HeartPulse, Pencil, Phone, Plus, ShieldPlus, Trash2, UserRound, Waves } from 'lucide-react'
import { useEmergencyCard, useSaveEmergencyCard } from '@/hooks/useEmergency'
import { useDiveLog } from '@/hooks/useDives'
import { useDisplayName, useProfile } from '@/hooks/useProfile'
import { errorMessage } from '@/lib/errors'
import { formatDepth, formatDuration, formatLongDate, formatTime, parseLocalDateTime } from '@/lib/format'
import { formatInterval, diveEnd, EMERGENCY_NUMBERS, hadDecoStops } from '@/lib/safety'
import { TECH } from '@/lib/technical-fields'
import type { EmergencyContact, EmergencyData } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { Skeleton } from '@/components/ui/Feedback'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

const MEDICAL_FIELDS: { key: keyof EmergencyData; label: string; placeholder: string; multiline?: boolean }[] = [
  { key: 'blood_type', label: 'Groupe sanguin', placeholder: 'ex. O+' },
  { key: 'allergies', label: 'Allergies', placeholder: 'ex. pénicilline, piqûres d’insectes', multiline: true },
  { key: 'conditions', label: 'Antécédents / problèmes de santé', placeholder: 'ex. asthme, accident de décompression en 2021', multiline: true },
  { key: 'medications', label: 'Traitements en cours', placeholder: 'ex. aucun', multiline: true },
  { key: 'doctor', label: 'Médecin traitant', placeholder: 'Nom et téléphone' },
  { key: 'insurance', label: 'Assurance / assistance', placeholder: 'ex. Lafont, DAN Europe — n° de contrat' },
  { key: 'insurance_phone', label: 'Téléphone de l’assistance', placeholder: 'ex. +33 1 23 45 67 89' },
  { key: 'licence', label: 'N° de licence', placeholder: 'ex. A-12-345678' },
  { key: 'notes', label: 'Autres informations', placeholder: 'Tout ce qui peut aider les secours', multiline: true },
]

export default function EmergencyPage() {
  const card = useEmergencyCard()
  const [editing, setEditing] = useState(false)
  const data = card.data ?? {}
  const empty = !data.contacts?.length && MEDICAL_FIELDS.every((f) => !data[f.key])

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        back
        title="Urgence"
        subtitle="Disponible même sans réseau"
        actions={
          !editing && !card.isPending ? (
            <Button variant="secondary" size="sm" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              {empty ? 'Remplir' : 'Modifier'}
            </Button>
          ) : null
        }
      />

      <section aria-label="Numéros d'urgence" className="grid grid-cols-2 gap-2.5">
        {EMERGENCY_NUMBERS.map((n, i) => (
          <a
            key={n.number}
            href={`tel:${n.number}`}
            className={
              i === 0
                ? 'col-span-2 flex items-center gap-4 rounded-3xl bg-gradient-to-br from-rose-600 to-rose-700 p-4 text-white shadow-float active:scale-[0.99]'
                : 'flex flex-col rounded-3xl bg-rose-50 p-4 text-rose-700 ring-1 ring-rose-100 active:scale-[0.98]'
            }
          >
            {i === 0 ? (
              <>
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20">
                  <Phone className="size-7" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-4xl leading-none font-extrabold tabular-nums">{n.number}</span>
                  <span className="mt-1 block font-bold">{n.label}</span>
                  <span className="block text-xs text-white/80">{n.hint}</span>
                </span>
              </>
            ) : (
              <>
                <span className="text-3xl font-extrabold tabular-nums">{n.number}</span>
                <span className="mt-0.5 text-sm font-bold">{n.label}</span>
                <span className="text-[11px] text-rose-700">{n.hint}</span>
              </>
            )}
          </a>
        ))}
      </section>

      <FirstAid />

      {card.isPending ? (
        <Skeleton className="h-40" />
      ) : editing ? (
        <EmergencyForm initial={data} onDone={() => setEditing(false)} />
      ) : (
        <CardView data={data} empty={empty} onEdit={() => setEditing(true)} />
      )}

      <LastDive />
    </div>
  )
}

function FirstAid() {
  return (
    <section className="card p-4">
      <p className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
        <ShieldPlus className="size-5 text-rose-600" aria-hidden />
        Accident de plongée : les premiers gestes
      </p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600 marker:font-bold marker:text-rose-600">
        <li>Alerter : 196 en mer, 15 ou 112 à terre. Dire « accident de plongée ».</li>
        <li>Oxygène pur au masque à 15 L/min, sans attendre les symptômes graves.</li>
        <li>Allonger, rassurer, protéger du froid. Faire boire de l’eau plate si la personne est consciente.</li>
        <li>Noter l’heure de sortie de l’eau et les paramètres de la plongée (ci-dessous).</li>
      </ol>
      <p className="mt-2 text-xs text-slate-400">Rappel indicatif : suivez votre formation (RIFAP) et les consignes des secours.</p>
    </section>
  )
}

function CardView({ data, empty, onEdit }: { data: EmergencyData; empty: boolean; onEdit: () => void }) {
  const name = useDisplayName()
  const { data: profile } = useProfile()

  if (empty) {
    return (
      <button type="button" onClick={onEdit} className="card flex items-center gap-3 p-4 text-left transition hover:bg-slate-50">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600">
          <HeartPulse className="size-5" aria-hidden />
        </span>
        <span className="text-sm text-slate-600">
          <strong className="block text-[15px] text-slate-900">Créer ma fiche d’urgence</strong>
          Personnes à prévenir, informations médicales utiles, assurance. Vous choisissez ce que vous y mettez.
        </span>
      </button>
    )
  }

  const filled = MEDICAL_FIELDS.filter((f) => data[f.key])
  return (
    <>
      {data.contacts && data.contacts.length > 0 && (
        <section>
          <SectionTitle>Personnes à prévenir</SectionTitle>
          <div className="card divide-y divide-slate-100 overflow-hidden">
            {data.contacts.map((c, i) => (
              <a key={i} href={tel(c.phone)} className="flex items-center gap-3 p-4 transition hover:bg-slate-50">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500">
                  <UserRound className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-slate-900">{c.name}</span>
                  <span className="block truncate text-sm text-slate-500">
                    {[c.relation, c.phone].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="grid size-10 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                  <Phone className="size-5" aria-label="Appeler" />
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {filled.length > 0 && (
        <section>
          <SectionTitle>Fiche de {name}</SectionTitle>
          <dl className="card grid gap-x-4 gap-y-3 p-4 sm:grid-cols-2">
            {profile?.certification_level && <Item label="Niveau" value={profile.certification_level} />}
            {filled.map((f) => (
              <Item
                key={f.key}
                label={f.label}
                value={
                  f.key === 'insurance_phone' ? (
                    <a href={tel(String(data[f.key]))} className="font-semibold text-ocean-700 underline">
                      {String(data[f.key])}
                    </a>
                  ) : (
                    String(data[f.key])
                  )
                }
              />
            ))}
          </dl>
        </section>
      )}
    </>
  )
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="text-[15px] break-words whitespace-pre-line text-slate-900">{value}</dd>
    </div>
  )
}

/** Paramètres de la dernière plongée, à donner aux secours */
function LastDive() {
  const { data: dives } = useDiveLog()
  const last = dives?.find((d) => parseLocalDateTime(d.started_at) <= new Date())
  if (!last) return null
  const end = diveEnd(last)
  const since = Math.max(0, Math.round((Date.now() - end.getTime()) / 60000))
  const dayBefore = (dives ?? []).filter((d) => d.id !== last.id && end.getTime() - diveEnd(d).getTime() < 24 * 3600_000 && diveEnd(d) <= end)
  return (
    <section>
      <SectionTitle>Dernière plongée (pour les secours)</SectionTitle>
      <Link to={`/dives/${last.id}`} className="card block p-4 transition hover:bg-slate-50">
        <p className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
          <Waves className="size-5 text-ocean-600" aria-hidden />
          {last.site_name}
        </p>
        <p className="text-sm text-slate-500 first-letter:uppercase">
          {formatLongDate(last.started_at)} · immersion {formatTime(last.started_at)} · sortie{' '}
          {end.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Stat label="Prof. max" value={formatDepth(last.max_depth_m)} />
          <Stat label="Durée" value={formatDuration(last.duration_min)} />
          <Stat label="Gaz" value={String(last.technical[TECH.gas] ?? 'Air ?')} />
        </dl>
        <p className="mt-3 text-sm text-slate-600">
          {since < 48 * 60 ? `Sortie de l’eau il y a ${formatInterval(since)}. ` : ''}
          {hadDecoStops(last) ? 'Paliers obligatoires. ' : ''}
          {dayBefore.length === 1 ? '1 autre plongée dans les 24 h précédentes.' : dayBefore.length > 1 ? `${dayBefore.length} autres plongées dans les 24 h précédentes.` : ''}
        </p>
      </Link>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-2">
      <dt className="text-[11px] font-semibold text-slate-500">{label}</dt>
      <dd className="truncate font-extrabold text-slate-900 tabular-nums">{value}</dd>
    </div>
  )
}

function EmergencyForm({ initial, onDone }: { initial: EmergencyData; onDone: () => void }) {
  const toast = useToast()
  const save = useSaveEmergencyCard()
  const [values, setValues] = useState<EmergencyData>(initial)
  const [contacts, setContacts] = useState<EmergencyContact[]>(initial.contacts?.length ? initial.contacts : [{ name: '', phone: '', relation: '' }])

  const setContact = (i: number, patch: Partial<EmergencyContact>) => setContacts((list) => list.map((c, j) => (j === i ? { ...c, ...patch } : c)))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const clean: EmergencyData = {}
    for (const f of MEDICAL_FIELDS) {
      const v = String(values[f.key] ?? '').trim().slice(0, 600)
      if (v) (clean as Record<string, string>)[f.key] = v
    }
    const list = contacts
      .map((c) => ({ name: c.name.trim().slice(0, 80), phone: c.phone.trim().slice(0, 40), relation: c.relation?.trim().slice(0, 40) || undefined }))
      .filter((c) => c.name || c.phone)
    if (list.some((c) => !c.name || !c.phone)) return toast.error('Chaque contact a besoin d’un nom et d’un téléphone.')
    if (list.length) clean.contacts = list
    try {
      await save.mutateAsync(clean)
      toast.success('Fiche d’urgence enregistrée. Elle reste disponible sans réseau.')
      onDone()
    } catch (err) {
      toast.error(navigator.onLine ? errorMessage(err) : 'Connexion requise pour enregistrer la fiche.')
    }
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-5 p-4 sm:p-6">
      <p className="rounded-2xl bg-ocean-50 p-3 text-sm text-ocean-800">
        Privée : vous seul la voyez. Tout est facultatif, ne renseignez que ce qui vous semble utile aux secours.
      </p>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-xs font-bold tracking-wider text-slate-400 uppercase">Personnes à prévenir</legend>
        {contacts.map((c, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-2xl bg-slate-50 p-3 sm:grid-cols-[1.2fr_1fr_0.8fr_auto]">
            <Input aria-label="Nom" placeholder="Nom" value={c.name} onChange={(e) => setContact(i, { name: e.target.value })} className="max-sm:col-span-1" />
            <button
              type="button"
              onClick={() => setContacts((l) => l.filter((_, j) => j !== i))}
              className="grid size-12 place-items-center rounded-2xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:order-last"
              aria-label="Retirer ce contact"
            >
              <Trash2 className="size-5" />
            </button>
            <Input aria-label="Téléphone" type="tel" inputMode="tel" placeholder="Téléphone" value={c.phone} onChange={(e) => setContact(i, { phone: e.target.value })} className="max-sm:col-span-2" />
            <Input aria-label="Lien" placeholder="Lien (conjoint, parent…)" value={c.relation ?? ''} onChange={(e) => setContact(i, { relation: e.target.value })} className="max-sm:col-span-2" />
          </div>
        ))}
        {contacts.length < 3 && (
          <Button variant="secondary" size="sm" className="self-start" icon={<Plus className="size-4" />} onClick={() => setContacts((l) => [...l, { name: '', phone: '', relation: '' }])}>
            Ajouter un contact
          </Button>
        )}
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-xs font-bold tracking-wider text-slate-400 uppercase">Informations utiles aux secours</legend>
        {MEDICAL_FIELDS.map((f) => (
          <Field key={f.key} label={f.label} optional className={f.multiline ? 'sm:col-span-2' : undefined}>
            {(p) =>
              f.multiline ? (
                <Textarea {...p} rows={2} className="min-h-20" maxLength={600} placeholder={f.placeholder} value={String(values[f.key] ?? '')} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
              ) : (
                <Input {...p} maxLength={200} type={f.key === 'insurance_phone' ? 'tel' : 'text'} placeholder={f.placeholder} value={String(values[f.key] ?? '')} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
              )
            }
          </Field>
        ))}
      </fieldset>

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onDone} disabled={save.isPending}>
          Annuler
        </Button>
        <Button type="submit" className="flex-[2]" loading={save.isPending}>
          Enregistrer
        </Button>
      </div>
    </form>
  )
}
