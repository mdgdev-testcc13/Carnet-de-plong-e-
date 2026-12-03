import { describe, expect, it } from 'vitest'
import { csvTemplate, detectDelimiter, importDivesCsv, isDuplicate, parseCsv, parseDateCell, parseDepthCell, parseDurationCell } from './csvImport'
import { divesToCsv } from './export'
import type { DiveEntry } from './types'

describe('lecture CSV', () => {
  it('détecte le séparateur et gère les guillemets', () => {
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';')
    expect(detectDelimiter('a,b,c')).toBe(',')
    expect(parseCsv('a;b\r\n"x;y";"il dit ""bonjour""\nsur 2 lignes"\n\n')).toEqual([
      ['a', 'b'],
      ['x;y', 'il dit "bonjour"\nsur 2 lignes'],
    ])
  })

  it('lit dates, durées et profondeurs', () => {
    expect(parseDateCell('14/07/2024')).toEqual({ date: '2024-07-14', time: null })
    expect(parseDateCell('2024-07-14 09:30')).toEqual({ date: '2024-07-14', time: '09:30' })
    expect(parseDateCell('14.07.24')).toEqual({ date: '2024-07-14', time: null })
    expect(parseDateCell('31/02/2024')).toBeNull()
    expect(parseDurationCell('45')).toBe(45)
    expect(parseDurationCell('45 min')).toBe(45)
    expect(parseDurationCell('1h05')).toBe(65)
    expect(parseDurationCell('0:45')).toBe(45)
    expect(parseDurationCell('52:30')).toBe(53)
    expect(parseDepthCell('18,5 m')).toBe(18.5)
    expect(parseDepthCell('60 ft')).toBe(18.3)
  })
})

describe('import du carnet', () => {
  it('importe un tableur maison et signale les lignes invalides', () => {
    const csv = [
      'Date;Heure;Durée;Prof max;Site;Lieu;Binôme;Mélange;Lestage (kg);Note;Pays',
      '14/07/2024;9h30;45;18,5;Les Impériaux;Marseille;Léa;Nitrox 32 %;4,5;4;France',
      '15/07/2024;;50;;Planier;;;;;;',
      '16/07/2024;10:00;40;12;;;;;;;',
    ].join('\n')
    const r = importDivesCsv(csv)
    expect(r.dives).toHaveLength(1)
    const d = r.dives[0]!
    expect(d.started_at).toBe('2024-07-14T09:30:00')
    expect(d.max_depth_m).toBe(18.5)
    expect(d.technical).toEqual({ gas_mix: 'Nitrox 32 %', weight_kg: 4.5 })
    expect(d.rating).toBe(4)
    expect(d.country_code).toBe('FR')
    expect(r.errors.map((e) => e.line)).toEqual([3, 4])
  })

  it('importe le modèle fourni', () => {
    const r = importDivesCsv(csvTemplate())
    expect(r.errors).toEqual([])
    expect(r.dives[0]?.site_name).toBe('Les Impériaux')
  })

  it('relit son propre export CSV (aller-retour)', () => {
    const entry = {
      id: 'x',
      dive_number: 1,
      started_at: '2025-05-01T08:15:00',
      duration_min: 52,
      max_depth_m: 24.5,
      site_name: 'Planier',
      location: 'Marseille',
      latitude: 43.2,
      longitude: 5.23,
      buddy: 'Léa; Max',
      dive_center: 'Club',
      notes: 'Mérou\nmagnifique',
      technical: { dive_type: ['Bateau', 'Épave'], gas_mix: 'Air', weight_kg: 5 },
      country_code: 'FR',
      species: ['Mérou brun', 'Murène'],
      rating: 5,
    } as unknown as DiveEntry
    const r = importDivesCsv(divesToCsv([entry]))
    expect(r.errors).toEqual([])
    expect(r.ignored).toEqual([])
    const d = r.dives[0]!
    expect(d).toMatchObject({
      started_at: '2025-05-01T08:15:00',
      duration_min: 52,
      max_depth_m: 24.5,
      site_name: 'Planier',
      buddy: 'Léa; Max',
      notes: 'Mérou\nmagnifique',
      country_code: 'FR',
      species: ['Mérou brun', 'Murène'],
      rating: 5,
      latitude: 43.2,
    })
    expect(d.technical).toEqual({ dive_type: ['Bateau', 'Épave'], gas_mix: 'Air', weight_kg: 5 })
  })

  it('refuse un fichier sans date', () => {
    expect(importDivesCsv('Site;Durée\nA;40').errors[0]?.message).toMatch(/Date/)
  })

  it('détecte les doublons', () => {
    expect(isDuplicate({ started_at: '2024-07-14T09:30:00', site_name: 'Planier' }, [{ started_at: '2024-07-14T09:30', site_name: ' planier ' }])).toBe(true)
  })
})
