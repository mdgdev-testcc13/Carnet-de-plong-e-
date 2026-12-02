import type { ReactNode } from 'react'
import { cn } from './cn'

type Tone = 'neutral' | 'ocean' | 'success' | 'warning' | 'danger' | 'glass'

const tones: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700',
  ocean: 'bg-ocean-50 text-ocean-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-800',
  danger: 'bg-rose-50 text-rose-700',
  glass: 'bg-white/15 text-white backdrop-blur',
}

export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}
