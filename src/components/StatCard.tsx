import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from './ui/cn'

type StatCardProps = {
  icon: ReactNode
  label: string
  value: ReactNode
  detail?: ReactNode
  to?: string
  accent?: 'ocean' | 'lagoon' | 'indigo'
  className?: string
}

const accents = {
  ocean: 'bg-ocean-50 text-ocean-600',
  lagoon: 'bg-teal-50 text-teal-600',
  indigo: 'bg-indigo-50 text-indigo-600',
}

export function StatCard({ icon, label, value, detail, to, accent = 'ocean', className }: StatCardProps) {
  const content = (
    <>
      <div className={cn('grid size-10 place-items-center rounded-2xl', accents[accent])}>{icon}</div>
      <p className="mt-3 text-[13px] leading-snug font-semibold text-slate-500">{label}</p>
      <div className="mt-0.5 text-[26px] leading-tight sm:text-[28px] font-extrabold tracking-tight text-slate-900 tabular-nums">{value}</div>
      {detail && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-slate-500">{detail}</p>}
    </>
  )
  const classes = cn('card block p-4 sm:p-5', to && 'transition hover:-translate-y-0.5 hover:shadow-lg', className)
  return to ? (
    <Link to={to} className={classes}>
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  )
}
