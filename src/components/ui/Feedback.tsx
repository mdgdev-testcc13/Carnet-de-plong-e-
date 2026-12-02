import type { ReactNode } from 'react'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { cn } from './cn'
import { Button } from './Button'

export function Spinner({ className, label = 'Chargement…' }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-slate-500', className)}>
      <LoaderCircle className="size-5 animate-spin" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function FullPageSpinner() {
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <Spinner className="text-ocean-600" />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-2xl bg-slate-200/70', className)} aria-hidden />
}

type EmptyStateProps = {
  icon?: ReactNode
  illustration?: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, illustration, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-10 text-center animate-fade-up', className)}>
      {illustration ??
        (icon && (
          <div className="mb-4 grid size-16 place-items-center rounded-3xl bg-ocean-50 text-ocean-600 ring-8 ring-ocean-50/50">
            {icon}
          </div>
        ))}
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : undefined
  return (
    <EmptyState
      icon={<TriangleAlert className="size-7" />}
      title="Impossible de charger les données"
      description={message ?? 'Vérifiez votre connexion puis réessayez.'}
      action={
        onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Réessayer
          </Button>
        )
      }
    />
  )
}
