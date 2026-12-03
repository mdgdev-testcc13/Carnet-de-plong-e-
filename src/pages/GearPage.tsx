import { useState, type FormEvent } from 'react'
import { CalendarPlus, Check, Plus, Trash2, Wrench } from 'lucide-react'
import { useDeleteGear, useGear, useSaveGear, type GearInput } from '@/hooks/useGear'
import { errorMessage } from '@/lib/errors'
import { formatDate, toDateInput } from '@/lib/format'
import { GEAR_KINDS, gearKindMeta, gearStatus, gearToIcs, maintenanceStatus, MAINTENANCE_DISCLAIMER, type MaintenanceStatus } from '@/lib/gear'
import { downloadIcsText } from '@/lib/ics'
import type { Gear, GearKind, MaintenanceItem } from '@/lib/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/components/ui/cn'

export default function GearPage() {
  const gear = useGear()
  const [editing, setEditing] = useState<Gear | 'new' | null>(null)
  const hasDue = (gear.data ?? []).some((g) => g.maintenance.some((m) => m.last_done))

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        back
        title="Matériel"
        subtitle="Révisions et entretiens"
        actions={
          <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            Ajouter
          </Button>
        }
      />

      {gear.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : gear.isError ? (
        <ErrorState error={gear.error} onRetry={() => gear.refetch()} />
      ) : !gear.data.length ? (
        <div className="card">
          <EmptyState
            icon={<Wrench className="size-7" />}
            title="Votre matériel en un coup d’œil"
            description="Détendeur, gilet, bouteille, ordinateur… notez les dates de révision : l’app vous prévient avant l’échéance."
            action={
              <Button icon={<Plus className="size-5" />} onClick={() => setEditing('new')}>
                Ajouter un équipement
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {gear.data.map((g) => (
              <li key={g.id}>
                <GearCard gear={g} onEdit={() => setEditing(g)} />
              </li>
            ))}
          </ul>
          {hasDue && (
            <Button
              variant="secondary"
              icon={<CalendarPlus className="size-5" />}
              onClick={() => downloadIcsText(gearToIcs(gear.data), 'entretien-materiel-plongee.ics')}
              className="self-start"
            >
              Ajouter les échéances à mon calendrier
            </Button>
          )}
          <p className="text-xs text-slate-400">
            {MAINTENANCE_DISCLAIMER} Les rappels par e-mail suivent le réglage du Profil.
          </p>
        </>
      )}

      {editing && <GearForm gear={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function statusBadge(s: MaintenanceStatus) {
  switch (s.kind) {
    case 'overdue':
      return <Badge tone="danger">En retard · {formatDate(s.due)}</Badge>
    case 'soon':
      return <Badge tone="warning">{s.days === 0 ? 'Aujourd’hui' : `Dans ${s.days} j`} · {formatDate(s.due)}</Badge>
    case 'ok':
      return <Badge tone="success">À jour · {formatDate(s.due)}</Badge>
    default:
      return <Badge>Date à renseigner</Badge>
  }
}

function GearCard({ gear, onEdit }: { gear: Gear; onEdit: () => void }) {
  const toast = useToast()
  const save = useSaveGear()
  const meta = gearKindMeta(gear.kind)
  const Icon = meta.icon
  const worst = gearStatus(gear)

  function markDone(item: MaintenanceItem) {
    const values: GearInput = {
      kind: gear.kind,
      name: gear.name,
      brand: gear.brand,
      model: gear.model,
      serial_number: gear.serial_number,
      purchased_on: gear.purchased_on,
      notes: gear.notes,
      maintenance: gear.maintenance.map((m) => (m.id === item.id ? { ...m, last_done: toDateInput(new Date()) } : m)),
    }
    save.mutate(
      { id: gear.id, values },
      { onSuccess: () => toast.success(`${item.label} : fait aujourd’hui.`), onError: (e) => toast.error(errorMessage(e)) },
    )
  }

  return (
    <div className="card flex h-full flex-col p-4">
      <button type="button" onClick={onEdit} className="flex items-start gap-3 text-left">
        <span
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-2xl',
            worst.kind === 'overdue' ? 'bg-rose-50 text-rose-600' : worst.kind === 'soon' ? 'bg-amber-50 text-amber-700' : 'bg-ocean-50 text-ocean-600',
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold text-slate-900">{gear.name}</span>
          <span className="block truncate text-[13px] text-slate-500">
            {[meta.label, gear.brand, gear.model].filter(Boolean).join(' · ')}
            {gear.serial_number ? ` · N° ${gear.serial_number}` : ''}
          </span>
        </span>
      </button>
      {gear.maintenance.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
          {gear.maintenance.map((m) => {
            const s = maintenanceStatus(m)
            return (
              <li key={m.id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-700">{m.label}</p>
                  <div className="mt-0.5">{statusBadge(s)}</div>
                </div>
                {(s.kind === 'overdue' || s.kind === 'soon' || s.kind === 'unknown') && (
                  <button
                    type="button"
                    onClick={() => markDone(m)}
                    disabled={save.isPending}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <Check className="size-4" aria-hidden /> Fait
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const newItem = (label = '', interval_months = 12): MaintenanceItem => ({ id: crypto.randomUUID().slice(0, 8), label, last_done: null, interval_months })

function GearForm({ gear, onClose }: { gear: Gear | null; onClose: () => void }) {
  const toast = useToast()
  const save = useSaveGear()
  const del = useDeleteGear()
  const [confirm, setConfirm] = useState(false)
  const [kind, setKind] = useState<GearKind>(gear?.kind ?? 'regulator')
  const [name, setName] = useState(gear?.name ?? '')
  const [brand, setBrand] = useState(gear?.brand ?? '')
  const [model, setModel] = useState(gear?.model ?? '')
  const [serial, setSerial] = useState(gear?.serial_number ?? '')
  const [purchased, setPurchased] = useState(gear?.purchased_on ?? '')
  const [notes, setNotes] = useState(gear?.notes ?? '')
  const [items, setItems] = useState<MaintenanceItem[]>(
    gear?.maintenance ?? GEAR_KINDS[0]!.presets.map((p) => newItem(p.label, p.interval_months)),
  )

  function changeKind(next: GearKind) {
    setKind(next)
    // À la création, propose les entretiens habituels du type choisi
    if (!gear && items.every((i) => !i.last_done)) setItems(gearKindMeta(next).presets.map((p) => newItem(p.label, p.interval_months)))
    if (!name.trim() || GEAR_KINDS.some((k) => k.label === name)) setName(gearKindMeta(next).label)
  }

  const setItem = (id: string, patch: Partial<MaintenanceItem>) => setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return toast.error('Donnez un nom à cet équipement.')
    const maintenance = items
      .map((i) => ({ ...i, label: i.label.trim().slice(0, 80), interval_months: Math.min(240, Math.max(1, Math.round(i.interval_months || 12))) }))
      .filter((i) => i.label)
    try {
      await save.mutateAsync({
        id: gear?.id,
        values: {
          kind,
          name: name.trim().slice(0, 80),
          brand: brand.trim() || null,
          model: model.trim() || null,
          serial_number: serial.trim() || null,
          purchased_on: purchased || null,
          maintenance,
          notes: notes.trim() || null,
        },
      })
      toast.success(gear ? 'Équipement mis à jour.' : 'Équipement ajouté.')
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={gear ? 'Modifier l’équipement' : 'Nouvel équipement'}
      size="lg"
      footer={
        <>
          {gear && (
            <Button variant="ghost" className="text-rose-600" icon={<Trash2 className="size-4" />} onClick={() => setConfirm(true)}>
              Supprimer
            </Button>
          )}
          <Button type="submit" form="gear-form" className="flex-1" loading={save.isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="gear-form" onSubmit={onSubmit} className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Type d’équipement" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {GEAR_KINDS.map((k) => {
            const Icon = k.icon
            const on = k.value === kind
            return (
              <button
                key={k.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => changeKind(k.value)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-xs font-semibold transition',
                  on ? 'border-ocean-500 bg-ocean-50 text-ocean-800' : 'border-transparent bg-slate-50 text-slate-600 hover:bg-slate-100',
                )}
              >
                <Icon className="size-5" aria-hidden />
                {k.label}
              </button>
            )
          })}
        </div>
        <Field label="Nom">{(p) => <Input {...p} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Mon détendeur" />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Marque" optional>{(p) => <Input {...p} maxLength={80} value={brand} onChange={(e) => setBrand(e.target.value)} />}</Field>
          <Field label="Modèle" optional>{(p) => <Input {...p} maxLength={80} value={model} onChange={(e) => setModel(e.target.value)} />}</Field>
          <Field label="N° de série" optional>{(p) => <Input {...p} maxLength={80} value={serial} onChange={(e) => setSerial(e.target.value)} />}</Field>
          <Field label="Date d’achat" optional>{(p) => <Input {...p} type="date" value={purchased} onChange={(e) => setPurchased(e.target.value)} />}</Field>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold text-slate-700">Entretiens périodiques</legend>
          {items.map((i) => (
            <div key={i.id} className="grid grid-cols-[1fr_auto] gap-2 rounded-2xl bg-slate-50 p-3 sm:grid-cols-[1.4fr_1fr_0.7fr_auto]">
              <Input aria-label="Entretien" placeholder="ex. Révision" value={i.label} onChange={(e) => setItem(i.id, { label: e.target.value })} />
              <button
                type="button"
                onClick={() => setItems((l) => l.filter((x) => x.id !== i.id))}
                className="grid size-12 place-items-center rounded-2xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:order-last"
                aria-label="Retirer cet entretien"
              >
                <Trash2 className="size-5" />
              </button>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-500 max-sm:col-span-1">
                Dernière fois
                <Input type="date" value={i.last_done ?? ''} onChange={(e) => setItem(i.id, { last_done: e.target.value || null })} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-500">
                Tous les (mois)
                <Input type="number" inputMode="numeric" min={1} max={240} value={i.interval_months} onChange={(e) => setItem(i.id, { interval_months: Number(e.target.value) })} />
              </label>
            </div>
          ))}
          {items.length < 10 && (
            <Button variant="secondary" size="sm" className="self-start" icon={<Plus className="size-4" />} onClick={() => setItems((l) => [...l, newItem()])}>
              Ajouter un entretien
            </Button>
          )}
          <p className="text-xs text-slate-400">{MAINTENANCE_DISCLAIMER}</p>
        </fieldset>

        <Field label="Notes" optional>
          {(p) => <Textarea {...p} rows={2} className="min-h-20" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />}
        </Field>
      </form>

      <ConfirmDialog
        open={confirm}
        title="Supprimer cet équipement ?"
        description="Ses entretiens et rappels seront supprimés."
        loading={del.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          gear &&
          del.mutate(gear.id, {
            onSuccess: () => {
              toast.success('Équipement supprimé.')
              onClose()
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
    </Modal>
  )
}
