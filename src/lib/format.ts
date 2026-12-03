/**
 * Formatage FR des durées, profondeurs et dates.
 * Les dates de plongée sont des « timestamp sans fuseau » (heure locale du site) :
 * on les manipule comme des heures murales, sans conversion de fuseau.
 */

const LOCALE = 'fr-FR'

const decimal1 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 })
const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

/** 1470 → « 24h 30min » ; 45 → « 45 min » ; 120 → « 2h » ; 0 → « 0 min » */
export function formatDuration(totalMinutes: number | null | undefined): string {
  const minutes = Math.max(0, Math.round(totalMinutes ?? 0))
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${integer.format(h)}h` : `${integer.format(h)}h ${String(m).padStart(2, '0')}min`
}

/** Découpe une durée en heures / minutes pour un affichage typographique. */
export function splitDuration(totalMinutes: number | null | undefined): { hours: number; minutes: number } {
  const minutes = Math.max(0, Math.round(totalMinutes ?? 0))
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 }
}

/** 1470 → « 24,5 h » */
export function formatHoursDecimal(totalMinutes: number | null | undefined): string {
  return `${decimal1.format((totalMinutes ?? 0) / 60)} h`
}

/** 18.5 → « 18,5 m » ; 32 → « 32 m » */
export function formatDepth(depth: number | null | undefined): string {
  if (depth === null || depth === undefined || Number.isNaN(depth)) return '—'
  return `${decimal1.format(depth)} m`
}

export function formatNumber(value: number, maxFractionDigits = 1): string {
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: maxFractionDigits }).format(value)
}

/** Accepte « 2,5 » comme « 2.5 ». Renvoie null si vide ou invalide. */
export function parseDecimal(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  const cleaned = raw.trim().replace(/\s/g, '').replace(',', '.')
  if (cleaned === '' || !/^-?\d*(\.\d*)?$/.test(cleaned) || cleaned === '-' || cleaned === '.') return null
  const value = Number(cleaned)
  return Number.isFinite(value) ? value : null
}

// -----------------------------------------------------------------------------
// Dates « murales » (sans fuseau)
// -----------------------------------------------------------------------------

/** « 2026-06-10T09:30:00 » ou « 2026-06-10 09:30 » → Date locale équivalente. */
export function parseLocalDateTime(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(value)
  if (!match) return new Date(value)
  const [, y, mo, d, h = '0', mi = '0', s = '0'] = match
  return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s))
}

/** Date + heure du formulaire → valeur SQL « YYYY-MM-DDTHH:mm:00 ». */
export function toLocalTimestamp(date: string, time: string): string {
  return `${date}T${(time || '00:00').slice(0, 5)}:00`
}

/** Valeur SQL → { date: 'YYYY-MM-DD', time: 'HH:mm' } pour les champs du formulaire. */
export function splitLocalTimestamp(value: string): { date: string; time: string } {
  const d = parseLocalDateTime(value)
  return { date: toDateInput(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }
}

export function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

const longDate = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const mediumDate = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' })
const monthYear = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' })
const time = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' })

/** « mercredi 10 juin 2026 » */
export function formatLongDate(value: string): string {
  return longDate.format(parseLocalDateTime(value))
}

/** « 10 juin 2026 » */
export function formatDate(value: string): string {
  return mediumDate.format(parseLocalDateTime(value))
}

/** « 10 juin » */
export function formatShortDate(value: string): string {
  return shortDate.format(parseLocalDateTime(value))
}

/** « juin 2026 » */
export function formatMonthYear(value: string): string {
  return monthYear.format(parseLocalDateTime(value))
}

/** « 09:30 » */
export function formatTime(value: string): string {
  return time.format(parseLocalDateTime(value))
}

/** Date d'un instant UTC (timestamptz), ex. created_at → « 10 juin 2026 » */
export function formatInstant(value: string): string {
  return mediumDate.format(new Date(value))
}

/** « 10 JUIN 2026 » pour les tampons */
export function formatStampDate(value: string): string {
  return mediumDate.format(parseLocalDateTime(value)).replace('.', '').toUpperCase()
}

/** « aujourd'hui », « hier », « il y a 5 jours », « il y a 3 mois »… */
export function formatRelativeDays(value: string, now = new Date()): string {
  const date = parseLocalDateTime(value)
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOf(now) - startOf(date)) / 86_400_000)
  if (days === 0) return "aujourd'hui"
  if (days === 1) return 'hier'
  if (days === -1) return 'demain'
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' })
  if (Math.abs(days) < 30) return rtf.format(-days, 'day')
  if (Math.abs(days) < 365) return rtf.format(-Math.round(days / 30), 'month')
  return rtf.format(-Math.round(days / 365), 'year')
}

/** Taille de fichier lisible : 1536 → « 1,5 Ko » */
export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes) return ''
  const units = ['o', 'Ko', 'Mo', 'Go']
  let value = bytes
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return `${decimal1.format(value)} ${units[i]}`
}

/** « 007 » */
export function padNumber(n: number, width = 3): string {
  return String(n).padStart(width, '0')
}

/** Initiales pour l'avatar : « Alice Dupont » → « AD » */
export function initials(name: string | null | undefined, fallback = '?'): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return fallback
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

/** « 1 plongée », « 3 plongées » : accord simple du français. */
export function plural(n: number, one: string, many: string = one + 's'): string {
  return `${n} ${Math.abs(n) >= 2 ? many : one}`
}
