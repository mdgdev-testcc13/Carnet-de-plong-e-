/**
 * Import d'un carnet existant depuis un tableur (CSV Excel / Numbers / Google Sheets / autre application).
 *
 * - Séparateur « ; » ou « , » (ou tabulation) détecté automatiquement, guillemets gérés.
 * - Colonnes reconnues par leur titre (français ou anglais), dans n'importe quel ordre,
 *   y compris celles de l'export CSV de cette application (aller-retour possible).
 * - Les lignes invalides sont signalées et ignorées, les autres importées.
 */
import { guessCountryCode } from './countries'
import { parseDecimal } from './format'
import { TECHNICAL_FIELDS, parseTechnicalDraft, type TechnicalDraft } from './technical-fields'
import type { DiveInput } from './types'

// -----------------------------------------------------------------------------
// Lecture CSV
// -----------------------------------------------------------------------------

export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const count = (c: string) => firstLine.split(c).length - 1
  const candidates = [';', ',', '\t'].map((c) => [c, count(c)] as const).sort((a, b) => b[1] - a[1])
  return candidates[0]![1] > 0 ? candidates[0]![0] : ';'
}

/** Analyse CSV (RFC 4180 tolérant) */
export function parseCsv(input: string, delimiter = detectDelimiter(input)): string[][] {
  const text = input.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += c
      continue
    }
    if (c === '"' && cell === '') quoted = true
    else if (c === delimiter) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

// -----------------------------------------------------------------------------
// Reconnaissance des colonnes
// -----------------------------------------------------------------------------

export type CoreColumn =
  | 'number'
  | 'datetime'
  | 'date'
  | 'time'
  | 'duration'
  | 'depth'
  | 'site'
  | 'location'
  | 'country'
  | 'latitude'
  | 'longitude'
  | 'buddy'
  | 'center'
  | 'notes'
  | 'rating'
  | 'species'

export type ColumnTarget = { kind: 'core'; key: CoreColumn } | { kind: 'tech'; key: string }

export const normalizeHeader = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const CORE_ALIASES: Record<CoreColumn, string[]> = {
  number: ['n', 'no', 'num', 'numero', 'dive', 'dive number', 'dive no', 'n plongee', 'numero de plongee', '#'],
  datetime: ['date et heure', 'date heure', 'datetime', 'date time', 'debut', 'start'],
  date: ['date', 'jour', 'date de plongee', 'dive date'],
  time: ['heure', 'time', 'heure de debut', 'start time', 'heure d immersion', 'immersion'],
  duration: ['duree', 'duree totale', 'duration', 'temps', 'temps de plongee', 'dive time', 'bottom time', 'runtime', 'min'],
  depth: ['profondeur', 'profondeur max', 'prof max', 'prof', 'max depth', 'depth', 'maximum depth', 'profondeur maximale'],
  site: ['site', 'nom du site', 'dive site', 'spot', 'site de plongee', 'site name'],
  location: ['lieu', 'location', 'ville', 'region', 'localisation', 'place'],
  country: ['pays', 'country'],
  latitude: ['latitude', 'lat', 'gps latitude'],
  longitude: ['longitude', 'lon', 'lng', 'long', 'gps longitude'],
  buddy: ['binome', 'buddy', 'palanquee', 'equipier', 'binomes', 'buddies'],
  center: ['structure', 'club', 'centre', 'dive center', 'dive centre', 'centre de plongee', 'operator'],
  notes: ['notes', 'commentaire', 'commentaires', 'remarques', 'observations', 'comments', 'description'],
  rating: ['note', 'note 5', 'etoiles', 'rating', 'stars', 'appreciation'],
  species: ['especes', 'especes observees', 'faune', 'species', 'animaux'],
}

