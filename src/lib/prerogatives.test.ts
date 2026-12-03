import { describe, expect, it } from 'vitest'
import { depthWarning, nextTrainingLevel, prerogativeFor } from './prerogatives'

describe('prérogatives', () => {
  it('reconnaît les niveaux saisis librement', () => {
    expect(prerogativeFor('Niveau 1')?.guided).toBe(20)
    expect(prerogativeFor('N2')?.autonomous).toBe(20)
    expect(prerogativeFor('Niveau 2 (PE40)')?.guided).toBe(40)
    expect(prerogativeFor('niveau 3')?.id).toBe('n3')
    expect(prerogativeFor('Guide de palanquée')?.id).toBe('n4')
    expect(prerogativeFor('MF1')?.id).toBe('moniteur')
    expect(prerogativeFor('Advanced OW')?.guided).toBe(30)
    expect(prerogativeFor('Open Water')?.guided).toBe(18)
    expect(prerogativeFor('Rescue')?.id).toBe('rescue')
    expect(prerogativeFor('CMAS 2 étoiles')?.id).toBe('cmas2')
    expect(prerogativeFor('PA20')?.autonomous).toBe(20)
    expect(prerogativeFor('Plongeur du dimanche')).toBeNull()
    expect(prerogativeFor(null)).toBeNull()
  })

  it('alerte au-delà de la profondeur autorisée', () => {
    const n1 = prerogativeFor('Niveau 1')
    expect(depthWarning(n1, { max_depth_m: 25, technical: {} })).toMatch(/20 m/)
    expect(depthWarning(n1, { max_depth_m: 18, technical: {} })).toBeNull()
    // En formation : pas d'alerte
    expect(depthWarning(n1, { max_depth_m: 30, technical: { role: 'Élève (en formation)' } })).toBeNull()
    const n2 = prerogativeFor('Niveau 2')
    expect(depthWarning(n2, { max_depth_m: 30, technical: { role: 'Autonome' } })).toMatch(/autonomie/)
    expect(depthWarning(n2, { max_depth_m: 30, technical: { role: 'Encadré' } })).toBeNull()
    expect(depthWarning(n1, { max_depth_m: 10, technical: { role: 'Autonome' } })).toMatch(/ne permet pas/)
  })

  it('propose le niveau suivant', () => {
    expect(nextTrainingLevel(null)).toBe('Niveau 1')
    expect(nextTrainingLevel('Niveau 1')).toBe('Niveau 2')
    expect(nextTrainingLevel('Open Water')).toBe('Advanced OW')
  })
})
