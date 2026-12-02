import { useRef, useState, type FormEvent } from 'react'
import { CalendarPlus, Download, ExternalLink, FileText, FolderLock, Paperclip, Pencil, Plus, ShieldCheck, Trash2, TriangleAlert } from 'lucide-react'
import { downloadIcs } from '@/lib/ics'
import { useDeleteDocument, useDocuments, useSaveDocument, type DocumentInput } from '@/hooks/useDocuments'
import { useSignedUrl } from '@/hooks/useSignedUrls'
import { BUCKETS } from '@/lib/supabase'
import { signedUrl } from '@/lib/storage'
import { errorMessage } from '@/lib/errors'
import {
  ACCEPTED_DOCUMENT_TYPES,
  DOCUMENT_CATEGORIES,
  MAX_DOCUMENT_BYTES,
  SUGGESTED_ISSUERS,
  categoryMeta,
  expiryLabel,
  expiryStatus,
  isPdf,
} from '@/lib/documents'
import { formatDate, formatFileSize, formatInstant } from '@/lib/format'
import type { DiveDocument, DocumentCategory } from '@/lib/types'
import { DocumentCard } from '@/components/DocumentCard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/Feedback'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/components/ui/cn'

export default function DocumentsPage() {
  const { data, isPending, isError, error, refetch } = useDocuments()
  const [editing, setEditing] = useState<DiveDocument | 'new' | null>(null)
  const [viewing, setViewing] = useState<DiveDocument | null>(null)

  const docs = data ?? []
  const alerts = docs.filter((d) => ['soon', 'expired'].includes(expiryStatus(d.expires_on).kind))

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Documents"
        subtitle="Brevets, licence, certificat médical, assurance…"
        actions={
          docs.length > 0 && (
            <>
              {docs.some((d) => d.expires_on) && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => downloadIcs(docs)}
                  aria-label="Ajouter toutes les échéances à mon calendrier"
                  title="Ajouter toutes les échéances à mon calendrier"
                >
                  <CalendarPlus className="size-5" />
                </Button>
              )}
              <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
                Ajouter
              </Button>
            </>
          )
        }
      />

      <p className="mb-5 flex items-center gap-2 rounded-2xl bg-white/60 px-4 py-2.5 text-[13px] text-slate-500 ring-1 ring-slate-200/70">
        <ShieldCheck className="size-4 shrink-0 text-teal-600" aria-hidden />
        Coffre-fort privé : vos fichiers ne sont accessibles qu'à vous, via des liens temporaires.
      </p>

      {alerts.length > 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="text-sm">
            <strong>{alerts.length === 1 ? 'Un document arrive' : `${alerts.length} documents arrivent`} à échéance</strong> ou{' '}
            {alerts.length === 1 ? 'est expiré' : 'sont expirés'} : pensez à le{alerts.length > 1 ? 's' : ''} renouveler avant votre prochaine plongée.
          </p>
        </div>
      )}

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-48 rounded-[26px]" />
          <Skeleton className="h-48 rounded-[26px]" />
        </div>
      ) : docs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<FolderLock className="size-7" />}
            title="Votre coffre-fort est vide"
            description="Ajoutez vos cartes de niveau, licence, certificat médical ou attestation d'assurance pour les avoir toujours sur vous."
            action={
              <Button size="lg" icon={<Plus className="size-5" />} onClick={() => setEditing('new')}>
                Ajouter un document
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col pb-4 sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {docs.map((doc) => (
            <DocumentCard key={doc.id} doc={doc} onOpen={setViewing} stacked />
          ))}
        </div>
      )}

      <DocumentViewer
        doc={viewing}
        onClose={() => setViewing(null)}
        onEdit={(doc) => {
          setViewing(null)
          setEditing(doc)
        }}
      />
      <DocumentFormSheet
        key={editing === 'new' ? 'new' : editing?.id ?? 'closed'}
        doc={editing}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}

// -----------------------------------------------------------------------------
// Consultation
// -----------------------------------------------------------------------------

