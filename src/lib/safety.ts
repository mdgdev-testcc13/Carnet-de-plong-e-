/**
 * Sécurité : intervalle de surface, plongées successives et délai avant de prendre l'avion.
 *
 * ⚠️ Indications générales, pas un outil de décompression : l'ordinateur de plongée,
 * les tables utilisées et le directeur de plongée font foi.
 *
 * Repères utilisés (DAN, recommandations 2002 reprises par la plupart des fédérations) :
 *   - une seule plongée sans palier obligatoire  → 12 h minimum avant l'avion
 *   - plusieurs plongées dans la journée ou sur plusieurs jours → 18 h minimum
 *   - plongée avec paliers obligatoires           → 24 h (« nettement plus de 18 h »)
 *
 * Tables MN90 : deux plongées séparées de moins de 15 min sont « consécutives » (une seule
 * plongée), de 15 min à 12 h elles sont « successives » (azote résiduel pris en compte).
 */
import { parseLocalDateTime } from './format'
import { techTags } from './technical-fields'
import type { TechnicalParams } from './types'

export type SafetyDive = {
  id: string
  started_at: string
  duration_min: number
  max_depth_m: number
  technical: TechnicalParams
}

export const CONSECUTIVE_MAX_MIN = 15
export const SUCCESSIVE_MAX_MIN = 12 * 60

const MINUTE = 60_000

export function diveStart(d: Pick<SafetyDive, 'started_at'>): Date {
  return parseLocalDateTime(d.started_at)
}

export function diveEnd(d: Pick<SafetyDive, 'started_at' | 'duration_min'>): Date {
  return new Date(diveStart(d).getTime() + d.duration_min * MINUTE)
}

export type IntervalKind = 'consecutive' | 'successive' | 'none'

export function intervalKind(minutes: number): IntervalKind {
  if (minutes < CONSECUTIVE_MAX_MIN) return 'consecutive'
  if (minutes <= SUCCESSIVE_MAX_MIN) return 'successive'
  return 'none'
}

export type SurfaceInterval = {
  /** Minutes entre la sortie de l'eau précédente et l'immersion */
  minutes: number
  kind: IntervalKind
  previous: SafetyDive
}

/** Plongée précédente (terminée avant le début de celle-ci) et intervalle de surface. */
export function surfaceIntervalBefore(dive: SafetyDive, dives: SafetyDive[]): SurfaceInterval | null {
  const start = diveStart(dive).getTime()
  let previous: SafetyDive | null = null
  let previousEnd = -Infinity
  for (const d of dives) {
    if (d.id === dive.id) continue
    const s = diveStart(d).getTime()
    if (s >= start) continue
    const end = diveEnd(d).getTime()
    if (end > previousEnd) {
      previous = d
      previousEnd = end
    }
  }
  if (!previous) return null
  const minutes = Math.max(0, Math.round((start - previousEnd) / MINUTE))
  return { minutes, kind: intervalKind(minutes), previous }
}

/** Identifiants des plongées « successives » (moins de 12 h après la précédente). */
export function successiveDiveIds(dives: SafetyDive[]): Set<string> {
  const chrono = [...dives].sort((a, b) => a.started_at.localeCompare(b.started_at))
  const ids = new Set<string>()
  let lastEnd = -Infinity
  for (const d of chrono) {
    const start = diveStart(d).getTime()
    if (start - lastEnd <= SUCCESSIVE_MAX_MIN * MINUTE) ids.add(d.id)
    lastEnd = Math.max(lastEnd, diveEnd(d).getTime())
  }
  return ids
}

/** « 1 h 05 » / « 45 min » */
export function formatInterval(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h >= 48) return `${Math.floor(h / 24)} jours`
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

export function hadDecoStops(d: SafetyDive): boolean {
  const stops = techTags(d.technical, 'deco_stops').join(' ').toLowerCase()
  return /obligatoire|décompression|deco/.test(stops)
}

export type NoFly = {
  /** Heure (locale) à partir de laquelle l'avion est envisageable */
  until: Date
  hours: 12 | 18 | 24
  reason: string
  /** Minutes restantes (0 si déjà écoulé) */
  remainingMin: number
  lastDive: SafetyDive
}

/**
 * Délai indicatif avant de prendre l'avion après la dernière plongée.
 * Renvoie null s'il n'y a pas de plongée dans les dernières 48 h.
 */
export function noFlyAdvice(dives: SafetyDive[], now = new Date()): NoFly | null {
  const done = dives.filter((d) => diveStart(d).getTime() <= now.getTime())
  if (!done.length) return null
  const last = done.reduce((a, b) => (diveEnd(b) > diveEnd(a) ? b : a))
  const lastEnd = diveEnd(last).getTime()
  if (now.getTime() - lastEnd > 48 * 3600_000) return null

  // Plongées des 48 h précédant la dernière sortie de l'eau
  const recent = done.filter((d) => lastEnd - diveEnd(d).getTime() <= 48 * 3600_000)
  const days = new Set(recent.map((d) => d.started_at.slice(0, 10)))

  let hours: NoFly['hours'] = 12
  let reason = 'Une seule plongée sans palier obligatoire'
  if (recent.some(hadDecoStops)) {
    hours = 24
    reason = 'Plongée avec paliers obligatoires'
  } else if (recent.length > 1) {
    hours = 18
    reason = days.size > 1 ? 'Plongées sur plusieurs jours' : 'Plusieurs plongées dans la journée'
  }

  const until = new Date(lastEnd + hours * 3600_000)
  return {
    until,
    hours,
    reason,
    remainingMin: Math.max(0, Math.ceil((until.getTime() - now.getTime()) / MINUTE)),
    lastDive: last,
  }
}

/** Numéros d'urgence (France / Europe), utilisables hors ligne. */
export const EMERGENCY_NUMBERS = [
  { number: '196', label: 'Urgence en mer (CROSS)', hint: 'Depuis un téléphone, en mer ou sur le littoral' },
  { number: '112', label: 'Numéro d’urgence européen', hint: 'Fonctionne partout en Europe, même sans réseau de votre opérateur' },
  { number: '15', label: 'SAMU', hint: 'Urgence médicale à terre (France)' },
  { number: '18', label: 'Pompiers', hint: 'France' },
] as const
