import { useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import { CLUBS, clubLabel, findClub } from '@/lib/clubs'
import { cn } from './ui/cn'

/**
 * Logo d'un club connu (image transparente). Sur un fond foncé, `onDark` ajoute
 * un support couleur papier pour que les parties noires restent lisibles.
 */
export function ClubLogo({ logo, className, onDark }: { logo: string; className?: string; onDark?: boolean }) {
  return (
    <img
      src={logo}
      alt=""
      className={cn('shrink-0 object-contain', onDark && 'rounded-xl bg-paper p-0.5', className)}
      draggable={false}
    />
  )
}

type Props = { id?: string; value: string; onChange: (value: string) => void }

/** Choix du club : un club de la liste (avec logo) ou n'importe quel nom saisi. */
export function ClubPicker({ id, value, onChange }: Props) {
  const known = findClub(value)
  const [custom, setCustom] = useState(Boolean(value) && !known)

  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {CLUBS.map((club) => {
          const selected = known?.id === club.id
          return (
            <button
              key={club.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setCustom(false)
                onChange(selected ? '' : clubLabel(club))
              }}
              className={cn(
                'flex items-center gap-3 rounded-2xl border-2 p-2.5 text-left transition',
                selected ? 'border-ocean-500 bg-ocean-50' : 'border-slate-200 bg-white hover:border-ocean-300',
              )}
            >
              <ClubLogo logo={club.logo} className="size-12" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-slate-900">{club.name}</span>
                <span className="block truncate text-xs text-slate-500">{club.fullName}</span>
              </span>
              {selected && (
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ocean-600 text-white">
                  <Check className="size-3.5" aria-hidden />
                </span>
              )}
            </button>
          )
        })}
        <button
          type="button"
          aria-pressed={custom}
          onClick={() => {
            setCustom(true)
            if (known) onChange('')
          }}
          className={cn(
            'flex items-center gap-3 rounded-2xl border-2 border-dashed p-2.5 text-left transition',
            custom ? 'border-ocean-500 bg-ocean-50' : 'border-slate-300 hover:border-ocean-300',
          )}
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">
            <Pencil className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-slate-900">Autre club</span>
            <span className="block text-xs text-slate-500">Saisir son nom</span>
          </span>
        </button>
      </div>
      {custom && (
        <input
          id={id}
          className="input"
          maxLength={120}
          autoFocus={!value}
          placeholder="Nom de votre club"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  )
}
