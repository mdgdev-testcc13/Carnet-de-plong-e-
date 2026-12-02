/**
 * Catalogue d'espèces courantes en plongée (Méditerranée, Atlantique, mer Rouge / tropiques).
 * Il sert de suggestions : on peut toujours saisir une espèce libre.
 */

export type SpeciesGroup = 'fish' | 'shark' | 'cephalopod' | 'crustacean' | 'turtle' | 'mammal' | 'invertebrate'

export const SPECIES_GROUPS: { id: SpeciesGroup; label: string; emoji: string }[] = [
  { id: 'fish', label: 'Poissons', emoji: '🐟' },
  { id: 'shark', label: 'Requins & raies', emoji: '🦈' },
  { id: 'cephalopod', label: 'Céphalopodes', emoji: '🐙' },
  { id: 'crustacean', label: 'Crustacés', emoji: '🦞' },
  { id: 'turtle', label: 'Tortues', emoji: '🐢' },
  { id: 'mammal', label: 'Mammifères marins', emoji: '🐬' },
  { id: 'invertebrate', label: 'Invertébrés & coraux', emoji: '🪸' },
]

export type Species = { name: string; group: SpeciesGroup; zone: 'med' | 'trop' | 'all' }

const S = (group: SpeciesGroup, zone: Species['zone'], names: string[]): Species[] =>
  names.map((name) => ({ name, group, zone }))

export const SPECIES_CATALOG: Species[] = [
  ...S('fish', 'med', [
    'Mérou brun', 'Murène', 'Congre', 'Sar', 'Dorade royale', 'Denti', 'Barracuda', 'Liche',
    'Castagnole', 'Girelle', 'Girelle paon', 'Saupe', 'Rascasse', 'Chapon', 'Corb', 'Labre',
    'Serran écriture', 'Blennie', 'Poisson-lune', 'Hippocampe', 'Syngnathe', 'Baliste', 'Barbier',
    'Saint-Pierre', 'Rouget', 'Poisson-lézard', 'Anthias',
  ]),
  ...S('fish', 'trop', [
    'Poisson-clown', 'Poisson-perroquet', 'Poisson-papillon', 'Poisson-ange', 'Napoléon', 'Poisson-lion',
    'Poisson-pierre', 'Poisson-crocodile', 'Murène géante', 'Barracuda à queue jaune', 'Carangue',
    'Poisson-chirurgien', 'Baliste titan', 'Poisson-trompette', 'Poisson-coffre', 'Poisson-globe',
    'Mérou de mer Rouge', 'Rémora', 'Poisson-feuille', 'Hippocampe pygmée',
  ]),
  ...S('shark', 'med', ['Raie torpille', 'Pastenague', 'Roussette', 'Ange de mer', 'Requin-pèlerin']),
  ...S('shark', 'trop', [
    'Raie manta', 'Raie aigle', 'Raie pastenague à points bleus', 'Requin à pointes blanches',
    'Requin gris de récif', 'Requin océanique', 'Requin-marteau', 'Requin-baleine', 'Requin-renard',
  ]),
  ...S('cephalopod', 'all', ['Poulpe', 'Seiche', 'Calmar', 'Argonaute']),
  ...S('crustacean', 'all', [
    'Langouste', 'Homard', 'Cigale de mer', 'Galathée', 'Bernard-l’ermite', 'Crabe', 'Crevette nettoyeuse',
    'Squille (crevette-mante)',
  ]),
  ...S('turtle', 'all', ['Tortue verte', 'Tortue caouanne', 'Tortue imbriquée']),
  ...S('mammal', 'all', ['Dauphin', 'Phoque', 'Dugong', 'Baleine à bosse']),
  ...S('invertebrate', 'all', [
    'Nudibranche', 'Flabelline', 'Doris', 'Gorgone rouge', 'Corail rouge', 'Grande nacre', 'Étoile de mer',
    'Oursin', 'Anémone', 'Spirographe', 'Éponge', 'Méduse', 'Bénitier', 'Ver de feu', 'Holothurie',
  ]),
]

const BY_NAME = new Map(SPECIES_CATALOG.map((s) => [s.name.toLowerCase(), s]))

export function speciesInfo(name: string): Species | null {
  return BY_NAME.get(name.trim().toLowerCase()) ?? null
}

export function groupOf(name: string) {
  const info = speciesInfo(name)
  return SPECIES_GROUPS.find((g) => g.id === (info?.group ?? 'fish'))!
}

export function speciesEmoji(name: string): string {
  return speciesInfo(name) ? groupOf(name).emoji : '✨'
}

export type AquariumEntry = {
  name: string
  count: number
  firstSeen: string
  lastSeen: string
  lastSite: string
  diveIds: string[]
}

/** Agrège les observations de toutes les plongées (insensible à la casse). */
export function buildAquarium(dives: { id: string; started_at: string; site_name: string; species: string[] }[]): AquariumEntry[] {
  const map = new Map<string, AquariumEntry>()
  const chronological = [...dives].sort((a, b) => a.started_at.localeCompare(b.started_at))
  for (const dive of chronological) {
    for (const raw of dive.species ?? []) {
      const name = raw.trim()
      if (!name) continue
      const key = name.toLowerCase()
      const entry = map.get(key)
      if (entry) {
        entry.count++
        entry.lastSeen = dive.started_at
        entry.lastSite = dive.site_name
        entry.diveIds.push(dive.id)
      } else {
        map.set(key, {
          name: speciesInfo(name)?.name ?? name,
          count: 1,
          firstSeen: dive.started_at,
          lastSeen: dive.started_at,
          lastSite: dive.site_name,
          diveIds: [dive.id],
        })
      }
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'))
}
