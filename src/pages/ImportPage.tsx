import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Download, FileSpreadsheet, History, ListPlus, Plus, Trash2, Upload } from 'lucide-react'
import { useDiveLog } from '@/hooks/useDives'
import { useProfile, useUpdateProfile } from '@/hooks/useProfile'
import { supabase } from '@/lib/supabase'
import { invalidateDiveData } from '@/lib/queryClient'
import { csvTemplate, importDivesCsv, isDuplicate, type CsvImportResult } from '@/lib/csvImport'
import { errorMessage } from '@/lib/errors'
import { formatDate, formatDepth, formatDuration, parseDecimal, plural, toDateInput } from '@/lib/format'
import type { DiveInput } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { Field, Input, UnitInput } from '@/components/ui/Field'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'

/** Enregistre des plongées par lots (le tampon du passeport est apposé pour chacune). */
async function insertMany(dives: DiveInput[], onProgress: (done: number) => void): Promise<{ ok: number; failed: number }> {
  const sorted = [...dives].sort((a, b) => a.started_at.localeCompare(b.started_at))
  let ok = 0
  let failed = 0
  for (let i = 0; i < sorted.length; i += 50) {
    const batch = sorted.slice(i, i + 50).map((d) => ({ id: crypto.randomUUID(), ...d }))
    const { error } = await supabase.from('dives').insert(batch)
    if (!error) ok += batch.length
    else {
      // Un lot refusé : on retente ligne par ligne pour sauver les plongées valides
      for (const row of batch) {
        const { error: e } = await supabase.from('dives').insert(row)
        if (e) failed++
        else ok++
      }
    }
    onProgress(ok + failed)
  }
  await invalidateDiveData()
  return { ok, failed }
}

export default function ImportPage() {
  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader back title="Mon historique" subtitle="Reprendre un carnet papier ou une autre application" />
      <PriorHistory />
      <CsvImport />
      <QuickEntry />
    </div>
  )
}

function PriorHistory() {
  const toast = useToast()
  const { data: profile } = useProfile()
  const update = useUpdateProfile()
  const [dives, setDives] = useState(String(profile?.prior_dives ?? 0))
  const [hours, setHours] = useState(String(Math.floor((profile?.prior_minutes ?? 0) / 60)))
  const [minutes, setMinutes] = useState(String((profile?.prior_minutes ?? 0) % 60))
  const [synced, setSynced] = useState(profile?.updated_at)

  // Valeurs du serveur arrivées après l'affichage
  if (profile?.updated_at !== synced) {
    setSynced(profile?.updated_at)
    setDives(String(profile?.prior_dives ?? 0))
    setHours(String(Math.floor((profile?.prior_minutes ?? 0) / 60)))
    setMinutes(String((profile?.prior_minutes ?? 0) % 60))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const d = parseDecimal(dives || '0')
    const h = parseDecimal(hours || '0')
    const m = parseDecimal(minutes || '0')
    if (d === null || h === null || m === null || d < 0 || h < 0 || m < 0 || !Number.isInteger(d)) return toast.error('Saisissez des nombres positifs.')
    const total = Math.round(h * 60 + m)
    if (d > 20000 || total > 2_000_000) return toast.error('Valeurs trop grandes.')
    try {
      await update.mutateAsync({ prior_dives: d, prior_minutes: total })
      toast.success('Historique enregistré : vos totaux, numéros de plongée et badges en tiennent compte.')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <section>
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <History className="size-4" aria-hidden /> Avant ce carnet
        </span>
      </SectionTitle>
      <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-4 sm:p-5">
        <p className="text-sm text-slate-600">
          Pas envie de tout ressaisir ? Indiquez simplement le nombre de plongées et le temps total de votre ancien carnet : ils s’ajoutent à vos
          statistiques, et la numérotation continue à la suite.
        </p>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Plongées">{(p) => <UnitInput {...p} unit="pl." inputMode="numeric" value={dives} onChange={(e) => setDives(e.target.value)} />}</Field>
          <Field label="Heures">{(p) => <UnitInput {...p} unit="h" inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value)} />}</Field>
          <Field label="Minutes">{(p) => <UnitInput {...p} unit="min" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />}</Field>
        </div>
        <Button type="submit" className="self-start" loading={update.isPending}>
          Enregistrer
        </Button>
      </form>
    </section>
  )
}

