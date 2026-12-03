/**
 * Clubs connus, avec leur logo. On peut toujours saisir un autre club librement :
 * le logo n'apparaît que pour un club de cette liste.
 * ➜ Pour ajouter un club : déposez son logo carré, idéalement sans fond (PNG/WebP transparent),
 *   dans src/assets/clubs/ et ajoutez une entrée.
 */
import jlCsbLogo from '@/assets/clubs/jl-csb.webp'

export type Club = {
  id: string
  /** Nom court (affiché en gros) */
  name: string
  /** Nom complet */
  fullName: string
  logo: string
  /** Autres écritures reconnues (insensibles à la casse, aux accents et à la ponctuation) */
  aliases: string[]
}

export const CLUBS: Club[] = [
  {
    id: 'jl-csb',
    name: 'JL CSB',
    fullName: 'Club Subaquatique Bressan',
    logo: jlCsbLogo,
    aliases: ['JL CSB', 'CSB Bressan', 'Club Subaquatique Bressan', 'C.S.B Bressan'],
  },
]

/** Valeur enregistrée pour un club connu : « JL CSB — Club Subaquatique Bressan » */
export function clubLabel(club: Club): string {
  return `${club.name} — ${club.fullName}`
}

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const INDEX = new Map<string, Club>()
for (const club of CLUBS) {
  for (const v of [club.name, club.fullName, clubLabel(club), ...club.aliases]) INDEX.set(normalize(v), club)
}

/** Retrouve un club connu à partir du texte saisi (profil, plongée…). */
export function findClub(value: string | null | undefined): Club | null {
  if (!value) return null
  return INDEX.get(normalize(value)) ?? null
}
