/**
 * Matériel et entretien : révisions périodiques (détendeur, inspection de bouteille…)
 * et calcul des prochaines échéances.
 */
import type { LucideIcon } from 'lucide-react'
import { Cylinder, Flashlight, Footprints, Glasses, LifeBuoy, Package, Shirt, Watch, Wind } from 'lucide-react'
import { eventsToIcs } from './ics'
import type { Gear, GearKind, MaintenanceItem } from './types'

export type GearKindMeta = {
  value: GearKind
  label: string
  icon: LucideIcon
  /** Entretiens proposés à la création (périodicité en mois, modifiable) */
  presets: { label: string; interval_months: number }[]
}

export const GEAR_KINDS: GearKindMeta[] = [
  { value: 'regulator', label: 'Détendeur', icon: Wind, presets: [{ label: 'Révision du détendeur', interval_months: 12 }] },
  { value: 'bcd', label: 'Stab / gilet', icon: LifeBuoy, presets: [{ label: 'Révision du gilet (inflateur, purges)', interval_months: 12 }] },
  { value: 'computer', label: 'Ordinateur', icon: Watch, presets: [{ label: 'Pile / batterie et mise à jour', interval_months: 24 }] },
  {
    value: 'tank',
    label: 'Bouteille',
    icon: Cylinder,
    presets: [
      { label: 'Inspection visuelle (TIV)', interval_months: 12 },
      { label: 'Requalification', interval_months: 60 },
    ],
  },
  { value: 'suit', label: 'Combinaison', icon: Shirt, presets: [{ label: 'Contrôle des joints et fermetures', interval_months: 12 }] },
  { value: 'fins', label: 'Palmes', icon: Footprints, presets: [] },
  { value: 'mask', label: 'Masque', icon: Glasses, presets: [] },
  { value: 'light', label: 'Phare', icon: Flashlight, presets: [{ label: 'Joints toriques', interval_months: 12 }] },
  { value: 'other', label: 'Autre', icon: Package, presets: [] },
]

export const GEAR_KIND_BY_VALUE = new Map(GEAR_KINDS.map((k) => [k.value, k]))
export const gearKindMeta = (kind: string) => GEAR_KIND_BY_VALUE.get(kind as GearKind) ?? GEAR_KINDS[GEAR_KINDS.length - 1]!

export const MAINTENANCE_DISCLAIMER = 'Périodicités indicatives : suivez les préconisations du fabricant et la réglementation en vigueur.'

/** Date (AAAA-MM-JJ) + n mois, en restant sur un jour valide (31 janv. + 1 mois → 28/29 févr.) */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target.toISOString().slice(0, 10)
}

export function nextDue(item: MaintenanceItem): string | null {
  if (!item.last_done || !item.interval_months) return null
  return addMonths(item.last_done, item.interval_months)
}

export type MaintenanceStatus =
  | { kind: 'unknown' }
  | { kind: 'ok'; due: string; days: number }
  | { kind: 'soon'; due: string; days: number }
  | { kind: 'overdue'; due: string; days: number }

const today = (now: Date) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))

export function maintenanceStatus(item: MaintenanceItem, now = new Date()): MaintenanceStatus {
  const due = nextDue(item)
  if (!due) return { kind: 'unknown' }
  const days = Math.round((new Date(`${due}T00:00:00Z`).getTime() - today(now).getTime()) / 86_400_000)
  if (days < 0) return { kind: 'overdue', due, days }
  if (days <= 30) return { kind: 'soon', due, days }
  return { kind: 'ok', due, days }
}

/** Pire état d'un équipement (pour la pastille de la liste) */
export function gearStatus(gear: Pick<Gear, 'maintenance'>, now = new Date()): MaintenanceStatus {
  const rank = { overdue: 3, soon: 2, ok: 1, unknown: 0 } as const
  return gear.maintenance
    .map((m) => maintenanceStatus(m, now))
    .reduce<MaintenanceStatus>((worst, s) => (rank[s.kind] > rank[worst.kind] ? s : worst), { kind: 'unknown' })
}

export function gearToIcs(gear: Gear[], now = new Date()): string {
  return eventsToIcs(
    gear.flatMap((g) =>
      g.maintenance.flatMap((m) => {
        const due = nextDue(m)
        if (!due) return []
        return [
          {
            uid: `${g.id}-${m.id}`,
            date: due,
            title: `Entretien : ${m.label} (${g.name})`,
            description: [gearKindMeta(g.kind).label, g.brand, g.model, g.serial_number && `N° ${g.serial_number}`].filter(Boolean).join(' · '),
            alarms: [
              { days: 30, text: `${m.label} (${g.name}) dans 30 jours` },
              { days: 7, text: `${m.label} (${g.name}) dans 7 jours` },
            ],
          },
        ]
      }),
    ),
    now,
  )
}