const ALIAS_INDEX = new Map<string, ColumnTarget>()
for (const [key, aliases] of Object.entries(CORE_ALIASES) as [CoreColumn, string[]][]) {
  for (const a of aliases) ALIAS_INDEX.set(a, { kind: 'core', key })
}
const EXTRA_TECH: Record<string, string> = {
  bouteille: 'tank_type',
  tank: 'tank_type',
  'tank size': 'tank_type',
  gaz: 'gas_mix',
  gas: 'gas_mix',
  melange: 'gas_mix',
  mix: 'gas_mix',
  lest: 'weight_kg',
  lestage: 'weight_kg',
  weight: 'weight_kg',
  'temperature eau': 'water_temp_c',
  temperature: 'water_temp_c',
  'water temp': 'water_temp_c',
  'water temperature': 'water_temp_c',
  temp: 'water_temp_c',
  visibilite: 'visibility_m',
  visibility: 'visibility_m',
  'pression debut': 'pressure_start_bar',
  'start pressure': 'pressure_start_bar',
  'pression fin': 'pressure_end_bar',
  'end pressure': 'pressure_end_bar',
  type: 'dive_type',
  'type de plongee': 'dive_type',
  'profondeur moyenne': 'avg_depth_m',
  'avg depth': 'avg_depth_m',
  'average depth': 'avg_depth_m',
  combinaison: 'suit_type',
  suit: 'suit_type',
  ordinateur: 'computer',
  computer: 'computer',
}
for (const f of TECHNICAL_FIELDS) ALIAS_INDEX.set(normalizeHeader(f.label), { kind: 'tech', key: f.key })
for (const [alias, key] of Object.entries(EXTRA_TECH)) if (!ALIAS_INDEX.has(alias)) ALIAS_INDEX.set(alias, { kind: 'tech', key })

export function columnFor(header: string): ColumnTarget | null {
  const h = normalizeHeader(header)
  if (!h) return null
  return ALIAS_INDEX.get(h) ?? ALIAS_INDEX.get(h.replace(/ (m|min|kg|bar|c)$/, '')) ?? null
}

// -----------------------------------------------------------------------------
// Conversion des valeurs
// -----------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, '0')

/** « 2024-07-14 », « 14/07/2024 », « 14.07.24 », « 2024-07-14T09:30 » → { date, time? } */
export function parseDateCell(raw: string): { date: string; time: string | null } | null {
  const text = raw.trim()
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ]+(\d{1,2})[:h](\d{2}))?/.exec(text)
  let y: number, mo: number, d: number
  let time: string | null = null
  if (m) {
    ;[y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
    if (m[4]) time = `${pad(Number(m[4]))}:${m[5]}`
  } else {
    m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:[T ]+(\d{1,2})[:h](\d{2}))?/.exec(text)
    if (!m) return null
    ;[d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
    if (y < 100) y += y > 50 ? 1900 : 2000
    if (m[4]) time = `${pad(Number(m[4]))}:${m[5]}`
  }
  const date = new Date(Date.UTC(y, mo - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null
  if (y < 1940) return null
  return { date: `${y}-${pad(mo)}-${pad(d)}`, time }
}

/** « 9:30 », « 9h30 », « 09:30:00 », « 9 h » → « 09:30 » */
export function parseTimeCell(raw: string): string | null {
  const m = /^(\d{1,2})\s*[:h]\s*(\d{2})?/i.exec(raw.trim())
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2] ?? 0)
  if (h > 23 || mi > 59) return null
  return `${pad(h)}:${pad(mi)}`
}

