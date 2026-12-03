import { describe, expect, it } from 'vitest'
import { bestMix, equivalentAirDepth, gasCheck, maxOperatingDepth, oxygenFraction, ppo2At } from './nitrox'

describe('nitrox', () => {
  it('lit la fraction d’oxygène', () => {
    expect(oxygenFraction('Air')).toBe(0.21)
    expect(oxygenFraction('Nitrox 32 %')).toBe(0.32)
    expect(oxygenFraction('EAN36')).toBe(0.36)
    expect(oxygenFraction('Trimix 18/45')).toBe(0.18)
    expect(oxygenFraction('Oxygène')).toBe(1)
    expect(oxygenFraction('Trimix')).toBeNull()
    expect(oxygenFraction(undefined)).toBeNull()
  })

  it('calcule la MOD et la PpO2', () => {
    expect(maxOperatingDepth(0.32)).toBe(33.7)
    expect(maxOperatingDepth(0.32, 1.6)).toBe(40)
    expect(maxOperatingDepth(0.21)).toBe(56.6)
    expect(ppo2At(0.32, 30)).toBe(1.28)
  })

  it('meilleur mélange et profondeur équivalente air', () => {
    expect(bestMix(30)).toBe(0.35)
    expect(bestMix(60)).toBe(0.21)
    expect(equivalentAirDepth(0.32, 30)).toBe(24.4)
  })

  it('contrôle une plongée', () => {
    expect(gasCheck({ max_depth_m: 30, technical: { gas_mix: 'Nitrox 32 %' } })?.level).toBe('ok')
    expect(gasCheck({ max_depth_m: 36, technical: { gas_mix: 'Nitrox 32 %' } })?.level).toBe('warn')
    expect(gasCheck({ max_depth_m: 42, technical: { gas_mix: 'Nitrox 32 %' } })?.level).toBe('danger')
    expect(gasCheck({ max_depth_m: 20, technical: { gas_mix: 'Air' } })?.isNitrox).toBe(false)
    expect(gasCheck({ max_depth_m: 20, technical: {} })).toBeNull()
  })
})