function CsvImport() {
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const { data: existing } = useDiveLog()
  const [result, setResult] = useState<(CsvImportResult & { duplicates: number; fileName: string }) | null>(null)
  const [progress, setProgress] = useState<string | null>(null)

  async function onFile(file: File | undefined) {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return toast.error('Fichier trop volumineux (5 Mo maximum).')
    const buffer = await file.arrayBuffer()
    // UTF-8 par défaut ; repli Windows-1252 pour les vieux exports Excel
    let text = new TextDecoder('utf-8').decode(buffer)
    if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buffer)
    const r = importDivesCsv(text)
    const dives = r.dives.filter((d) => !isDuplicate(d, existing ?? []))
    setResult({ ...r, dives, duplicates: r.dives.length - dives.length, fileName: file.name })
  }

  async function run() {
    if (!result?.dives.length) return
    const total = result.dives.length
    setProgress(`0 / ${total}`)
    try {
      const rows = result.dives.map((d) => {
        const { line, ...dive } = d
        void line
        return dive
      })
      const { ok, failed } = await insertMany(rows, (n) => setProgress(`${n} / ${total}`))
      if (failed) toast.error(`${plural(ok, 'plongée importée', 'plongées importées')}, ${plural(failed, 'refusée')}.`)
      else toast.success(`${plural(ok, 'plongée importée', 'plongées importées')}, avec ${ok > 1 ? 'leurs tampons' : 'son tampon'}.`)
      setResult(null)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setProgress(null)
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([csvTemplate()], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'modele-carnet-de-plongee.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section>
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <FileSpreadsheet className="size-4" aria-hidden /> Importer un tableur
        </span>
      </SectionTitle>
      <div className="card flex flex-col gap-4 p-4 sm:p-5">
        <p className="text-sm text-slate-600">
          Fichier CSV (Excel, Numbers, Google Sheets, autre application de plongée). Colonnes reconnues automatiquement : date, heure, durée,
          profondeur, site, lieu, binôme, structure, mélange, notes… Une plongée par ligne.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Upload className="size-4" />} onClick={() => input.current?.click()} disabled={Boolean(progress)}>
            Choisir un fichier
          </Button>
          <Button variant="secondary" icon={<Download className="size-4" />} onClick={downloadTemplate}>
            Télécharger le modèle
          </Button>
        </div>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="hidden"
          onChange={(e) => {
            void onFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />

        {result && (
          <div className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4">
            <p className="text-sm font-bold text-slate-900">{result.fileName}</p>
            <ul className="text-sm text-slate-600">
              <li>
                <strong className="text-emerald-700">{result.dives.length}</strong> {result.dives.length > 1 ? 'plongées prêtes' : 'plongée prête'} à importer
              </li>
              {result.duplicates > 0 && <li>{result.duplicates} déjà présente(s) dans votre carnet (ignorée·s)</li>}
              {result.errors.length > 0 && <li className="text-rose-700">{result.errors.length} ligne(s) ignorée(s)</li>}
              {result.ignored.length > 0 && <li className="text-slate-400">Colonnes non reconnues : {result.ignored.join(', ')}</li>}
            </ul>
            {result.errors.length > 0 && (
              <details className="text-xs text-slate-500">
                <summary className="cursor-pointer font-semibold">Détail des lignes ignorées</summary>
                <ul className="mt-1 max-h-40 overflow-auto">
                  {result.errors.slice(0, 100).map((e) => (
                    <li key={e.line}>
                      Ligne {e.line} : {e.message}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {result.dives.length > 0 && (
              <>
                <ul className="max-h-48 divide-y divide-slate-200 overflow-auto rounded-xl bg-white text-sm">
                  {result.dives.slice(0, 50).map((d) => (
                    <li key={d.line} className="flex justify-between gap-2 px-3 py-2">
                      <span className="truncate font-semibold text-slate-800">{d.site_name}</span>
                      <span className="shrink-0 text-slate-500 tabular-nums">
                        {formatDate(d.started_at)} · {formatDepth(d.max_depth_m)} · {formatDuration(d.duration_min)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <Button variant="secondary" className="flex-1" onClick={() => setResult(null)} disabled={Boolean(progress)}>
                    Annuler
                  </Button>
                  <Button className="flex-[2]" onClick={run} loading={Boolean(progress)}>
                    {progress ? `Import ${progress}` : `Importer ${plural(result.dives.length, 'plongée')}`}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

type Row = { key: string; date: string; site: string; depth: string; duration: string }
const emptyRow = (): Row => ({ key: crypto.randomUUID(), date: toDateInput(new Date()), site: '', depth: '', duration: '' })

function QuickEntry() {
  const toast = useToast()
  const [rows, setRows] = useState<Row[]>(() => [emptyRow()])
  const [busy, setBusy] = useState(false)
  const set = (key: string, patch: Partial<Row>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const filled = rows.filter((r) => r.site.trim() || r.depth || r.duration)
    const dives: DiveInput[] = []
    for (const [i, r] of filled.entries()) {
      const depth = parseDecimal(r.depth)
      const duration = parseDecimal(r.duration)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !r.site.trim() || depth === null || depth < 0 || depth > 350 || duration === null || duration < 1 || duration > 1440) {
        return toast.error(`Ligne ${i + 1} : date, site, profondeur (0–350 m) et durée (1–1440 min) sont requis.`)
      }
      dives.push({
        started_at: `${r.date}T10:00:00`,
        duration_min: Math.round(duration),
        max_depth_m: Math.round(depth * 10) / 10,
        site_name: r.site.trim().slice(0, 120),
        location: null,
        latitude: null,
        longitude: null,
        map_url: null,
        buddy: null,
        dive_center: null,
        notes: null,
        technical: {},
        country_code: null,
        species: [],
      })
    }
    if (!dives.length) return
    setBusy(true)
    try {
      const { ok, failed } = await insertMany(dives, () => undefined)
      if (failed) toast.error(`${plural(ok, 'plongée ajoutée', 'plongées ajoutées')}, ${plural(failed, 'refusée')}.`)
      else toast.success(`${plural(ok, 'plongée ajoutée', 'plongées ajoutées')}. Complétez-${ok > 1 ? 'les' : 'la'} quand vous voulez depuis le carnet.`)
      setRows([emptyRow()])
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <ListPlus className="size-4" aria-hidden /> Saisie rapide
        </span>
      </SectionTitle>
      <form onSubmit={onSubmit} className="card flex flex-col gap-3 p-4 sm:p-5">
        <p className="text-sm text-slate-600">
          Recopiez votre carnet papier ligne par ligne, l’essentiel seulement. Le reste pourra être ajouté ensuite (
          <Link to="/dives" className="font-semibold text-ocean-700 underline">
            carnet
          </Link>
          ).
        </p>
        {rows.map((r, i) => (
          <div key={r.key} className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-2xl bg-slate-50 p-3 sm:grid-cols-[9rem_1fr_6rem_6rem_auto]">
            <Input aria-label={`Date ligne ${i + 1}`} type="date" value={r.date} onChange={(e) => set(r.key, { date: e.target.value })} className="max-sm:col-span-2" />
            <button
              type="button"
              onClick={() => setRows((l) => (l.length > 1 ? l.filter((x) => x.key !== r.key) : [emptyRow()]))}
              className="grid size-12 place-items-center rounded-2xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:order-last"
              aria-label={`Retirer la ligne ${i + 1}`}
            >
              <Trash2 className="size-5" />
            </button>
            <Input aria-label={`Site ligne ${i + 1}`} placeholder="Site" maxLength={120} value={r.site} onChange={(e) => set(r.key, { site: e.target.value })} className="max-sm:col-span-3" />
            <UnitInput aria-label={`Profondeur ligne ${i + 1}`} unit="m" placeholder="20" value={r.depth} onChange={(e) => set(r.key, { depth: e.target.value })} />
            <UnitInput aria-label={`Durée ligne ${i + 1}`} unit="min" inputMode="numeric" placeholder="45" value={r.duration} onChange={(e) => set(r.key, { duration: e.target.value })} className="max-sm:col-span-1" />
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            icon={<Plus className="size-4" />}
            onClick={() => setRows((l) => [...l, { ...emptyRow(), date: l[l.length - 1]?.date ?? emptyRow().date }])}
            disabled={rows.length >= 30}
          >
            Ligne suivante
          </Button>
          <Button type="submit" loading={busy} className="ml-auto">
            Ajouter au carnet
          </Button>
        </div>
      </form>
    </section>
  )
}
