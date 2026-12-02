/**
 * Pays (codes ISO 3166-1 alpha-2) : noms en français via Intl, drapeaux emoji,
 * déduction depuis le texte « Lieu » et géocodage inverse (OpenStreetMap / Nominatim).
 */

// prettier-ignore
const CODES = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ')

let displayNames: Intl.DisplayNames | null = null
function names() {
  displayNames ??= new Intl.DisplayNames(['fr'], { type: 'region' })
  return displayNames
}

export function countryName(code: string | null | undefined): string {
  if (!code) return ''
  try {
    return names().of(code.toUpperCase()) ?? code
  } catch {
    return code
  }
}

/** « EG » → 🇪🇬 */
export function countryFlag(code: string | null | undefined): string {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return '🏳️'
  return String.fromCodePoint(...code.toUpperCase().split('').map((c) => 0x1f1a5 + c.charCodeAt(0)))
}

export type CountryOption = { code: string; name: string }

let sorted: CountryOption[] | null = null
/** Tous les pays, triés par nom français */
export function countryOptions(): CountryOption[] {
  sorted ??= CODES.map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  return sorted
}

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const ALIASES: Record<string, string> = {
  egypte: 'EG',
  'mer rouge': 'EG',
  usa: 'US',
  'etats unis': 'US',
  angleterre: 'GB',
  ecosse: 'GB',
  'royaume uni': 'GB',
  uk: 'GB',
  corse: 'FR',
  bretagne: 'FR',
  martinique: 'MQ',
  guadeloupe: 'GP',
  reunion: 'RE',
  'la reunion': 'RE',
  'polynesie': 'PF',
  'nouvelle caledonie': 'NC',
  baleares: 'ES',
  canaries: 'ES',
  sardaigne: 'IT',
  sicile: 'IT',
  crete: 'GR',
  bali: 'ID',
  zanzibar: 'TZ',
}

let byName: Map<string, string> | null = null

/** « Marseille, France » → « FR » ; « Hurghada (Égypte) » → « EG » */
export function guessCountryCode(location: string | null | undefined): string | null {
  if (!location) return null
  byName ??= new Map(countryOptions().map((c) => [normalize(c.name), c.code]))
  const segments = location
    .split(/[,;()/–—-]/)
    .map(normalize)
    .filter(Boolean)
    .reverse()
  for (const segment of segments) {
    const hit = byName.get(segment) ?? ALIASES[segment]
    if (hit) return hit
  }
  return null
}

export type ReverseGeocode = { countryCode: string | null; place: string | null }

/** Pays + localité depuis des coordonnées (nécessite le réseau, best effort). */
export async function reverseGeocode(lat: number, lon: number, signal?: AbortSignal): Promise<ReverseGeocode> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10&accept-language=fr`
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Géocodage indisponible (${res.status})`)
  const data = (await res.json()) as { address?: Record<string, string> }
  const a = data.address ?? {}
  const city = a.city || a.town || a.village || a.municipality || a.county || a.state || null
  const country = a.country || null
  return {
    countryCode: a.country_code ? a.country_code.toUpperCase() : null,
    place: [city, country].filter(Boolean).join(', ') || null,
  }
}
