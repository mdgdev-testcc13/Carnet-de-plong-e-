import type { LucideIcon } from 'lucide-react'
import { Award, BadgeCheck, FileText, HeartPulse, IdCard, ShieldCheck, Ticket } from 'lucide-react'
import { parseLocalDateTime } from './format'
import type { DocumentCategory } from './types'

export type CategoryMeta = {
  value: DocumentCategory
  label: string
  icon: LucideIcon
  /** Dégradé de la carte « wallet » */
  gradient: string
  examples: string
}

export const DOCUMENT_CATEGORIES: CategoryMeta[] = [
  {
    value: 'certification',
    label: 'Brevet / niveau',
    icon: Award,
    gradient: 'from-ocean-700 via-ocean-800 to-ocean-950',
    examples: 'Niveau 1, 2, 3 FFESSM, Open Water, Guide de palanquée…',
  },
  {
    value: 'specialty',
    label: 'Qualification',
    icon: BadgeCheck,
    gradient: 'from-indigo-500 via-indigo-700 to-indigo-950',
    examples: 'Nitrox, RIFAP, épave, plongée de nuit…',
  },
  {
    value: 'card',
    label: 'Carte de niveau',
    icon: IdCard,
    gradient: 'from-sky-500 via-sky-700 to-ocean-900',
    examples: 'Carte CMAS, carte PADI…',
  },
  {
    value: 'license',
    label: 'Licence',
    icon: Ticket,
    gradient: 'from-teal-500 via-teal-700 to-teal-950',
    examples: 'Licence fédérale FFESSM de la saison',
  },
  {
    value: 'medical',
    label: 'Certificat médical',
    icon: HeartPulse,
    gradient: 'from-rose-500 via-rose-700 to-rose-950',
    examples: "Certificat d'absence de contre-indication",
  },
  {
    value: 'insurance',
    label: 'Assurance',
    icon: ShieldCheck,
    gradient: 'from-emerald-500 via-emerald-700 to-emerald-950',
    examples: 'Assurance complémentaire, DAN…',
  },
  {
    value: 'other',
    label: 'Autre',
    icon: FileText,
    gradient: 'from-[#64748b] via-[#334155] to-[#0f172a]',
    examples: 'Tout autre justificatif',
  },
]

export const CATEGORY_BY_VALUE = new Map(DOCUMENT_CATEGORIES.map((c) => [c.value, c]))

export function categoryMeta(value: string): CategoryMeta {
  return CATEGORY_BY_VALUE.get(value as DocumentCategory) ?? DOCUMENT_CATEGORIES[DOCUMENT_CATEGORIES.length - 1]!
}

export const SUGGESTED_ISSUERS = ['FFESSM', 'CMAS', 'PADI', 'SSI', 'ANMP', 'FSGT', 'NAUI', 'DAN']

/** Seuil d'alerte avant expiration */
export const EXPIRY_WARNING_DAYS = 30

export type ExpiryStatus =
  | { kind: 'none' }
  | { kind: 'valid'; days: number }
  | { kind: 'soon'; days: number }
  | { kind: 'expired'; days: number }

export function expiryStatus(expiresOn: string | null | undefined, now = new Date()): ExpiryStatus {
  if (!expiresOn) return { kind: 'none' }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const expiry = parseLocalDateTime(expiresOn).getTime()
  const days = Math.round((expiry - today) / 86_400_000)
  if (days < 0) return { kind: 'expired', days: -days }
  if (days <= EXPIRY_WARNING_DAYS) return { kind: 'soon', days }
  return { kind: 'valid', days }
}

export function expiryLabel(status: ExpiryStatus): string {
  switch (status.kind) {
    case 'none':
      return 'Sans expiration'
    case 'valid':
      return 'Valide'
    case 'soon':
      return status.days === 0 ? "Expire aujourd'hui" : `Expire dans ${status.days} j`
    case 'expired':
      return status.days === 0 ? 'Expiré' : `Expiré depuis ${status.days} j`
  }
}

export const ACCEPTED_DOCUMENT_TYPES = 'image/*,application/pdf'
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024

export function isPdf(mime: string | null | undefined, name?: string | null): boolean {
  return mime === 'application/pdf' || Boolean(name?.toLowerCase().endsWith('.pdf'))
}
