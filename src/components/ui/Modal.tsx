import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from './cn'

type ModalProps = {
  open: boolean
  onClose: () => void
  title?: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  /** sheet : panneau du bas sur mobile, fenêtre centrée sur ordinateur */
  variant?: 'sheet' | 'center'
  size?: 'md' | 'lg'
  className?: string
  hideClose?: boolean
}

/**
 * Fenêtre modale basée sur <dialog> natif : gestion du focus,
 * touche Échap et accessibilité fournies par le navigateur.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  variant = 'sheet',
  size = 'md',
  className,
  hideClose,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      document.documentElement.style.overflow = 'hidden'
    } else if (!open && dialog.open) {
      dialog.close()
    }
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        // clic sur le fond (en dehors du contenu) → fermeture
        if (e.target === ref.current) onClose()
      }}
      className={cn(
        'max-h-[92dvh] w-full max-w-none overflow-hidden bg-transparent p-0 text-slate-900 backdrop:transition',
        variant === 'sheet' ? 'm-0 mt-auto sm:m-auto' : 'm-auto px-4',
        size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        className,
      )}
    >
      {open && (
        <div
          className={cn(
            'flex max-h-[92dvh] flex-col bg-white shadow-2xl animate-fade-up',
            variant === 'sheet' ? 'rounded-t-[28px] sm:rounded-[28px]' : 'rounded-[28px]',
          )}
        >
          {variant === 'sheet' && <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />}
          {(title || !hideClose) && (
            <div className="flex items-start gap-3 px-5 pt-4 pb-2 sm:px-6 sm:pt-6">
              <div className="min-w-0 flex-1">
                {title && <h2 className="text-lg font-bold text-slate-900">{title}</h2>}
                {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
              </div>
              {!hideClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="-mt-1 -mr-2 grid size-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
                  aria-label="Fermer"
                >
                  <X className="size-5" />
                </button>
              )}
            </div>
          )}
          {children && (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">{children}</div>
          )}
          {footer && (
            <div className="flex shrink-0 gap-3 border-t border-slate-100 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}
