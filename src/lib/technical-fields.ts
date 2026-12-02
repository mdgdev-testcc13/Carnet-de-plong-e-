/**
 * Registre des paramètres techniques d'une plongée.
 *
 * Les valeurs sont stockées dans la colonne JSONB `dives.technical` (clé → valeur).
 * ➜ Pour ajouter un nouveau paramètre, ajoutez simplement une entrée ci-dessous :
 *   le formulaire, la fiche de plongée et l'export CSV s'adaptent automatiquement,
 *   aucune migration SQL n'est nécessaire.
 *
 * Trois sortes de champs :
 *   - choice : une valeur (suggestions en un tap + saisie libre)
 *   - tags   : plusieurs valeurs (ex. « Bateau » + « Nuit » + « Épave »)
 *   - number : nombre avec unité (virgule acceptée)
 */
import type { LucideIcon } from 'lucide-react'
import {
  ArrowDownToLine,
  CloudSun,
  Cylinder,
  Droplets,
  Eye,
  Gauge,
  GraduationCap,
  LifeBuoy,
  Ship,
  Shirt,
  Thermometer,
  Timer,
  Waves,
  Watch,
  Weight,
  Wind,
  Navigation,
} from 'lucide-react'
import { formatNumber, parseDecimal } from './format'
import type { TechnicalParams, TechnicalValue } from './types'

export type TechnicalGroupId = 'dive' | 'equipment' | 'gas' | 'conditions'

export const TECHNICAL_GROUPS: { id: TechnicalGroupId; label: string }[] = [
  { id: 'dive', label: 'Plongée' },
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

export type TagsField = BaseField & {
  kind: 'tags'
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

export type TechnicalField = ChoiceField | TagsField | NumberField

/** Clés utilisées par d'autres fonctionnalités (badges, consommation…) */
export const TECH = {
  diveType: 'dive_type',
  role: 'role',
  avgDepth: 'avg_depth_m',
  tank: 'tank_type',
  gas: 'gas_mix',
  pressureStart: 'pressure_start_bar',
  pressureEnd: 'pressure_end_bar',
  waterTemp: 'water_temp_c',
  computer: 'computer',
} as const

/** Valeurs de « type de plongée » reconnues par les badges */
export const DIVE_TYPES = {
  boat: 'Bateau',
  shore: 'Bord',
  night: 'Nuit',
  wreck: 'Épave',
  drift: 'Dérivante',
  training: 'Formation',
  exploration: 'Exploration',
  cave: 'Grotte / cavité',
  lake: 'Lac / carrière',
  ice: 'Sous glace',
} as const

export const TECHNICAL_FIELDS: TechnicalField[] = [
  // --- Plongée -----------------------------------------------------------------
  {
    key: TECH.diveType,
    label: 'Type de plongée',
    group: 'dive',
    icon: Ship,
    kind: 'tags',
    options: Object.values(DIVE_TYPES),
  },
  {
    key: TECH.role,
    label: 'Mon rôle',
    group: 'dive',
    icon: GraduationCap,
    kind: 'choice',
    options: ['Élève (en formation)', 'Encadré', 'Autonome', 'Guide de palanquée', 'Encadrant / moniteur'],
  },
  {
    key: 'deco_stops',
    label: 'Paliers',
    group: 'dive',
    icon: Timer,
    kind: 'choice',
    options: ['Palier de sécurité 3 min', 'Paliers obligatoires', 'Aucun palier'],
  },
  {
    key: TECH.avgDepth,
    label: 'Profondeur moyenne',
    group: 'dive',
    icon: ArrowDownToLine,
    kind: 'number',
    unit: 'm',
    min: 0,
    max: 350,
    step: 0.1,
    placeholder: 'ex. 14,2',
    hint: "Fournie par l'ordinateur, elle affine le calcul de consommation.",
  },

  // --- Équipement --------------------------------------------------------------
  {
    key: TECH.tank,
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
    key: TECH.computer,
    label: 'Ordinateur / tables',
    group: 'equipment',
    icon: Watch,
    kind: 'choice',
    options: ['Garmin Descent', 'Shearwater', 'Suunto', 'Mares', 'Scubapro', 'Tables MN90'],
  },

  // --- Gaz & pression ------------------------------------------------------------
  {
    key: TECH.gas,
    label: 'Mélange',
    group: 'gas',
    icon: Wind,
    kind: 'choice',
    options: ['Air', 'Nitrox 32 %', 'Nitrox 36 %', 'Nitrox 40 %', 'Trimix'],
  },
  {
    key: TECH.pressureStart,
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
    key: TECH.pressureEnd,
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

  // --- Conditions ----------------------------------------------------------------
  {
    key: TECH.waterTemp,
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
  {
    key: 'current',
    label: 'Courant',
    group: 'conditions',
    icon: Navigation,
    kind: 'choice',
    options: ['Nul', 'Faible', 'Moyen', 'Fort'],
  },
  {
    key: 'sea_state',
    label: 'État de la mer',
    group: 'conditions',
    icon: Waves,
    kind: 'choice',
    options: ['Calme', 'Peu agitée', 'Agitée', 'Forte houle'],
  },
  {
    key: 'weather',
    label: 'Météo',
    group: 'conditions',
    icon: CloudSun,
    kind: 'choice',
    options: ['Ensoleillé', 'Nuageux', 'Pluie', 'Vent fort'],
  },
]

export const TECHNICAL_FIELD_BY_KEY = new Map(TECHNICAL_FIELDS.map((f) => [f.key, f]))

/** Icône générique pour les clés inconnues du registre (anciens champs, imports…). */
export const UNKNOWN_FIELD_ICON = Droplets

/** Valeurs brutes du formulaire */
export type TechnicalDraft = Record<string, string | string[]>

export function technicalToDraft(params: TechnicalParams | null | undefined): TechnicalDraft {
  const draft: TechnicalDraft = {}
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === null || value === undefined) continue
    const field = TECHNICAL_FIELD_BY_KEY.get(key)
    if (Array.isArray(value)) draft[key] = value.map(String)
    else if (field?.kind === 'tags') draft[key] = [String(value)]
    else if (field?.kind === 'number' && typeof value === 'number') draft[key] = formatNumber(value, 2).replace(/\s/g, '')
    else draft[key] = String(value)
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
    const raw = draft[field.key]
    if (field.kind === 'tags') {
      const list = (Array.isArray(raw) ? raw : raw ? [raw] : []).map((v) => v.trim().slice(0, 40)).filter(Boolean)
      const unique = [...new Set(list)].slice(0, 12)
      if (unique.length) params[field.key] = unique
      continue
    }
    const text = (Array.isArray(raw) ? raw.join(', ') : (raw ?? '')).trim()
    if (text === '') continue
    if (field.kind === 'choice') {
      params[field.key] = text.slice(0, 80)
      continue
    }
    const value = parseDecimal(text)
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

/** Valeur lisible : 2.5 + kg → « 2,5 kg » ; ['Bateau','Nuit'] → « Bateau, Nuit » */
export function formatTechnicalValue(key: string, value: TechnicalValue): string {
  const field = TECHNICAL_FIELD_BY_KEY.get(key)
  if (Array.isArray(value)) return value.join(', ')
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

/** Lecture sûre d'un nombre dans les paramètres techniques */
export function techNumber(params: TechnicalParams, key: string): number | null {
  const v = params[key]
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** Lecture d'une liste (tags) dans les paramètres techniques */
export function techTags(params: TechnicalParams, key: string): string[] {
  const v = params[key]
  if (Array.isArray(v)) return v.map(String)
  return typeof v === 'string' && v ? [v] : []
}
