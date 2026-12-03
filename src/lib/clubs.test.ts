import { describe, expect, it } from 'vitest'
import { CLUBS, clubLabel, findClub } from './clubs'

describe('clubs', () => {
  it('reconnaît le JL CSB sous ses différentes écritures', () => {
    const csb = CLUBS[0]!
    expect(findClub(clubLabel(csb))?.id).toBe('jl-csb')
    expect(findClub('jl csb')?.id).toBe('jl-csb')
    expect(findClub('Club subaquatique bressan')?.id).toBe('jl-csb')
    expect(findClub('C.S.B Bressan')?.id).toBe('jl-csb')
  })
  it('ne confond pas avec un autre club', () => {
    expect(findClub('CSB')).toBeNull() // ambigu : plusieurs clubs portent ce sigle
    expect(findClub('Club Subaquatique de Bordeaux')).toBeNull()
    expect(findClub('')).toBeNull()
  })
})
