import { useCallback, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, BadgeCheck, CalendarClock, Clock, MapPin, ShieldCheck, TriangleAlert } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { formatDate, formatDepth, formatDuration, formatInstant, formatTime } from '@/lib/format'
import { countryFlag } from '@/lib/countries'
import { formatTechnicalValue, technicalLabel, TECH } from '@/lib/technical-fields'
import type { TechnicalParams } from '@/lib/types'
import { Logo } from '@/components/Brand'
import { SignaturePad } from '@/components/SignaturePad'
import { Button } from '@/components/ui/Button'
import { ChipSelect } from '@/components/ui/ChipSelect'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { FullPageSpinner } from '@/components/ui/Feedback'

const QUALIFICATIONS = ['E2', 'E3', 'E4 / MF1', 'MF2', 'Guide de palanquée', 'Directeur de plongée', 'Instructeur PADI']

/** Page publique (sans compte) : le moniteur consulte la plongée et la signe. */
export default function ValidatePage() {
  const { token = '' } = useParams()
  const valid = /^[0-9a-f-]{36}$/i.test(token)
  const request = useQuery({
    queryKey: ['validation-request', token],
    enabled: valid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_validation_request', { p_token: token })
      if (error) throw error
      return data?.[0] ?? null
    },
    retry: 1,
  })

  const [name, setName] = useState('')
  const [qualification, setQualification] = useState('')
  const [licence, setLicence] = useState('')
  const [comment, setComment] = useState('')
  const [signature, setSignature] = useState<string | null>(null)
  const [certify, setCertify] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const onSignature = useCallback((p: string | null) => setSignature(p), [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return setError('Indiquez votre nom.')
    if (!signature) return setError('Signez dans le cadre.')
    if (!certify) return setError('Cochez la case de certification.')
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('sign_validation', {
      p_token: token,
      p_signer_name: name.trim(),
      p_signer_qualification: qualification.trim(),
      p_signer_licence: licence.trim(),
      p_comment: comment.trim(),
      p_signature_svg: signature,
    })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    if (data !== 'signed') return setError('Cette demande a expiré ou a déjà été signée.')
    setDone(true)
  }

  const r = request.data
  const technical = (r?.technical ?? {}) as TechnicalParams
  const highlights = [TECH.diveType, TECH.role, 'deco_stops', TECH.gas].filter((k) => technical[k] !== undefined)

  return (
    <div className="min-h-dvh bg-foam px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-12">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 flex items-center gap-3">
          <Logo className="size-10" />
          <div className="leading-tight">
            <p className="font-extrabold">Carnet de plongée</p>
            <p className="text-sm text-slate-500">Validation par un moniteur</p>
          </div>
        </div>

        {!valid || (request.isSuccess && !r) ? (
          <Notice icon={<TriangleAlert className="size-7" />} title="Lien invalide" text="Ce lien de validation n'existe pas ou a été annulé." />
        ) : request.isPending ? (
          <FullPageSpinner />
        ) : request.isError ? (
          <Notice icon={<TriangleAlert className="size-7" />} title="Chargement impossible" text={errorMessage(request.error)} />
        ) : done ? (
          <Notice
            tone="success"
            icon={<BadgeCheck className="size-8" />}
            title="Merci, plongée validée !"
            text={`Votre signature apparaît maintenant dans le carnet de ${r!.diver_name}.`}
          />
        ) : (
          <>
            {r!.kind === 'skill' ? (
              /* Objectif de formation à valider */
              <section className="card overflow-hidden">
                <div className="bg-gradient-to-br from-ocean-950 via-ocean-800 to-[#1a6fa8] p-5 text-white">
                  <p className="text-sm font-semibold text-lagoon-300">
                    {r!.diver_name} · objectif de formation {r!.skill_level ? `· ${r!.skill_level}` : ''}
                  </p>
                  <h1 className="mt-1 text-2xl leading-tight font-extrabold">{r!.skill_label}</h1>
                </div>
                <p className="p-4 text-sm text-slate-600">
                  En signant, vous attestez que {r!.diver_name} maîtrise cet objectif de formation.
                </p>
              </section>
            ) : (
              /* Récapitulatif de la plongée */
              <section className="card overflow-hidden">
                <div className="bg-gradient-to-br from-ocean-950 via-ocean-800 to-[#1a6fa8] p-5 text-white">
                  <p className="text-sm font-semibold text-lagoon-300">
                    {r!.diver_name} · plongée n° {r!.dive_number}
                  </p>
                  <h1 className="mt-1 text-2xl leading-tight font-extrabold">{r!.site_name}</h1>
                  {(r!.location || r!.country_code) && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-white/80">
                      {r!.country_code ? <span aria-hidden>{countryFlag(r!.country_code)}</span> : <MapPin className="size-4" aria-hidden />}
                      {r!.location}
                    </p>
                  )}
                </div>
                <dl className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 text-center">
                  <Info icon={<CalendarClock className="size-4" />} label={r!.started_at ? formatDate(r!.started_at) : '—'} value={r!.started_at ? formatTime(r!.started_at) : '—'} />
                  <Info icon={<ArrowDown className="size-4" />} label="Prof. max" value={formatDepth(Number(r!.max_depth_m))} />
                  <Info icon={<Clock className="size-4" />} label="Durée" value={formatDuration(r!.duration_min ?? 0)} />
                </dl>
                {(highlights.length > 0 || r!.buddy || r!.dive_center) && (
                  <ul className="flex flex-col gap-1 p-4 text-sm text-slate-600">
                    {highlights.map((k) => (
                      <li key={k}>
                        <span className="text-slate-400">{technicalLabel(k)} :</span> {formatTechnicalValue(k, technical[k]!)}
                      </li>
                    ))}
                    {r!.buddy && (
                      <li>
                        <span className="text-slate-400">Palanquée :</span> {r!.buddy}
                      </li>
                    )}
                    {r!.dive_center && (
                      <li>
                        <span className="text-slate-400">Structure :</span> {r!.dive_center}
                      </li>
                    )}
                  </ul>
                )}
              </section>
            )}

            {r!.status === 'signed' ? (
              <Notice
                tone="success"
                icon={<BadgeCheck className="size-8" />}
                title="Déjà validée"
                text={`Signée par ${r!.signer_name}${r!.signed_at ? ` le ${formatInstant(r!.signed_at)}` : ''}.`}
              />
            ) : r!.status === 'expired' ? (
              <Notice icon={<TriangleAlert className="size-7" />} title="Lien expiré" text="Demandez au plongeur de générer un nouveau QR code." />
            ) : (
              <form onSubmit={onSubmit} noValidate className="card mt-5 flex flex-col gap-4 p-5">
                <h2 className="text-lg font-bold">{r!.kind === 'skill' ? "Valider l'objectif" : 'Signer la plongée'}</h2>
                <Field label="Nom et prénom">
                  {(p) => <Input {...p} autoComplete="name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />}
                </Field>
                <Field label="Qualification" optional>
                  {(p) => <ChipSelect id={p.id} options={QUALIFICATIONS} value={qualification} onChange={setQualification} placeholder="ex. MF1" />}
                </Field>
                <Field label="N° de licence" optional>
                  {(p) => <Input {...p} maxLength={60} value={licence} onChange={(e) => setLicence(e.target.value)} />}
                </Field>
                <Field label="Commentaire" optional>
                  {(p) => <Textarea {...p} rows={2} maxLength={500} placeholder="ex. Exercices réalisés, remarques…" value={comment} onChange={(e) => setComment(e.target.value)} />}
                </Field>
                <div>
                  <p className="mb-1.5 text-sm font-semibold text-slate-700">Signature</p>
                  <SignaturePad onChange={onSignature} />
                </div>
                <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">
                  <input type="checkbox" checked={certify} onChange={(e) => setCertify(e.target.checked)} className="mt-0.5 size-5 accent-ocean-600" />
                  {r!.kind === 'skill'
                    ? "Je certifie avoir évalué cet objectif de formation et le valide."
                    : 'Je certifie avoir encadré ou dirigé cette plongée et en valide le contenu.'}
                </label>
                {error && (
                  <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                    {error}
                  </p>
                )}
                <Button type="submit" size="lg" loading={busy} icon={<ShieldCheck className="size-5" />}>
                  {r!.kind === 'skill' ? "Valider l'objectif" : 'Valider la plongée'}
                </Button>
                <p className="text-center text-xs text-slate-400">Lien valable jusqu'au {formatInstant(r!.expires_at)}. Signature unique.</p>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="p-3">
      <dt className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-500 first-letter:uppercase">
        <span className="text-ocean-500">{icon}</span>
        <span className="truncate">{label}</span>
      </dt>
      <dd className="mt-0.5 text-lg font-extrabold text-slate-900">{value}</dd>
    </div>
  )
}

function Notice({ icon, title, text, tone }: { icon: React.ReactNode; title: string; text: string; tone?: 'success' }) {
  return (
    <div className="card mt-5 flex flex-col items-center p-8 text-center">
      <div className={`mb-4 grid size-16 place-items-center rounded-3xl ${tone === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
        {icon}
      </div>
      <h2 className="text-xl font-extrabold">{title}</h2>
      <p className="mt-1 text-[15px] text-slate-500">{text}</p>
    </div>
  )
}
