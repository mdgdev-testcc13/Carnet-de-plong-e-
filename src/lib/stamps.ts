import type { StampInk } from './types'

/** Couleur d'encre des tampons, choisie par la base selon la profondeur max. */
export const STAMP_INKS: Record<StampInk, { color: string; label: string; range: string }> = {
  lagoon: { color: '#0e7c86', label: 'Lagon', range: '0 – 6 m' },
  teal: { color: '#0f766e', label: 'Turquoise', range: '6 – 12 m' },
  blue: { color: '#1d4ed8', label: 'Bleu', range: '12 – 20 m' },
  indigo: { color: '#3730a3', label: 'Indigo', range: '20 – 40 m' },
  crimson: { color: '#b4233c', label: 'Carmin', range: '+ 40 m' },
}

export function inkColor(ink: string): string {
  return STAMP_INKS[ink as StampInk]?.color ?? STAMP_INKS.blue.color
}

/** Pseudo-aléatoire stable à partir d'une chaîne (pour la texture d'encre). */
export function hashSeed(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h) % 1000
}

/** Coupe proprement un texte trop long pour tenir sur le tampon. */
export function truncate(text: string, max: number): string {
  const clean = text.trim()
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}
