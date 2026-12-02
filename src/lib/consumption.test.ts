import { describe, expect, it } from 'vitest'
import { airConsumption, tankVolumeLiters } from './consumption'

describe('consommation', () => {
  it('lit le volume de la bouteille', () => {
    expect(tankVolumeLiters('Acier 12 L')).toBe(12)
    expect(tankVolumeLiters('Bi-bouteille 2×12 L')).toBe(24)
    expect(tankVolumeLiters('Alu S80 (11 L)')).toBe(11)
    expect(tankVolumeLiters('Recycleur')).toBeNull()
  })

  it('calcule le SAC avec la profondeur moyenne', () => {
    // 150 bar × 12 L = 1800 L, 45 min, prof. moyenne 20 m → 3 bar → 1800/45/3 = 13,3
    const c = airConsumption({
      duration_min: 45,
      max_depth_m: 30,
      technical: { tank_type: 'Acier 12 L', pressure_start_bar: 200, pressure_end_bar: 50, avg_depth_m: 20 },
    })
    expect(c).toEqual({ litersPerMin: 13.3, estimated: false, gasUsedLiters: 1800 })
  })

  it('estime sans profondeur moyenne et refuse les données incohérentes', () => {
    const c = airConsumption({ duration_min: 45, max_depth_m: 30, technical: { tank_type: 'Acier 12 L', pressure_start_bar: 200, pressure_end_bar: 50 } })
    expect(c?.estimated).toBe(true)
    expect(airConsumption({ duration_min: 45, max_depth_m: 30, technical: { pressure_start_bar: 200, pressure_end_bar: 50 } })).toBeNull()
    expect(airConsumption({ duration_min: 45, max_depth_m: 30, technical: { tank_type: 'Acier 12 L', pressure_start_bar: 50, pressure_end_bar: 200 } })).toBeNull()
  })
})
