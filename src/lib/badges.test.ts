import { describe, expect, it } from 'vitest'
import { evaluateBadges, newlyEarned } from './badges'
import { computeVisas } from './visas'
import { buildAquarium } from './species'

const dive = (i: number, extra: Partial<Parameters<typeof evaluateBadges>[0][number]> = {}) => ({
  id: `d${i}`,
  started_at: `2026-06-${String(10 + i).padStart(2, '0')}T09:00:00`,
  duration_min: 45,
  max_depth_m: 12,
  technical: {},
  species: [] as string[],
  country_code: 'FR',
  photo_count: 0,
  site_name: `Site ${i}`,
  ...extra,
})

describe('badges', () => {
  it('débloque le premier tampon et date l’obtention', () => {
    const states = evaluateBadges([dive(2), dive(1)])
    const first = states.find((s) => s.badge.id === 'first')!
    expect(first.earned).toBe(true)
    expect(first.earnedDiveId).toBe('d1')
  })

  it('détecte nuit, épave et profondeur', () => {
    const states = evaluateBadges([dive(1, { technical: { dive_type: ['Bateau', 'Nuit'] } }), dive(2, { max_depth_m: 41 })])
    const by = Object.fromEntries(states.map((s) => [s.badge.id, s]))
    expect(by.night!.earned).toBe(true)
    expect(by.wreck!.earned).toBe(false)
    expect(by.z40!.earnedDiveId).toBe('d2')
    expect(by.d10!.progressLabel).toBe('2 / 10')
  })

  it('compte les pays et espèces distincts', () => {
    const dives = [dive(1, { country_code: 'FR', species: ['Mérou brun', 'Poulpe'] }), dive(2, { country_code: 'EG', species: ['poulpe', 'Raie manta'] }), dive(3, { country_code: 'HR' })]
    const by = Object.fromEntries(evaluateBadges(dives).map((s) => [s.badge.id, s]))
    expect(by.c3!.earnedDiveId).toBe('d3')
    expect(by.shark!.earned).toBe(true)
    expect(by.s10!.progressLabel).toBe('3 / 10')
  })

  it('annonce les nouveaux badges', () => {
    const before = [dive(1)]
    const after = [dive(1), dive(2, { technical: { dive_type: ['Épave'] } })]
    expect(newlyEarned(before, after).map((b) => b.id)).toEqual(['wreck'])
  })
})

describe('visas & aquarium', () => {
  it('crée un visa par pays avec la date d’entrée', () => {
    const visas = computeVisas([dive(3, { country_code: 'EG' }), dive(1), dive(2, { country_code: 'EG' }), dive(4, { country_code: null })])
    expect(visas.map((v) => v.code)).toEqual(['FR', 'EG'])
    expect(visas[1]!.count).toBe(2)
    expect(visas[1]!.firstDiveId).toBe('d2')
  })

  it('agrège les espèces sans tenir compte de la casse', () => {
    const aq = buildAquarium([dive(1, { species: ['Poulpe', 'Mérou brun'] }), dive(2, { species: ['poulpe'] })])
    expect(aq[0]).toMatchObject({ name: 'Poulpe', count: 2, lastSite: 'Site 2' })
  })
})

describe('historique antérieur', () => {
  it('compte les plongées et heures d’avant le carnet', () => {
    const states = evaluateBadges([], { dives: 30, minutes: 700 })
    const get = (id: string) => states.find((s) => s.badge.id === id)!
    expect(get('d25').earned).toBe(true)
    expect(get('d25').earnedBefore).toBe(true)
    expect(get('d25').progressLabel).toBe('Obtenu (historique)')
    expect(get('d50').earned).toBe(false)
    expect(get('d50').progressLabel).toBe('30 / 50')
    expect(get('h10').earned).toBe(true)
    expect(get('first').earned).toBe(true)
    expect(get('night').earned).toBe(false)
  })
})
