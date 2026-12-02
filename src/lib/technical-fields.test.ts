import { describe, expect, it } from 'vitest'
import { formatTechnicalValue, parseTechnicalDraft, technicalToDraft } from './technical-fields'

describe('paramètres techniques', () => {
  it('convertit le lestage décimal avec virgule', () => {
    const { params, errors } = parseTechnicalDraft({ weight_kg: '2,5', tank_type: 'Acier 12 L', suit_type: ' ' })
    expect(errors).toEqual({})
    expect(params).toEqual({ weight_kg: 2.5, tank_type: 'Acier 12 L' })
  })

  it('signale les valeurs hors limites ou invalides', () => {
    const { errors } = parseTechnicalDraft({ weight_kg: '55', water_temp_c: 'chaud' })
    expect(errors.weight_kg).toMatch(/Entre 0 et 40/)
    expect(errors.water_temp_c).toBe('Nombre invalide')
  })

  it('conserve les clés inconnues du registre', () => {
    const { params } = parseTechnicalDraft({ weight_kg: '4' }, { computer: 'Suunto D5', weight_kg: 6 })
    expect(params).toEqual({ computer: 'Suunto D5', weight_kg: 4 })
  })

  it('fait l’aller-retour vers le formulaire', () => {
    expect(technicalToDraft({ weight_kg: 2.5, gas_mix: 'Air' })).toEqual({ weight_kg: '2,5', gas_mix: 'Air' })
    expect(formatTechnicalValue('weight_kg', 2.5)).toBe('2,5 kg')
    expect(formatTechnicalValue('tank_type', 'Acier 15 L')).toBe('Acier 15 L')
  })
})
