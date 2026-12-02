import type { ProfileSample } from '../types'

/** Plongée lue depuis un fichier d'ordinateur (tous les champs sont facultatifs). */
export type ImportedDive = {
  source: string
  /** Heure locale du site « YYYY-MM-DDTHH:mm:00 » */
  startedAt: string | null
  durationMin: number | null
  maxDepth: number | null
  avgDepth: number | null
  minTemp: number | null
  gasMix: string | null
  pressureStart: number | null
  pressureEnd: number | null
  latitude: number | null
  longitude: number | null
  computer: string | null
  samples: ProfileSample[]
}

export const MAX_SAMPLES = 600

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d

/**
 * Réduit un profil à MAX_SAMPLES points en gardant, dans chaque tranche,
 * le point le plus profond (la profondeur max reste exacte).
 */
export function downsample(samples: ProfileSample[], max = MAX_SAMPLES): ProfileSample[] {
  const clean = samples
    .filter(([t, d]) => Number.isFinite(t) && Number.isFinite(d))
    .map(([t, d, temp]) => [Math.round(t), round(Math.max(0, d)), temp === null || !Number.isFinite(temp) ? null : round(temp)] as ProfileSample)
    .sort((a, b) => a[0] - b[0])
  if (clean.length <= max) return clean
  const size = clean.length / max
  const out: ProfileSample[] = []
  for (let i = 0; i < max; i++) {
    const chunk = clean.slice(Math.floor(i * size), Math.floor((i + 1) * size))
    if (chunk.length) out.push(chunk.reduce((a, b) => (b[1] > a[1] ? b : a)))
  }
  return out
}

export function gasLabel(o2: number | null | undefined, he: number | null | undefined): string | null {
  if (o2 === null || o2 === undefined || !Number.isFinite(o2)) return null
  const oxygen = Math.round(o2)
  const helium = Math.round(he ?? 0)
  if (helium > 0) return `Trimix ${oxygen}/${helium}`
  if (oxygen <= 22) return 'Air'
  return `Nitrox ${oxygen} %`
}

/** Date UTC décalée → chaîne locale « YYYY-MM-DDTHH:mm:00 » (lue avec les getters UTC) */
export function wallClock(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getUTCFullYear()}-${p(date.getUTCMonth() + 1)}-${p(date.getUTCDate())}T${p(date.getUTCHours())}:${p(date.getUTCMinutes())}:00`
}

export function stats(samples: ProfileSample[]) {
  if (!samples.length) return { maxDepth: null, avgDepth: null, minTemp: null, durationMin: null }
  const maxDepth = Math.max(...samples.map((s) => s[1]))
  // profondeur moyenne pondérée par le temps (méthode des trapèzes)
  let area = 0
  for (let i = 1; i < samples.length; i++) {
    const [t0, d0] = samples[i - 1]!
    const [t1, d1] = samples[i]!
    area += ((d0 + d1) / 2) * (t1 - t0)
  }
  const span = samples[samples.length - 1]![0] - samples[0]![0]
  const temps = samples.map((s) => s[2]).filter((t): t is number => t !== null)
  return {
    maxDepth: round(maxDepth),
    avgDepth: span > 0 ? round(area / span) : null,
    minTemp: temps.length ? round(Math.min(...temps)) : null,
    durationMin: span > 0 ? Math.max(1, Math.round(span / 60)) : null,
  }
}
