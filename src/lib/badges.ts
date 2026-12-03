/**
 * Badges : calculés à partir du carnet, sans rien stocker en base.
 * Chaque badge connaît la plongée qui l'a débloqué (date d'obtention).
 */
import type { LucideIcon } from 'lucide-react'
import {
  Anchor,
  ArrowDown,
  Award,
  Camera,
  Clock,
  Fish,
  Globe,
  Hourglass,
  Microscope,
  Moon,
  Snowflake,
  Sun,
  Sunrise,
  Waves,
  Wind,
  Stamp,
  Shell,
  Medal,
  Trophy,
  Crown,
} from 'lucide-react'
import { parseLocalDateTime } from './format'
import { DIVE_TYPES, TECH, techNumber, techTags } from './technical-fields'
import { speciesInfo } from './species'
import type { DiveEntry } from './types'

type BadgeDive = Pick<DiveEntry, 'id' | 'started_at' | 'duration_min' | 'max_depth_m' | 'technical' | 'species' | 'country_code' | 'photo_count'>

/** Historique antérieur au carnet numérique (plongées et minutes) */
export type PriorLog = { dives: number; minutes: number }

type Rule =
  | { kind: 'first'; test: (d: BadgeDive) => boolean }
  | { kind: 'sum'; value: (d: BadgeDive) => number; target: number; unit?: string; prior?: keyof PriorLog }
  | { kind: 'distinct'; keys: (d: BadgeDive) => string[]; target: number }

export type BadgeDef = {
  id: string
  label: string
  description: string
  icon: LucideIcon
  tier: 'bronze' | 'silver' | 'gold'
  rule: Rule
}

const hasType = (d: BadgeDive, type: string) => techTags(d.technical, TECH.diveType).includes(type)
const count = (target: number): Rule => ({ kind: 'sum', value: () => 1, target, prior: 'dives' })

export const BADGES: BadgeDef[] = [
  { id: 'first', label: 'Premier tampon', description: 'Enregistrer sa première plongée', icon: Stamp, tier: 'bronze', rule: count(1) },
  { id: 'd10', label: 'Dizaine', description: '10 plongées enregistrées', icon: Medal, tier: 'bronze', rule: count(10) },
  { id: 'd25', label: 'Quart de cent', description: '25 plongées enregistrées', icon: Medal, tier: 'silver', rule: count(25) },
  { id: 'd50', label: 'Demi-centurion', description: '50 plongées enregistrées', icon: Trophy, tier: 'silver', rule: count(50) },
  { id: 'd100', label: 'Centurion', description: '100 plongées enregistrées', icon: Crown, tier: 'gold', rule: count(100) },
  { id: 'h10', label: '10 heures', description: '10 h cumulées sous l’eau', icon: Clock, tier: 'bronze', rule: { kind: 'sum', value: (d) => d.duration_min, target: 600, unit: 'min', prior: 'minutes' } },
  { id: 'h50', label: '50 heures', description: '50 h cumulées sous l’eau', icon: Hourglass, tier: 'silver', rule: { kind: 'sum', value: (d) => d.duration_min, target: 3000, unit: 'min', prior: 'minutes' } },
  { id: 'h100', label: '100 heures', description: '100 h cumulées sous l’eau', icon: Hourglass, tier: 'gold', rule: { kind: 'sum', value: (d) => d.duration_min, target: 6000, unit: 'min', prior: 'minutes' } },
  { id: 'z20', label: 'Zone des 20 m', description: 'Atteindre 20 m', icon: ArrowDown, tier: 'bronze', rule: { kind: 'first', test: (d) => d.max_depth_m >= 20 } },
  { id: 'z40', label: 'Zone des 40 m', description: 'Atteindre 40 m', icon: ArrowDown, tier: 'silver', rule: { kind: 'first', test: (d) => d.max_depth_m >= 40 } },
  { id: 'z60', label: 'Grand bleu', description: 'Dépasser 60 m', icon: ArrowDown, tier: 'gold', rule: { kind: 'first', test: (d) => d.max_depth_m > 60 } },
  { id: 'night', label: 'Noctambule', description: 'Une plongée de nuit', icon: Moon, tier: 'silver', rule: { kind: 'first', test: (d) => hasType(d, DIVE_TYPES.night) } },
  { id: 'wreck', label: 'Chasseur d’épaves', description: 'Une plongée sur épave', icon: Anchor, tier: 'silver', rule: { kind: 'first', test: (d) => hasType(d, DIVE_TYPES.wreck) } },
  { id: 'drift', label: 'Au fil du courant', description: 'Une plongée dérivante', icon: Waves, tier: 'bronze', rule: { kind: 'first', test: (d) => hasType(d, DIVE_TYPES.drift) } },
  { id: 'nitrox', label: 'Nitrox', description: 'Plonger au Nitrox', icon: Wind, tier: 'bronze', rule: { kind: 'first', test: (d) => /nitrox/i.test(String(d.technical[TECH.gas] ?? '')) } },
  { id: 'long', label: 'Marathon', description: 'Une plongée de 70 min ou plus', icon: Hourglass, tier: 'silver', rule: { kind: 'first', test: (d) => d.duration_min >= 70 } },
  { id: 'early', label: 'Lève-tôt', description: 'Être à l’eau avant 8 h', icon: Sunrise, tier: 'bronze', rule: { kind: 'first', test: (d) => parseLocalDateTime(d.started_at).getHours() < 8 } },
  { id: 'cold', label: 'Eau fraîche', description: 'Plonger dans une eau à 12 °C ou moins', icon: Snowflake, tier: 'silver', rule: { kind: 'first', test: (d) => (techNumber(d.technical, TECH.waterTemp) ?? 99) <= 12 } },
  { id: 'warm', label: 'Eaux chaudes', description: 'Plonger dans une eau à 26 °C ou plus', icon: Sun, tier: 'bronze', rule: { kind: 'first', test: (d) => (techNumber(d.technical, TECH.waterTemp) ?? -99) >= 26 } },
  { id: 'c3', label: 'Globe-plongeur', description: 'Plonger dans 3 pays', icon: Globe, tier: 'silver', rule: { kind: 'distinct', keys: (d) => (d.country_code ? [d.country_code] : []), target: 3 } },
  { id: 'c7', label: 'Grand voyageur', description: 'Plonger dans 7 pays', icon: Globe, tier: 'gold', rule: { kind: 'distinct', keys: (d) => (d.country_code ? [d.country_code] : []), target: 7 } },
  { id: 's10', label: 'Naturaliste', description: 'Observer 10 espèces différentes', icon: Fish, tier: 'bronze', rule: { kind: 'distinct', keys: (d) => d.species.map((s) => s.toLowerCase()), target: 10 } },
  { id: 's40', label: 'Biologiste', description: 'Observer 40 espèces différentes', icon: Microscope, tier: 'gold', rule: { kind: 'distinct', keys: (d) => d.species.map((s) => s.toLowerCase()), target: 40 } },
  { id: 'shark', label: 'Dents de la mer', description: 'Croiser un requin ou une raie', icon: Award, tier: 'silver', rule: { kind: 'first', test: (d) => d.species.some((s) => speciesInfo(s)?.group === 'shark') } },
  { id: 'turtle', label: 'Rencontre tortue', description: 'Croiser une tortue', icon: Shell, tier: 'bronze', rule: { kind: 'first', test: (d) => d.species.some((s) => speciesInfo(s)?.group === 'turtle') } },
  { id: 'photo', label: 'Photographe', description: '25 photos dans le carnet', icon: Camera, tier: 'silver', rule: { kind: 'sum', value: (d) => d.photo_count ?? 0, target: 25 } },
]

