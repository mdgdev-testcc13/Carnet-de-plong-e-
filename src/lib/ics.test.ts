import { describe, expect, it } from 'vitest'
import { documentsToIcs } from './ics'

describe('rappels calendrier (.ics)', () => {
  it('crée un événement par document avec deux alarmes', () => {
    const ics = documentsToIcs(
      [
        { id: 'a', title: 'Certificat médical', category: 'medical', expires_on: '2027-03-10', issuer: 'Dr Martin' },
        { id: 'b', title: 'Brevet N2', category: 'certification', expires_on: null },
      ],
      new Date('2026-12-02T10:00:00Z'),
    )
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(ics).toContain('DTSTART;VALUE=DATE:20270310')
    expect(ics).toContain('DTEND;VALUE=DATE:20270311')
    expect(ics).toContain('TRIGGER:-P30D')
    expect(ics).toContain('TRIGGER:-P7D')
    expect(ics).toContain('SUMMARY:Expiration : Certificat médical')
    expect(ics).toContain('Certificat médical · Dr Martin')
    expect(ics.split('\r\n').every((l) => l.length <= 75)).toBe(true)
  })

  it('échappe les caractères spéciaux', () => {
    const ics = documentsToIcs([{ id: 'c', title: 'Assurance; option, plus', category: 'insurance', expires_on: '2027-01-05' }])
    expect(ics).toContain('SUMMARY:Expiration : Assurance\\; option\\, plus')
  })
})