/** « 45 », « 45 min », « 1h05 », « 0:45 », « 52:30 » (mm:ss), « 1:05:00 » → minutes */
export function parseDurationCell(raw: string): number | null {
  const text = raw.trim().toLowerCase()
  if (!text) return null
  let m = /^(\d{1,2})\s*h\s*(\d{1,2})?\s*(?:min)?$/.exec(text)
  if (m) return Number(m[1]) * 60 + Number(m[2] ?? 0)
  m = /^(\d{1,2}):(\d{2}):(\d{2})$/.exec(text)
  if (m) return Number(m[1]) * 60 + Number(m[2]) + Math.round(Number(m[3]) / 60)
  m = /^(\d{1,3}):(\d{2})$/.exec(text)
  if (m) {
    const a = Number(m[1])
    const b = Number(m[2])
    // « 0:45 » / « 1:05 » → h:mm ; « 52:30 » → mm:ss
    return a < 10 ? a * 60 + b : a + Math.round(b / 60)
  }
  const n = parseDecimal(text.replace(/\s*(min|mn|minutes?|')\s*$/, ''))
  return n === null ? null : Math.round(n)
}

/** « 18,5 », « 18.5 m », « 60ft » → mètres */
export function parseDepthCell(raw: string): number | null {
  const text = raw.trim().toLowerCase()
  const feet = /(ft|feet|pieds?)$/.test(text)
  const n = parseDecimal(text.replace(/\s*(m|ft|feet|pieds?|metres?|mètres?)$/, ''))
  if (n === null) return null
  return Math.round((feet ? n * 0.3048 : n) * 10) / 10
}

// -----------------------------------------------------------------------------
// Import
// -----------------------------------------------------------------------------

export type CsvRowError = { line: number; message: string }

export type CsvImportResult = {
  dives: (DiveInput & { line: number })[]
  errors: CsvRowError[]
  /** Colonnes reconnues (titre d'origine → libellé) */
  recognized: { header: string; target: ColumnTarget }[]
  ignored: string[]
}

const clip = (s: string | undefined, max: number) => {
  const v = (s ?? '').trim()
  return v ? v.slice(0, max) : null
}

export function importDivesCsv(text: string): CsvImportResult {
  const rows = parseCsv(text)
  const result: CsvImportResult = { dives: [], errors: [], recognized: [], ignored: [] }
  if (rows.length < 2) {
    result.errors.push({ line: 1, message: 'Fichier vide ou sans ligne de plongée.' })
    return result
  }

  const headers = rows[0]!
  const targets = headers.map((h) => {
    const t = columnFor(h)
    if (t) result.recognized.push({ header: h.trim(), target: t })
    else if (h.trim()) result.ignored.push(h.trim())
    return t
  })
  const has = (key: CoreColumn) => targets.some((t) => t?.kind === 'core' && t.key === key)
  if (!has('date') && !has('datetime')) {
    result.errors.push({ line: 1, message: 'Colonne « Date » introuvable dans la première ligne.' })
    return result
  }

  rows.slice(1).forEach((cells, index) => {
    const line = index + 2
    const core: Partial<Record<CoreColumn, string>> = {}
    const draft: TechnicalDraft = {}
    targets.forEach((t, i) => {
      const v = (cells[i] ?? '').trim()
      if (!t || !v) return
      if (t.kind === 'core') core[t.key] ??= v
      else draft[t.key] = t.key === 'dive_type' ? v.split(/[,|]/).map((s) => s.trim()) : v
    })

    const when = parseDateCell(core.datetime ?? core.date ?? '')
    if (!when) return result.errors.push({ line, message: `Date illisible : « ${core.datetime ?? core.date ?? ''} »` })
    const time = (core.time && parseTimeCell(core.time)) || when.time || '10:00'

    const duration = parseDurationCell(core.duration ?? '')
    if (duration === null || duration < 1 || duration > 1440) return result.errors.push({ line, message: 'Durée manquante ou invalide (1 à 1440 min).' })

    const depth = parseDepthCell(core.depth ?? '')
    if (depth === null || depth < 0 || depth > 350) return result.errors.push({ line, message: 'Profondeur manquante ou invalide (0 à 350 m).' })

    const site = clip(core.site, 120) ?? clip(core.location, 120)
    if (!site) return result.errors.push({ line, message: 'Nom du site manquant.' })

    const lat = parseDecimal(core.latitude ?? '')
    const lon = parseDecimal(core.longitude ?? '')
    const gps = lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    const location = clip(core.location, 160)
    const rawRating = parseDecimal((core.rating ?? '').replace(/[★*]/g, '').trim()) ?? ((core.rating ?? '').match(/★/g)?.length || null)
    const rating = rawRating !== null && rawRating >= 1 && rawRating <= 5 ? Math.round(rawRating) : null
    const { params } = parseTechnicalDraft(draft)

    result.dives.push({
      line,
      started_at: `${when.date}T${time}:00`,
      duration_min: duration,
      max_depth_m: depth,
      site_name: site,
      location: location === site ? null : location,
      latitude: gps ? lat : null,
      longitude: gps ? lon : null,
      map_url: null,
      buddy: clip(core.buddy, 120),
      dive_center: clip(core.center, 120),
      notes: clip(core.notes, 5000),
      technical: params,
      country_code: guessCountryCode(core.country ?? '') ?? (core.country && /^[a-z]{2}$/i.test(core.country) ? core.country.toUpperCase() : null) ?? guessCountryCode(location),
      species: (core.species ?? '')
        .split(/[,;|]/)
        .map((s) => s.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 80),
      rating,
    })
  })
  return result
}

/** Plongées déjà présentes (même date, même heure, même site) : évite les doublons d'import. */
export function isDuplicate(d: Pick<DiveInput, 'started_at' | 'site_name'>, existing: Pick<DiveInput, 'started_at' | 'site_name'>[]): boolean {
  const key = (x: Pick<DiveInput, 'started_at' | 'site_name'>) => `${x.started_at.slice(0, 16)}|${x.site_name.trim().toLowerCase()}`
  const k = key(d)
  return existing.some((e) => key(e) === k)
}

/** Modèle à télécharger pour remplir son ancien carnet */
export function csvTemplate(): string {
  return '\uFEFF' + ['Date;Heure;Durée (min);Profondeur max (m);Site;Lieu;Binôme;Structure;Mélange;Notes', '14/07/2024;09:30;45;18,5;Les Impériaux;Marseille, France;Léa;Club;Air;Mérous'].join('\r\n')
}
