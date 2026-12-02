import { useMemo, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { countryFlag, countryName, countryOptions } from '@/lib/countries'
import { Modal } from './ui/Modal'

type Props = {
  id?: string
  value: string | null
  onChange: (code: string | null) => void
  /** Pays souvent utilisés, proposés en premier */
  suggestions?: string[]
}

/** Choix du pays (avec recherche) : il alimente les visas du passeport. */
export function CountrySelect({ id, value, onChange, suggestions = [] }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const options = useMemo(() => countryOptions(), [])
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const filtered = query ? options.filter((o) => norm(o.name).includes(norm(query)) || o.code === query.toUpperCase()) : options
  const quick = [...new Set(suggestions)].filter(Boolean).slice(0, 6)

  const choose = (code: string | null) => {
    onChange(code)
    setOpen(false)
    setQuery('')
  }

  return (
    <>
      <div className="flex gap-2">
        <button
          id={id}
          type="button"
          onClick={() => setOpen(true)}
          className="input flex items-center gap-2 text-left"
          aria-haspopup="dialog"
        >
          <span className="text-xl leading-none">{value ? countryFlag(value) : '🌍'}</span>
          <span className={value ? 'flex-1 truncate text-slate-900' : 'flex-1 truncate text-slate-400'}>
            {value ? countryName(value) : 'Choisir un pays'}
          </span>
          <ChevronDown className="size-4 text-slate-400" aria-hidden />
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="grid size-12 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
            aria-label="Retirer le pays"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Pays de la plongée">
        <div className="sticky top-0 z-10 -mx-1 bg-white px-1 pb-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un pays"
              className="input pl-12"
              aria-label="Rechercher un pays"
            />
          </div>
          {!query && quick.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {quick.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => choose(code)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-sm font-medium hover:bg-ocean-50"
                >
                  <span>{countryFlag(code)}</span>
                  {countryName(code)}
                </button>
              ))}
            </div>
          )}
        </div>
        <ul className="-mx-2 flex flex-col">
          {filtered.map((o) => (
            <li key={o.code}>
              <button
                type="button"
                onClick={() => choose(o.code)}
                className={`flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left text-[15px] hover:bg-slate-50 ${o.code === value ? 'bg-ocean-50 font-semibold text-ocean-800' : 'text-slate-800'}`}
              >
                <span className="text-xl leading-none">{countryFlag(o.code)}</span>
                {o.name}
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="px-2 py-6 text-center text-sm text-slate-500">Aucun pays trouvé.</li>}
        </ul>
      </Modal>
    </>
  )
}
