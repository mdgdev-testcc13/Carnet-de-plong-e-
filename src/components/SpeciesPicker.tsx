import { useMemo, useState } from 'react'
import { Check, Plus, Search, X } from 'lucide-react'
import { SPECIES_CATALOG, SPECIES_GROUPS, speciesEmoji, type SpeciesGroup } from '@/lib/species'
import { cn } from './ui/cn'

type Props = {
  value: string[]
  onChange: (value: string[]) => void
  /** Espèces déjà observées dans le carnet : proposées en premier */
  recent?: string[]
}

/** Espèces observées : recherche, catégories, saisie libre. */
export function SpeciesPicker({ value, onChange, recent = [] }: Props) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<SpeciesGroup | 'recent'>(recent.length ? 'recent' : 'fish')
  const has = (name: string) => value.some((v) => v.toLowerCase() === name.toLowerCase())
  const toggle = (name: string) =>
    onChange(has(name) ? value.filter((v) => v.toLowerCase() !== name.toLowerCase()) : [...value, name].slice(0, 80))

  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const list = useMemo(() => {
    if (query.trim()) {
      const q = norm(query.trim())
      const names = [...new Set([...recent, ...SPECIES_CATALOG.map((s) => s.name)])]
      return names.filter((n) => norm(n).includes(q)).slice(0, 30)
    }
    if (group === 'recent') return recent.slice(0, 30)
    return SPECIES_CATALOG.filter((s) => s.group === group).map((s) => s.name)
  }, [query, group, recent])

  const exact = list.some((n) => norm(n) === norm(query.trim()))

  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Espèces sélectionnées">
          {value.map((name) => (
            <span key={name} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-teal-600 pr-1.5 pl-3 text-sm font-medium text-white">
              <span aria-hidden>{speciesEmoji(name)}</span>
              {name}
              <button type="button" onClick={() => toggle(name)} className="grid size-6 place-items-center rounded-full hover:bg-white/20" aria-label={`Retirer ${name}`}>
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim()) {
              e.preventDefault()
              if (!has(query.trim())) toggle(query.trim().slice(0, 60))
              setQuery('')
            }
          }}
          placeholder="Mérou, poulpe, raie manta…"
          className="input pl-12"
          aria-label="Rechercher une espèce"
        />
      </div>

      {!query && (
        <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {[...(recent.length ? [{ id: 'recent' as const, label: 'Déjà vues', emoji: '⭐' }] : []), ...SPECIES_GROUPS].map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition',
                group === g.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
              )}
            >
              {g.emoji} {g.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {list.map((name) => {
          const selected = has(name)
          return (
            <button
              key={name}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(name)}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition',
                selected ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300',
              )}
            >
              {selected ? <Check className="size-3.5" aria-hidden /> : <span aria-hidden>{speciesEmoji(name)}</span>}
              {name}
            </button>
          )
        })}
        {query.trim() && !exact && (
          <button
            type="button"
            onClick={() => {
              toggle(query.trim().slice(0, 60))
              setQuery('')
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-teal-400 px-3 text-sm font-semibold text-teal-700 hover:bg-teal-50"
          >
            <Plus className="size-3.5" aria-hidden /> Ajouter « {query.trim()} »
          </button>
        )}
      </div>
    </div>
  )
}