export type BadgeState = {
  badge: BadgeDef
  earned: boolean
  /** Débloqué grâce à l'historique antérieur (avant le carnet numérique) */
  earnedBefore?: boolean
  /** Date (heure locale) de la plongée qui a débloqué le badge */
  earnedAt: string | null
  earnedDiveId: string | null
  /** 0 → 1 */
  progress: number
  progressLabel: string
}

export function evaluateBadges(dives: BadgeDive[], prior: PriorLog = { dives: 0, minutes: 0 }): BadgeState[] {
  const chrono = [...dives].sort((a, b) => a.started_at.localeCompare(b.started_at))
  return BADGES.map((badge) => {
    const rule = badge.rule
    let earnedDive: BadgeDive | null = null
    let earnedBefore = false
    let current = 0
    let target = 1

    if (rule.kind === 'first') {
      earnedDive = chrono.find(rule.test) ?? null
      current = earnedDive ? 1 : 0
    } else if (rule.kind === 'sum') {
      target = rule.target
      current = rule.prior ? Math.max(0, prior[rule.prior] || 0) : 0
      earnedBefore = current >= target
      for (const d of chrono) {
        current += rule.value(d)
        if (!earnedBefore && !earnedDive && current >= target) earnedDive = d
      }
    } else {
      target = rule.target
      const seen = new Set<string>()
      for (const d of chrono) {
        for (const k of rule.keys(d)) seen.add(k)
        if (!earnedDive && seen.size >= target) earnedDive = d
      }
      current = seen.size
    }

    const progress = Math.min(1, current / target)
    const shown = rule.kind === 'sum' && rule.unit === 'min' ? `${Math.floor(current / 60)} / ${target / 60} h` : `${Math.min(current, target)} / ${target}`
    return {
      badge,
      earned: earnedDive !== null || earnedBefore,
      earnedBefore,
      earnedAt: earnedDive?.started_at ?? null,
      earnedDiveId: earnedDive?.id ?? null,
      progress,
      progressLabel: rule.kind === 'first' ? (earnedDive ? 'Obtenu' : 'À débloquer') : earnedBefore ? 'Obtenu (historique)' : shown,
    }
  })
}

/** Badges débloqués entre deux états du carnet (pour l'annonce après enregistrement). */
export function newlyEarned(before: BadgeDive[], after: BadgeDive[], prior?: PriorLog): BadgeDef[] {
  const had = new Set(evaluateBadges(before, prior).filter((b) => b.earned).map((b) => b.badge.id))
  return evaluateBadges(after, prior)
    .filter((b) => b.earned && !had.has(b.badge.id))
    .map((b) => b.badge)
}
