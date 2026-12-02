import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { cn } from './cn'

type TagSelectProps = {
  id?: string
  options: string[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  /** Nombre maximum de valeurs */
  max?: number
  'aria-describedby'?: string
}

/** Sélection multiple en un tap (ex. Bateau + Nuit + Épave), avec ajout libre. */
export function TagSelect({ id, options, value, onChange, placeholder = 'Autre valeur', max = 12, ...aria }: TagSelectProps) {
  const [draft, setDraft] = useState('')
  const custom = value.filter((v) => !options.includes(v))
  const all = [...options, ...custom]

  const toggle = (option: string) =>
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option].slice(0, max))

  const add = () => {
    const clean = draft.trim().slice(0, 40)
    if (clean && !value.includes(clean)) onChange([...value, clean].slice(0, max))
    setDraft('')
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2" role="group">
        {all.map((option) => {
          const selected = value.includes(option)
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(option)}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition',
                selected
                  ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50',
              )}
            >
              {selected && <Check className="size-3.5" aria-hidden />}
              {option}
            </button>
          )
        })}
      </div>
      <div className="flex gap-2">
        <input
          id={id}
          className="input h-10 text-[15px]"
          value={draft}
          maxLength={40}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          {...aria}
        />
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim()}
          className="grid size-10 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          aria-label="Ajouter"
        >
          <Plus className="size-5" />
        </button>
      </div>
    </div>
  )
}
