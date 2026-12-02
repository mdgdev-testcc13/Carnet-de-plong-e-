import { describe, expect, it } from 'vitest'
import { countryFlag, countryName, countryOptions, guessCountryCode } from './countries'

describe('pays', () => {
  it('donne le nom français et le drapeau', () => {
    expect(countryName('EG')).toBe('Égypte')
    expect(countryName('FR')).toBe('France')
    expect(countryFlag('FR')).toBe('🇫🇷')
  })

  it('déduit le pays depuis le texte du lieu', () => {
    expect(guessCountryCode('Marseille, France')).toBe('FR')
    expect(guessCountryCode('Sharm el-Sheikh, Égypte')).toBe('EG')
    expect(guessCountryCode('Hurghada (Mer Rouge)')).toBe('EG')
    expect(guessCountryCode('Porquerolles')).toBeNull()
    expect(guessCountryCode('Ajaccio, Corse')).toBe('FR')
  })

  it('liste les pays triés en français', () => {
    const list = countryOptions()
    expect(list.length).toBeGreaterThan(240)
    expect(list[0]!.name.localeCompare(list[1]!.name, 'fr')).toBeLessThanOrEqual(0)
  })
})
