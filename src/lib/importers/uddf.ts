/**
 * Lecture des fichiers UDDF (format d'échange universel : Subsurface, Shearwater Cloud,
 * MacDive, DivingLog…). Un fichier peut contenir plusieurs plongées.
 */
import type { ProfileSample } from '../types'
import { downsample, gasLabel, stats, type ImportedDive } from './types'

const KELVIN = 273.15

function child(el: Element | null | undefined, name: string): Element | null {
  if (!el) return null
  for (const c of Array.from(el.children)) if (c.localName.toLowerCase() === name) return c
  return null
}
function path(el: Element | null | undefined, ...names: string[]): Element | null {
  let cur: Element | null | undefined = el
  for (const n of names) cur = child(cur, n)
  return cur ?? null
}
function numberOf(el: Element | null): number | null {
  if (!el?.textContent) return null
  const v = Number(el.textContent.trim())
  return Number.isFinite(v) ? v : null
}

export function parseUddf(text: string): ImportedDive[] {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Fichier UDDF illisible.')
  const root = doc.documentElement
  if (root.localName.toLowerCase() !== 'uddf') throw new Error("Ce fichier n'est pas au format UDDF.")

  // Mélanges déclarés : id → libellé
  const mixes = new Map<string, string>()
  for (const mix of Array.from(doc.getElementsByTagName('mix'))) {
    const o2 = numberOf(child(mix, 'o2'))
    const he = numberOf(child(mix, 'he'))
    const label = gasLabel(o2 !== null ? (o2 <= 1 ? o2 * 100 : o2) : null, he !== null ? (he <= 1 ? he * 100 : he) : 0)
    if (mix.getAttribute('id') && label) mixes.set(mix.getAttribute('id')!, label)
  }
  const software = path(root, 'generator', 'name')?.textContent?.trim() || null

  return Array.from(doc.getElementsByTagName('dive')).map((dive) => {
    const before = child(dive, 'informationbeforedive')
    const after = child(dive, 'informationafterdive')
    const dt = child(before, 'datetime')?.textContent?.trim() ?? null
    // « 2026-06-10T09:30:00 » (heure locale) ; un éventuel fuseau est ignoré
    const startedAt = dt && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dt) ? `${dt.slice(0, 16)}:00` : null

    const samples: ProfileSample[] = []
    let firstMix: string | null = null
    let pressureStart: number | null = null
    let pressureEnd: number | null = null
    for (const wp of Array.from(path(dive, 'samples')?.children ?? [])) {
      if (wp.localName.toLowerCase() !== 'waypoint') continue
      const t = numberOf(child(wp, 'divetime'))
      const d = numberOf(child(wp, 'depth'))
      const k = numberOf(child(wp, 'temperature'))
      if (t !== null && d !== null) samples.push([t, d, k !== null ? k - KELVIN : null])
      const sw = child(wp, 'switchmix')?.getAttribute('ref')
      if (!firstMix && sw && mixes.has(sw)) firstMix = mixes.get(sw)!
      const p = numberOf(child(wp, 'tankpressure'))
      if (p !== null) {
        const bar = p > 1000 ? p / 1e5 : p // UDDF : pascals
        pressureStart ??= bar
        pressureEnd = bar
      }
    }
    const computed = stats(samples)
    const greatest = numberOf(child(after, 'greatestdepth'))
    const avg = numberOf(child(after, 'averagedepth'))
    const duration = numberOf(child(after, 'diveduration'))
    const minTempK = numberOf(child(after, 'lowesttemperature'))

    return {
      source: `${software ?? 'Fichier'} (UDDF)`,
      startedAt,
      durationMin: duration !== null ? Math.max(1, Math.round(duration / 60)) : computed.durationMin,
      maxDepth: greatest ?? computed.maxDepth,
      avgDepth: avg ?? computed.avgDepth,
      minTemp: minTempK !== null ? Math.round((minTempK - KELVIN) * 10) / 10 : computed.minTemp,
      gasMix: firstMix ?? (mixes.size === 1 ? [...mixes.values()][0]! : null),
      pressureStart: pressureStart !== null ? Math.round(pressureStart) : null,
      pressureEnd: pressureEnd !== null ? Math.round(pressureEnd) : null,
      latitude: null,
      longitude: null,
      computer: null,
      samples: downsample(samples),
    }
  })
}
