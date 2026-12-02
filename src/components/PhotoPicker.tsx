import { useEffect, useMemo, useRef } from 'react'
import { ImagePlus, X } from 'lucide-react'
import type { DivePhoto } from '@/lib/types'
import { FadeImage } from './SignedImage'

type Props = {
  existing: DivePhoto[]
  existingUrls: Record<string, string> | undefined
  onRemoveExisting: (photo: DivePhoto) => void
  removingId?: string | null
  files: File[]
  onFilesChange: (files: File[]) => void
}

const MAX_FILES = 20

/** Sélection de photos (galerie ou appareil photo) avec aperçus. */
export function PhotoPicker({ existing, existingUrls, onRemoveExisting, removingId, files, onFilesChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])

  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {existing.map((photo) => (
        <div key={photo.id} className="relative">
          <FadeImage src={existingUrls?.[photo.storage_path]} className="aspect-square rounded-2xl" />
          <RemoveButton
            label="Supprimer cette photo"
            disabled={removingId === photo.id}
            onClick={() => onRemoveExisting(photo)}
          />
        </div>
      ))}
      {files.map((file, i) => (
        <div key={`${file.name}-${i}`} className="relative">
          <img src={previews[i]} alt="" className="aspect-square w-full rounded-2xl object-cover ring-2 ring-lagoon-400" />
          <span className="absolute bottom-1.5 left-1.5 rounded-md bg-lagoon-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
            Nouvelle
          </span>
          <RemoveButton label="Retirer cette photo" onClick={() => onFilesChange(files.filter((_, j) => j !== i))} />
        </div>
      ))}
      {existing.length + files.length < MAX_FILES && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 text-slate-500 transition hover:border-ocean-400 hover:bg-ocean-50 hover:text-ocean-700"
        >
          <ImagePlus className="size-6" aria-hidden />
          <span className="text-xs font-semibold">Ajouter</span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? [])
          onFilesChange([...files, ...picked].slice(0, MAX_FILES - existing.length))
          e.target.value = ''
        }}
      />
    </div>
  )
}

function RemoveButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="absolute -top-1.5 -right-1.5 grid size-7 place-items-center rounded-full bg-slate-900 text-white shadow-md ring-2 ring-white transition hover:bg-rose-600 disabled:opacity-50"
    >
      <X className="size-4" />
    </button>
  )
}
