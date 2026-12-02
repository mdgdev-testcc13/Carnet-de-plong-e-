import { describe, expect, it } from 'vitest'
import {
  formatDepth,
  formatDuration,
  formatHoursDecimal,
  formatRelativeDays,
  initials,
  parseDecimal,
  parseLocalDateTime,
  splitLocalTimestamp,
  toLocalTimestamp,
} from './format'

// Intl insère des espaces insécables : on les normalise pour comparer.
const norm = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ')

describe('formatDuration', () => {
  it('affiche les minutes seules sous une heure', () => {
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(0)).toBe('0 min')
    expect(formatDuration(null)).toBe('0 min')
  })
  it('affiche heures et minutes', () => {
    expect(formatDuration(1470)).toBe('24h 30min')
    expect(formatDuration(65)).toBe('1h 05min')
    expect(formatDuration(120)).toBe('2h')
  })
  it('gère les grands totaux', () => {
    expect(norm(formatDuration(60 * 1250 + 7))).toBe('1 250h 07min')
  })
})

describe('formatHoursDecimal / formatDepth', () => {
  it('convertit en heures décimales', () => {
    expect(formatHoursDecimal(1470)).toBe('24,5 h')
  })
  it('formate les profondeurs', () => {
    expect(formatDepth(18.5)).toBe('18,5 m')
    expect(formatDepth(32)).toBe('32 m')
    expect(formatDepth(null)).toBe('—')
  })
})

describe('parseDecimal', () => {
  it('accepte la virgule et le point', () => {
    expect(parseDecimal('2,5')).toBe(2.5)
    expect(parseDecimal('2.5')).toBe(2.5)
    expect(parseDecimal(' 4 ')).toBe(4)
  })
  it('rejette les saisies invalides', () => {
    expect(parseDecimal('')).toBeNull()
    expect(parseDecimal('abc')).toBeNull()
    expect(parseDecimal('2,5kg')).toBeNull()
    expect(parseDecimal('-')).toBeNull()
  })
})

describe('dates murales', () => {
  it('fait l’aller-retour formulaire ⇄ SQL sans décalage de fuseau', () => {
    const sql = toLocalTimestamp('2026-06-10', '09:30')
    expect(sql).toBe('2026-06-10T09:30:00')
    expect(splitLocalTimestamp(sql)).toEqual({ date: '2026-06-10', time: '09:30' })
    expect(splitLocalTimestamp('2026-06-10 09:30:00')).toEqual({ date: '2026-06-10', time: '09:30' })
  })
  it('interprète les timestamps comme heure locale', () => {
    const d = parseLocalDateTime('2026-01-02T03:04:05')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 0, 2, 3, 4])
  })
  it('exprime une date relative', () => {
    const now = new Date(2026, 5, 15, 12)
    expect(formatRelativeDays('2026-06-15T08:00:00', now)).toBe("aujourd'hui")
    expect(formatRelativeDays('2026-06-14T08:00:00', now)).toBe('hier')
    expect(formatRelativeDays('2026-06-10T08:00:00', now)).toBe('il y a 5 jours')
  })
})

describe('initials', () => {
  it('extrait les initiales', () => {
    expect(initials('Alice Dupont')).toBe('AD')
    expect(initials('  marin ')).toBe('M')
    expect(initials('', 'X')).toBe('X')
  })
})
