/**
 * Calculs Nitrox : pression partielle d'oxygène (PpO2), profondeur maximale d'utilisation (MOD),
 * meilleur mélange et profondeur équivalente air (EAD).
 *
 *   PpO2 = FO2 × Pabs        avec Pabs = 1 + profondeur / 10
 *   MOD  = (PpO2 max / FO2 − 1) × 10
 *
 * ⚠️ Aide-mémoire pédagogique : l'analyse du mélange et l'ordinateur de plongée font foi.
 */
import { TECH } from './technical-fields'
import type { TechnicalParams } from './types'

export const PPO2_WORK = 1.4
export const PPO2_LIMIT = 1.6
export const FO2_AIR = 0.21

/**
 * Fraction d'oxygène à partir d'un libellé de mélange.
 * « Air » → 0,21 · « Nitrox 32 % » / « EAN32 » / « 36 » → 0,32 / 0,36 · « Trimix 18/45 » → 0,18 · « Oxygène » → 1
 */
export function oxygenFraction(gas: unknown): number | null {
  if (typeof gas === 'number') return gas > 0 && gas <= 1 ? gas : gas > 1 && gas <= 100 ? gas / 100 : null
  if (typeof gas !== 'string') return null
  const text = gas.trim().toLowerCase()
  if (!text) return null
  if (/^air\b/.test(text)) return FO2_AIR
  if (/oxyg[eè]ne|^o2$|^100\s*%?$/.test(text)) return 1
  const trimix = /(?:trimix|tx)\s*(\d{1,2})\s*\/\s*\d{1,2}/.exec(text)
  if (trimix) return Number(trimix[1]) / 100
  const pct = /(\d{2,3})(?:[.,]\d+)?\s*%?/.exec(text)
  if (pct) {
    const v = Number(pct[1])
    if (v >= 21 && v <= 100) return v / 100
  }
  return null
}

const floor1 = (n: number) => Math.floor(n * 10 + 1e-9) / 10

/** Profondeur maximale d'utilisation (m), arrondie au décimètre inférieur. */
export function maxOperatingDepth(fo2: number, ppo2 = PPO2_WORK): number {
  return floor1((ppo2 / fo2 - 1) * 10)
}

export function ppo2At(fo2: number, depthM: number): number {
  return Math.round(fo2 * (1 + depthM / 10) * 100) / 100
}

/** Meilleur mélange pour une profondeur (FO2 arrondie au pourcent inférieur, bornée 21–100 %). */
export function bestMix(depthM: number, ppo2 = PPO2_WORK): number {
  const fo2 = Math.floor((ppo2 / (1 + depthM / 10)) * 100 + 1e-9) / 100
  return Math.min(1, Math.max(FO2_AIR, fo2))
}

/** Profondeur équivalente air (m) : utile avec des tables à l'air. */
export function equivalentAirDepth(fo2: number, depthM: number): number {
  return Math.max(0, floor1(((depthM + 10) * (1 - fo2)) / 0.79 - 10))
}

export type GasCheck = {
  fo2: number
  ppo2: number
  mod14: number
  mod16: number
  level: 'ok' | 'warn' | 'danger'
  isNitrox: boolean
}

/** Contrôle du mélange déclaré pour une plongée (null si mélange inconnu). */
export function gasCheck(dive: { max_depth_m: number; technical: TechnicalParams }): GasCheck | null {
  const fo2 = oxygenFraction(dive.technical[TECH.gas])
  if (fo2 === null) return null
  const ppo2 = ppo2At(fo2, dive.max_depth_m)
  return {
    fo2,
    ppo2,
    mod14: maxOperatingDepth(fo2, PPO2_WORK),
    mod16: maxOperatingDepth(fo2, PPO2_LIMIT),
    level: ppo2 > PPO2_LIMIT ? 'danger' : ppo2 > PPO2_WORK ? 'warn' : 'ok',
    isNitrox: fo2 > FO2_AIR + 0.005,
  }
}
