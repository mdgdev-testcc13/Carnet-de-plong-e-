import { useRef, useState } from 'react'
import { FileUp, Sparkles, Watch } from 'lucide-react'
import { ACCEPTED_IMPORT_TYPES, importDiveFile, type ImportedDive } from '@/lib/importers'
import { formatDepth, formatDuration, formatDate, formatTime } from '@/lib/format'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'

type Props = { onImport: (dive: ImportedDive) => void }

/**
 * BONUS facultatif : pré-remplir la plongée depuis un ordinateur de plongée.
 * Le carnet fonctionne exactement de la même façon sans ordinateur.
 */
export function ImportSheet({ onImport }: Props) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [choices, setChoices] = useState<ImportedDive[]>([])
  const input = useRef<HTMLInputElement>(null)

  const pick = (dive: ImportedDive) => {
    onImport(dive)
    setOpen(false)
    setChoices([])
  }

  async function onFile(file: File) {
    setBusy(true)
    setError(null)
    try {
      const dives = await importDiveFile(file)
      if (dives.length === 1) pick(dives[0]!)
      else setChoices(dives)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fichier illisible.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-3xl border border-dashed border-slate-300 bg-white/60 p-3.5 text-left transition hover:border-ocean-300 hover:bg-white"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-ocean-800 to-ocean-950 text-white">
          <Watch className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[15px] font-bold text-slate-900">
            Importer depuis un ordinateur
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 uppercase">Bonus</span>
          </span>
          <span className="block text-[13px] text-slate-500">Facultatif · Garmin Descent (.fit), Subsurface (.uddf)</span>
        </span>
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Importer depuis un ordinateur" description="Gadget facultatif : tous les champs restent modifiables.">
        <div className="flex flex-col gap-4">
          <ul className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
            <li>
              <strong className="text-slate-800">Garmin Descent</strong> : sur{' '}
              <span className="whitespace-nowrap">connect.garmin.com</span>, ouvrez l'activité › ⚙️ › <em>Exporter le fichier d'origine</em> (.zip
              accepté tel quel).
            </li>
            <li>
              <strong className="text-slate-800">Autres marques</strong> : exportez au format UDDF depuis Subsurface, Shearwater Cloud, MacDive…
            </li>
            <li className="flex items-start gap-1.5">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden />
              Date, heure, durée, profondeurs, température, gaz, pressions, GPS et <strong className="text-slate-800">profil</strong> sont
              pré-remplis.
            </li>
          </ul>

          {choices.length > 1 ? (
            <div>
              <p className="mb-2 text-sm font-semibold text-slate-700">Le fichier contient {choices.length} plongées : laquelle ?</p>
              <ul className="flex flex-col gap-2">
                {choices.map((d, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => pick(d)} className="card flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-slate-50">
                      <span className="text-sm font-semibold">
                        {d.startedAt ? `${formatDate(d.startedAt)} · ${formatTime(d.startedAt)}` : `Plongée ${i + 1}`}
                      </span>
                      <span className="text-sm text-slate-500 tabular-nums">
                        {formatDepth(d.maxDepth)} · {formatDuration(d.durationMin)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Button size="lg" loading={busy} icon={<FileUp className="size-5" />} onClick={() => input.current?.click()}>
              Choisir un fichier
            </Button>
          )}
          {error && (
            <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </p>
          )}
          <input
            ref={input}
            type="file"
            accept={ACCEPTED_IMPORT_TYPES}
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void onFile(f)
            }}
          />
        </div>
      </Modal>
    </>
  )
}
