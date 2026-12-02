/**
 * Consommation d'air ramenée à la surface (SAC, en L/min) :
 *   (P début − P fin) × volume bouteille / (durée × pression absolue moyenne)
 * La pression absolue moyenne vaut 1 + profondeur moyenne / 10. Sans profondeur moyenne
 * (fournie par un ordinateur), on l'estime aux 2/3 de la profondeur max : c'est alors
 * une estimation, signalée comme telle.
 */
import { TECH, techNumber } from './technical-fields'
import type { TechnicalParams } from './types'

/** « Acier 12 L » → 12 ; « Bi-bouteille 2×12 L » → 24 ; « Alu S80 (11 L) » → 11 */
export function tankVolumeLiters(tank: unknown): number | null {
  if (typeof tank !== 'string') return null
  const twin = /(\d)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*l/i.exec(tank)
  if (twin) return Number(twin[1]) * Number(twin[2]!.replace(',', '.'))
  const single = /(\d+(?:[.,]\d+)?)\s*l\b/i.exec(tank)
  if (single) return Number(single[1]!.replace(',', '.'))
  if (/s80/i.test(tank)) return 11.1
  return null
}

export type Consumption = { litersPerMin: number; estimated: boolean; gasUsedLiters: number }

export function airConsumption(dive: { duration_min: number; max_depth_m: number; technical: TechnicalParams }): Consumption | null {
  const start = techNumber(dive.technical, TECH.pressureStart)
  const end = techNumber(dive.technical, TECH.pressureEnd)
  const volume = tankVolumeLiters(dive.technical[TECH.tank])
  if (start === null || end === null || volume === null || start <= end || dive.duration_min <= 0) return null
  const avg = techNumber(dive.technical, TECH.avgDepth)
  const depth = avg ?? (dive.max_depth_m * 2) / 3
  const ambient = 1 + depth / 10
  const gasUsedLiters = (start - end) * volume
  const litersPerMin = gasUsedLiters / dive.duration_min / ambient
  if (!Number.isFinite(litersPerMin) || litersPerMin <= 0 || litersPerMin > 150) return null
  return { litersPerMin: Math.round(litersPerMin * 10) / 10, estimated: avg === null, gasUsedLiters: Math.round(gasUsedLiters) }
}
