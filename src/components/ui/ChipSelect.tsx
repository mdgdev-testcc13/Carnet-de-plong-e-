import { useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import { cn } from './cn'

type ChipSelectProps = {
  id?: string
  options: string[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  'aria-describedby'?: string
}

/**
 * Suggestions en un tap + saisie libre (« Autre… »).
 * Pensé pour le pouce : gros boutons, pas de liste déroulante.
 */
export function ChipSelect({ id, options, value, onChange, placeholder = 'Saisir une valeur', ...aria }: ChipSelectProps) {
  const isCustom = value !== '' && !options.includes(value)
  const [editing, setEditing] = useState(isCustom)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2" role="group">
        {options.map((option) => {
          const selected = option === value
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setEditing(false)
                onChange(selected ? '' : option)
              }}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition',
                selected
                  ? 'border-ocean-600 bg-ocean-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-ocean-300 hover:bg-ocean-50',
              )}
            >
              {selected && <Check className="size-3.5" aria-hidden />}
              {option}
            </button>
          )
        })}
        <button
          type="button"
          aria-pressed={editing || isCustom}
          onClick={() => {
            setEditing(true)
            if (!isCustom) onChange('')
          }}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed px-3.5 text-sm font-medium transition',
            editing || isCustom
              ? 'border-ocean-500 bg-ocean-50 text-ocean-700'
              : 'border-slate-300 text-slate-500 hover:border-ocean-300 hover:text-ocean-700',
          )}
        >
          <Pencil className="size-3.5" aria-hidden />
          Autre…
        </button>
      </div>
      {(editing || isCustom) && (
        <input
          id={id}
          className="input"
          value={value}
          maxLength={80}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={editing && !isCustom}
          {...aria}
        />
      )}
    </div>
  )
}