function DocumentViewer({ doc, onClose, onEdit }: { doc: DiveDocument | null; onClose: () => void; onEdit: (doc: DiveDocument) => void }) {
  const toast = useToast()
  const del = useDeleteDocument()
  const [confirm, setConfirm] = useState(false)
  const { url, isPending } = useSignedUrl(BUCKETS.documents, doc?.storage_path)
  const meta = doc ? categoryMeta(doc.category) : null
  const status = doc ? expiryStatus(doc.expires_on) : null
  const pdf = doc ? isPdf(doc.mime_type, doc.file_name) : false

  async function download() {
    if (!doc?.storage_path) return
    try {
      const link = await signedUrl(BUCKETS.documents, doc.storage_path, doc.file_name ?? 'document')
      window.location.assign(link)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  async function remove() {
    if (!doc) return
    try {
      await del.mutateAsync(doc)
      toast.success('Document supprimé.')
      setConfirm(false)
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <Modal
        open={Boolean(doc) && !confirm}
        onClose={onClose}
        title={doc?.title}
        description={meta?.label}
        size="lg"
        footer={
          doc && (
            <>
              <Button variant="secondary" size="icon" className="size-12" onClick={() => setConfirm(true)} aria-label="Supprimer">
                <Trash2 className="size-5 text-rose-600" />
              </Button>
              <Button variant="secondary" className="flex-1" icon={<Pencil className="size-4" />} onClick={() => onEdit(doc)}>
                Modifier
              </Button>
              {doc.storage_path && (
                <Button className="flex-1" icon={<Download className="size-4" />} onClick={download}>
                  Télécharger
                </Button>
              )}
            </>
          )
        }
      >
        {doc && status && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone={status.kind === 'expired' ? 'danger' : status.kind === 'soon' ? 'warning' : status.kind === 'valid' ? 'success' : 'neutral'}>
                {expiryLabel(status)}
              </Badge>
              {doc.issuer && <Badge tone="ocean">{doc.issuer}</Badge>}
            </div>

            {/* Aperçu */}
            {doc.storage_path ? (
              <div className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
                {isPending || !url ? (
                  <div className="grid h-56 place-items-center">
                    <Spinner />
                  </div>
                ) : pdf ? (
                  <div className="flex flex-col">
                    <object data={url} type="application/pdf" className="hidden h-[60dvh] w-full sm:block" aria-label={doc.title}>
                      <span />
                    </object>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 p-4 text-[15px] font-semibold text-ocean-700 hover:bg-white sm:border-t sm:border-slate-200"
                    >
                      <FileText className="size-6 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{doc.file_name}</span>
                      <ExternalLink className="size-4 shrink-0" aria-hidden />
                    </a>
                  </div>
                ) : (
                  <a href={url} target="_blank" rel="noreferrer" aria-label="Ouvrir l'image en plein écran">
                    <img src={url} alt={doc.title} className="max-h-[55dvh] w-full object-contain" />
                  </a>
                )}
              </div>
            ) : (
              <p className="flex items-center gap-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                <Paperclip className="size-4" aria-hidden /> Aucun fichier joint.
              </p>
            )}

            <dl className="grid grid-cols-2 gap-3 text-sm">
              {doc.reference && <Info label="Numéro" value={doc.reference} />}
              {doc.issued_on && <Info label="Obtenu le" value={formatDate(doc.issued_on)} />}
              {doc.expires_on && <Info label="Expire le" value={formatDate(doc.expires_on)} />}
              {doc.storage_path && <Info label="Fichier" value={formatFileSize(doc.size_bytes) || '—'} />}
              <Info label="Ajouté le" value={formatInstant(doc.created_at)} />
            </dl>
            {doc.notes && <p className="rounded-2xl bg-slate-50 p-4 text-[15px] whitespace-pre-line text-slate-700">{doc.notes}</p>}
            {doc.expires_on && (
              <button
                type="button"
                onClick={() => downloadIcs([doc], `rappel-${doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`)}
                className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-left text-sm text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100/70"
              >
                <CalendarPlus className="size-5 shrink-0" aria-hidden />
                <span>
                  <strong className="block">Ajouter un rappel à mon calendrier</strong>
                  Alertes 30 jours et 7 jours avant l'expiration.
                </span>
              </button>
            )}
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={confirm}
        title="Supprimer ce document ?"
        description="Le fichier sera définitivement effacé de votre coffre-fort."
        loading={del.isPending}
        onConfirm={remove}
        onCancel={() => setConfirm(false)}
      />
    </>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-3.5 py-2.5">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="font-semibold text-slate-900">{value}</dd>
    </div>
  )
}

// -----------------------------------------------------------------------------
// Ajout / modification
// -----------------------------------------------------------------------------

function DocumentFormSheet({ doc, onClose }: { doc: DiveDocument | 'new' | null; onClose: () => void }) {
  const existing = doc && doc !== 'new' ? doc : undefined
  const toast = useToast()
  const save = useSaveDocument()
  const fileInput = useRef<HTMLInputElement>(null)

  const [values, setValues] = useState<DocumentInput>(() => ({
    title: existing?.title ?? '',
    category: existing?.category ?? 'certification',
    issuer: existing?.issuer ?? '',
    reference: existing?.reference ?? '',
    issued_on: existing?.issued_on ?? '',
    expires_on: existing?.expires_on ?? '',
    notes: existing?.notes ?? '',
  }))
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const set = <K extends keyof DocumentInput>(key: K, value: DocumentInput[K]) => setValues((v) => ({ ...v, [key]: value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!values.title.trim()) found.title = 'Titre requis'
    if (values.issued_on && values.expires_on && values.expires_on < values.issued_on)
      found.expires_on = "Doit être postérieure à la date d'obtention"
    if (file && file.size > MAX_DOCUMENT_BYTES) found.file = 'Fichier trop volumineux (20 Mo maximum)'
    if (file && !(file.type.startsWith('image/') || isPdf(file.type, file.name))) found.file = 'Image ou PDF uniquement'
    setErrors(found)
    if (Object.keys(found).length) return

    const clean = (s: string | null) => (s && s.trim() ? s.trim() : null)
    try {
      await save.mutateAsync({
        existing,
        file,
        values: {
          title: values.title.trim(),
          category: values.category,
          issuer: clean(values.issuer),
          reference: clean(values.reference),
          issued_on: clean(values.issued_on),
          expires_on: clean(values.expires_on),
          notes: clean(values.notes),
        },
      })
      toast.success(existing ? 'Document mis à jour.' : 'Document ajouté au coffre-fort.')
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const currentFileName = file?.name ?? existing?.file_name

  return (
    <Modal
      open={doc !== null}
      onClose={onClose}
      title={existing ? 'Modifier le document' : 'Nouveau document'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={save.isPending}>
            Annuler
          </Button>
          <Button type="submit" form="document-form" className="flex-1" loading={save.isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="document-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4 pt-1">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-700">Type de document</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DOCUMENT_CATEGORIES.map((c) => {
              const Icon = c.icon
              const selected = values.category === c.value
              return (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => set('category', c.value as DocumentCategory)}
                  className={cn(
                    'flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm font-semibold transition',
                    selected ? 'border-ocean-500 bg-ocean-50 text-ocean-800 ring-2 ring-ocean-500/20' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">{c.label}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <Field label="Titre" error={errors.title}>
          {(p) => (
            <Input {...p} maxLength={120} placeholder={categoryMeta(values.category).examples.split(',')[0]} value={values.title} onChange={(e) => set('title', e.target.value)} />
          )}
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Organisme" optional>
            {(p) => (
              <>
                <Input {...p} list="issuers" maxLength={120} placeholder="FFESSM, PADI, médecin…" value={values.issuer ?? ''} onChange={(e) => set('issuer', e.target.value)} />
                <datalist id="issuers">
                  {SUGGESTED_ISSUERS.map((i) => (
                    <option key={i} value={i} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <Field label="Numéro" optional>
            {(p) => <Input {...p} maxLength={120} placeholder="N° de brevet, licence…" value={values.reference ?? ''} onChange={(e) => set('reference', e.target.value)} />}
          </Field>
          <Field label="Date d'obtention" optional>
            {(p) => <Input {...p} type="date" value={values.issued_on ?? ''} onChange={(e) => set('issued_on', e.target.value)} />}
          </Field>
          <Field label="Date d'expiration" optional error={errors.expires_on}>
            {(p) => <Input {...p} type="date" value={values.expires_on ?? ''} onChange={(e) => set('expires_on', e.target.value)} />}
          </Field>
        </div>

        <Field label="Fichier (image ou PDF)" optional error={errors.file} hint="20 Mo maximum. Une photo prise avec le téléphone fonctionne très bien.">
          {(p) => (
            <div>
              <button
                id={p.id}
                type="button"
                aria-describedby={p['aria-describedby']}
                onClick={() => fileInput.current?.click()}
                className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 p-4 text-left transition hover:border-ocean-400 hover:bg-ocean-50"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ocean-50 text-ocean-600">
                  <Paperclip className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-slate-800">
                    {currentFileName ?? 'Choisir un fichier'}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {file ? formatFileSize(file.size) : existing?.file_name ? 'Touchez pour remplacer' : 'Photo, scan ou PDF'}
                  </span>
                </span>
              </button>
              <input
                ref={fileInput}
                type="file"
                accept={ACCEPTED_DOCUMENT_TYPES}
                hidden
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null)
                  setErrors((er) => ({ ...er, file: '' }))
                  e.target.value = ''
                }}
              />
            </div>
          )}
        </Field>

        <Field label="Notes" optional>
          {(p) => <Textarea {...p} rows={3} maxLength={2000} value={values.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />}
        </Field>
      </form>
    </Modal>
  )
}
