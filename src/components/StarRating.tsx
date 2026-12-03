import { Star } from 'lucide-react'
import { cn } from './ui/cn'

const LABELS = ['Décevante', 'Moyenne', 'Bonne', 'Très bonne', 'Inoubliable']

/** Saisie de l'appréciation (1 à 5 étoiles) ; un second appui sur la même étoile l'efface. */
export function StarRatingInput({ value, onChange, id }: { value: number | null; onChange: (v: number | null) => void; id?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div id={id} role="radiogroup" aria-label="Appréciation" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => {
          const on = (value ?? 0) >= n
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} étoile${n > 1 ? 's' : ''} : ${LABELS[n - 1]}`}
              onClick={() => onChange(value === n ? null : n)}
              className="grid size-11 place-items-center rounded-xl transition hover:bg-amber-50 active:scale-90"
            >
              <Star className={cn('size-7 transition', on ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} strokeWidth={1.8} />
            </button>
          )
        })}
      </div>
      <span className="text-sm font-semibold text-slate-500">{value ? LABELS[value - 1] : 'Non notée'}</span>
    </div>
  )
}

export function StarRatingView({ value, className, size = 'sm' }: { value: number | null | undefined; className?: string; size?: 'sm' | 'md' | 'compact' }) {
  if (!value) return null
  if (size === 'compact')
    return (
      <span
        className={cn('inline-flex items-center gap-0.5 text-xs font-bold text-amber-700', className)}
        role="img"
        aria-label={`${value} sur 5 : ${LABELS[value - 1]}`}
        title={LABELS[value - 1]}
      >
        <Star className="size-3.5 fill-amber-400 text-amber-400" strokeWidth={1.8} aria-hidden />
        {value}
      </span>
    )
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} role="img" aria-label={`${value} sur 5 : ${LABELS[value - 1]}`} title={LABELS[value - 1]}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn(size === 'sm' ? 'size-3.5' : 'size-5', n <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} strokeWidth={1.8} aria-hidden />
      ))}
    </span>
  )
}
