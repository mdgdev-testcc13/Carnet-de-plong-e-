import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { cn } from './cn'

type PageHeaderProps = {
  title: ReactNode
  subtitle?: ReactNode
  /** Affiche un bouton retour (vers `backTo` ou l'historique) */
  back?: boolean | string
  actions?: ReactNode
  className?: string
}

export function PageHeader({ title, subtitle, back, actions, className }: PageHeaderProps) {
  const navigate = useNavigate()
  return (
    <header className={cn('mb-5 flex items-start gap-3', className)}>
      {back && (
        <button
          type="button"
          onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
          className="-ml-1 grid size-11 shrink-0 place-items-center rounded-2xl text-slate-600 transition hover:bg-slate-900/5"
          aria-label="Retour"
        >
          <ArrowLeft className="size-5" />
        </button>
      )}
      <div className="min-w-0 flex-1 pt-0.5">
        <h1 className="truncate text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[15px] text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[13px] font-bold tracking-wider text-slate-500 uppercase">{children}</h2>
      {action}
    </div>
  )
}
