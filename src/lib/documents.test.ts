import { describe, expect, it } from 'vitest'
import { categoryMeta, expiryLabel, expiryStatus } from './documents'

describe('expiration des documents', () => {
  const now = new Date(2026, 11, 2, 15)

  it('détecte les documents expirés, bientôt expirés et valides', () => {
    expect(expiryStatus('2026-11-30', now)).toEqual({ kind: 'expired', days: 2 })
    expect(expiryStatus('2026-12-02', now)).toEqual({ kind: 'soon', days: 0 })
    expect(expiryStatus('2026-12-20', now)).toEqual({ kind: 'soon', days: 18 })
    expect(expiryStatus('2027-06-01', now).kind).toBe('valid')
    expect(expiryStatus(null, now)).toEqual({ kind: 'none' })
  })

  it('produit des libellés lisibles', () => {
    expect(expiryLabel({ kind: 'soon', days: 12 })).toBe('Expire dans 12 j')
    expect(expiryLabel({ kind: 'expired', days: 3 })).toBe('Expiré depuis 3 j')
  })

  it('retombe sur « Autre » pour une catégorie inconnue', () => {
    expect(categoryMeta('inconnue').value).toBe('other')
    expect(categoryMeta('medical').label).toBe('Certificat médical')
  })
})
