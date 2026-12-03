import { describe, expect, it } from 'vitest'
import { formatInterval, intervalKind, noFlyAdvice, successiveDiveIds, surfaceIntervalBefore, type SafetyDive } from './safety'

const dive = (id: string, started_at: string, duration_min = 40, technical: SafetyDive['technical'] = {}): SafetyDive => ({
  id,
  started_at,
  duration_min,
  max_depth_m: 20,
  technical,
})

describe('intervalle de surface', () => {
  const a = dive('a', '2026-07-10T09:00:00', 45) // sortie 09:45
  const b = dive('b', '2026-07-10T14:15:00', 40) // 4 h 30 après
  const c = dive('c', '2026-07-12T10:00:00', 40)

  it('calcule l’intervalle avec la plongée précédente', () => {
    const r = surfaceIntervalBefore(b, [c, a, b])
    expect(r?.previous.id).toBe('a')
    expect(r?.minutes).toBe(270)
    expect(r?.kind).toBe('successive')
    expect(formatInterval(270)).toBe('4 h 30')
  })

  it('aucune plongée précédente', () => {
    expect(surfaceIntervalBefore(a, [a, b, c])).toBeNull()
  })

  it('classe consécutive / successive / isolée', () => {
    expect(intervalKind(10)).toBe('consecutive')
    expect(intervalKind(15)).toBe('successive')
    expect(intervalKind(720)).toBe('successive')
    expect(intervalKind(721)).toBe('none')
  })

  it('repère les plongées successives du carnet', () => {
    expect([...successiveDiveIds([c, b, a])]).toEqual(['b'])
  })
})

describe('délai avant l’avion', () => {
  it('12 h après une seule plongée', () => {
    const r = noFlyAdvice([dive('a', '2026-07-10T09:00:00', 60)], new Date(2026, 6, 10, 12, 0))
    expect(r?.hours).toBe(12)
    expect(r?.until).toEqual(new Date(2026, 6, 10, 22, 0))
    expect(r?.remainingMin).toBe(600)
  })

  it('18 h après plusieurs plongées', () => {
    const r = noFlyAdvice([dive('a', '2026-07-10T09:00:00', 40), dive('b', '2026-07-10T14:00:00', 40)], new Date(2026, 6, 10, 16, 0))
    expect(r?.hours).toBe(18)
    expect(r?.reason).toMatch(/journée/)
  })

  it('24 h après des paliers obligatoires', () => {
    const r = noFlyAdvice([dive('a', '2026-07-10T09:00:00', 40, { deco_stops: 'Paliers obligatoires' })], new Date(2026, 6, 10, 12, 0))
    expect(r?.hours).toBe(24)
  })

  it('rien au-delà de 48 h', () => {
    expect(noFlyAdvice([dive('a', '2026-07-01T09:00:00')], new Date(2026, 6, 10))).toBeNull()
  })

  it('ignore les plongées futures', () => {
    expect(noFlyAdvice([dive('a', '2026-08-01T09:00:00')], new Date(2026, 6, 10))).toBeNull()
  })
})
