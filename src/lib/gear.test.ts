import { describe, expect, it } from 'vitest'
import { addMonths, gearStatus, gearToIcs, maintenanceStatus, nextDue } from './gear'
import type { Gear } from './types'

describe('entretien du matériel', () => {
  it('ajoute des mois sans déborder', () => {
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28')
    expect(addMonths('2024-03-15', 12)).toBe('2025-03-15')
    expect(addMonths('2024-11-30', 3)).toBe('2025-02-28')
  })

  it('calcule l’échéance et l’état', () => {
    const item = { id: 'r', label: 'Révision', last_done: '2025-06-01', interval_months: 12 }
    expect(nextDue(item)).toBe('2026-06-01')
    expect(maintenanceStatus(item, new Date(2026, 4, 1)).kind).toBe('ok')
    expect(maintenanceStatus(item, new Date(2026, 4, 20)).kind).toBe('soon')
    expect(maintenanceStatus(item, new Date(2026, 5, 2))).toMatchObject({ kind: 'overdue', days: -1 })
    expect(maintenanceStatus({ ...item, last_done: null }).kind).toBe('unknown')
  })

  it('retient le pire état et exporte le calendrier', () => {
    const gear = {
      id: 'g',
      name: 'Bouteille 12 L',
      kind: 'tank',
      brand: null,
      model: null,
      serial_number: 'X1',
      maintenance: [
        { id: 'a', label: 'TIV', last_done: '2025-01-10', interval_months: 12 },
        { id: 'b', label: 'Requalification', last_done: '2024-01-10', interval_months: 60 },
      ],
    } as unknown as Gear
    expect(gearStatus(gear, new Date(2026, 0, 20)).kind).toBe('overdue')
    const ics = gearToIcs([gear], new Date(2026, 0, 1))
    expect(ics).toContain('DTSTART;VALUE=DATE:20260110')
    expect(ics).toContain('SUMMARY:Entretien : TIV (Bouteille 12 L)')
    expect(ics).toContain('DTSTART;VALUE=DATE:20290110')
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(4)
  })
})
