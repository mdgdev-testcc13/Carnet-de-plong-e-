/**
 * Registre des paramètres techniques d'une plongée.
 *
 * Les valeurs sont stockées dans la colonne JSONB `dives.technical` (clé → valeur).
 * ➜ Pour ajouter un nouveau paramètre, ajoutez simplement une entrée ci-dessous :
 *   le formulaire, la fiche de plongée et l'export CSV s'adaptent automatiquement,
 *   aucune migration SQL n'est nécessaire.
 */
import type { LucideIcon } from 'lucide-react'
import { Cylinder, Droplets, Eye, Gauge, Shirt, Thermometer, Weight, Wind, LifeBuoy } from 'lucide-react'
import { formatNumber, parseDecimal } from './format'
import type { TechnicalParams, TechnicalValue } from './types'

export type TechnicalGroupId = 'equipment' | 'gas' | 'conditions'

export const TECHNICAL_GROUPS: { id: TechnicalGroupId; label: string }[] = [
  { id: 'equipment', label: 'Équipement' },
  { id: 'gas', label: 'Gaz & pression' },
  { id: 'conditions', label: 'Conditions' },
]

type BaseField = {
  key: string
  label: string
  group: TechnicalGroupId
  icon: LucideIcon
  hint?: string
}

export type ChoiceField = BaseField & {
  kind: 'choice'
  /** Suggestions proposées en un tap ; une valeur libre reste toujours possible. */
  options: string[]
}

export type NumberField = BaseField & {
  kind: 'number'
  unit: string
  min: number
  max: number
  step: number
  placeholder?: string
}

export type TechnicalField = ChoiceField | NumberField

export const TECHNICAL_FIELDS: TechnicalField[] = [
  {
    key: 'tank_type',
    label: 'Bouteille',
    group: 'equipment',
    icon: Cylinder,
    kind: 'choice',
    options: ['Acier 12 L', 'Acier 15 L', 'Acier 10 L', 'Alu S80 (11 L)', 'Bi-bouteille 2×12 L', 'Bi-bouteille 2×7 L', 'Recycleur'],
  },
  {
    key: 'bcd_type',
    label: 'Stab / gilet',
    group: 'equipment',
    icon: LifeBuoy,
    kind: 'choice',
    options: ['Stab réglable', 'Stab enveloppante', 'Wing / dorsale', 'Side-mount', 'Gilet à poches à lest'],
  },
  {
    key: 'suit_type',
    label: 'Combinaison',
    group: 'equipment',
    icon: Shirt,
    kind: 'choice',
    options: [
      'Shorty 3 mm',
      'Humide 3 mm',
      'Humide 5 mm',
      'Humide 7 mm',
      'Semi-étanche 7 mm',
      'Étanche néoprène',
      'Étanche trilaminé',
    ],
  },
  {
    key: 'weight_kg',
    label: 'Lestage',
    group: 'equipment',
    icon: Weight,
    kind: 'number',
    unit: 'kg',
    min: 0,
    max: 40,
    step: 0.5,
    placeholder: 'ex. 4 ou 2,5',
  },
  {
    key: 'gas_mix',
    label: 'Mélange',
    group: 'gas',
    icon: Wind,
    kind: 'choice',
    options: ['Air', 'Nitrox 32 %', 'Nitrox 36 %', 'Nitrox 40 %', 'Trimix'],
  },
  {
    key: 'pressure_start_bar',
    label: 'Pression début',
    group: 'gas',
    icon: Gauge,
    kind: 'number',
    unit: 'bar',
    min: 0,
    max: 350,
    step: 1,
    placeholder: 'ex. 200',
  },
  {
    key: 'pressure_end_bar',
    label: 'Pression fin',
    group: 'gas',
    icon: Gauge,
    kind: 'number',
    unit: 'bar',
    min: 0,
    max: 350,
    step: 1,
    placeholder: 'ex. 60',
  },
  {
    key: 'water_temp_c',
    label: "Température de l'eau",
    group: 'conditions',
    icon: Thermometer,
    kind: 'number',
    unit: '°C',
    min: -2,
    max: 40,
    step: 0.5,
    placeholder: 'ex. 18',
  },
  {
    key: 'visibility_m',
    label: 'Visibilité',
    group: 'conditions',
    icon: Eye,
    kind: 'number',
    unit: 'm',
    min: 0,
    max: 100,
    step: 1,
    placeholder: 'ex. 15',
  },
]

export const TECHNICAL_FIELD_BY_KEY = new Map(TECHNICAL_FIELDS.map((f) => [f.key, f]))

/** Icône générique pour les clés inconnues du registre (anciens champs, imports…). */
export const UNKNOWN_FIELD_ICON = Droplets

/** Valeurs brutes du formulaire (toujours des chaînes) */
export type TechnicalDraft = Record<string, string>

export function technicalToDraft(params: TechnicalParams | null | undefined): TechnicalDraft {
  const draft: TechnicalDraft = {}
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === null || value === undefined) continue
    const field = TECHNICAL_FIELD_BY_KEY.get(key)
    draft[key] = field?.kind === 'number' && typeof value === 'number' ? formatNumber(value, 2).replace(/\s/g, '') : String(value)
  }
  return draft
}

export type TechnicalParseResult = { params: TechnicalParams; errors: Record<string, string> }

/** Convertit et valide le brouillon du formulaire. Les clés inconnues sont conservées telles quelles. */
export function parseTechnicalDraft(draft: TechnicalDraft, original: TechnicalParams = {}): TechnicalParseResult {
  const params: TechnicalParams = {}
  const errors: Record<string, string> = {}

  // Conserve les clés hors registre pour ne jamais perdre de données
  for (const [key, value] of Object.entries(original)) {
    if (!TECHNICAL_FIELD_BY_KEY.has(key)) params[key] = value
  }

  for (const field of TECHNICAL_FIELDS) {
    const raw = draft[field.key]?.trim() ?? ''
    if (raw === '') continue
    if (field.kind === 'choice') {
      params[field.key] = raw.slice(0, 80)
      continue
    }
    const value = parseDecimal(raw)
    if (value === null) {
      errors[field.key] = 'Nombre invalide'
    } else if (value < field.min || value > field.max) {
      errors[field.key] = `Entre ${formatNumber(field.min)} et ${formatNumber(field.max)} ${field.unit}`
    } else {
      params[field.key] = value
    }
  }
  return { params, errors }
}

/** Valeur lisible : 2.5 + kg → « 2,5 kg » */
export function formatTechnicalValue(key: string, value: TechnicalValue): string {
  const field = TECHNICAL_FIELD_BY_KEY.get(key)
  if (field?.kind === 'number' && typeof value === 'number') return `${formatNumber(value, 2)} ${field.unit}`
  return String(value)
}

/** Libellé lisible d'une clé, y compris hors registre : « tank_volume » → « Tank volume » */
export function technicalLabel(key: string): string {
  const field = TECHNICAL_FIELD_BY_KEY.get(key)
  if (field) return field.label
  const text = key.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
