import { CalendarClock, FileText, Image as ImageIcon, Paperclip } from 'lucide-react'
import { categoryMeta, expiryLabel, expiryStatus, isPdf } from '@/lib/documents'
import { formatDate } from '@/lib/format'
import type { DiveDocument } from '@/lib/types'
import { cn } from './ui/cn'

type Props = {
  doc: DiveDocument
  onOpen: (doc: DiveDocument) => void
  stacked?: boolean
}

/** Carte façon « wallet » : couleur selon la catégorie, statut d'expiration. */
export function DocumentCard({ doc, onOpen, stacked }: Props) {
  const meta = categoryMeta(doc.category)
  const status = expiryStatus(doc.expires_on)
  const Icon = meta.icon

  return (
    <button
      type="button"
      onClick={() => onOpen(doc)}
      className={cn(
        'group relative block w-full overflow-hidden rounded-[26px] bg-gradient-to-br p-5 text-left text-white shadow-float transition hover:-translate-y-1 active:scale-[0.99]',
        meta.gradient,
        stacked && '-mt-14 first:mt-0 sm:mt-0',
      )}
    >
      {/* reflets */}
      <div className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-10 size-56 rounded-full bg-black/10 blur-2xl" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-white/15 backdrop-blur">
            <Icon className="size-5" aria-hidden />
          </span>
          <span className="text-xs font-bold tracking-wider text-white/75 uppercase">{meta.label}</span>
        </div>
        {status.kind !== 'none' && (
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap backdrop-blur',
              status.kind === 'valid' && 'bg-white/15 text-white',
              status.kind === 'soon' && 'bg-amber-300 text-amber-950',
              status.kind === 'expired' && 'bg-white text-rose-700',
            )}
          >
            {expiryLabel(status)}
          </span>
        )}
      </div>

      <div className="relative mt-5">
        <p className="text-xl leading-tight font-extrabold tracking-tight">{doc.title}</p>
        <p className="mt-1 truncate text-sm text-white/75">
          {[doc.issuer, doc.reference && `N° ${doc.reference}`].filter(Boolean).join(' · ') || meta.examples}
        </p>
      </div>

      <div className="relative mt-5 flex items-center justify-between gap-3 text-[13px] text-white/80">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-4" aria-hidden />
          {doc.expires_on
            ? `Expire le ${formatDate(doc.expires_on)}`
            : doc.issued_on
              ? `Obtenu le ${formatDate(doc.issued_on)}`
              : 'Date non renseignée'}
        </span>
        <span className="inline-flex items-center gap-1">
          {doc.storage_path ? (
            isPdf(doc.mime_type, doc.file_name) ? (
              <FileText className="size-4" aria-label="PDF joint" />
            ) : (
              <ImageIcon className="size-4" aria-label="Image jointe" />
            )
          ) : (
            <Paperclip className="size-4 opacity-40" aria-label="Aucun fichier" />
          )}
        </span>
      </div>
    </button>
  )
}
