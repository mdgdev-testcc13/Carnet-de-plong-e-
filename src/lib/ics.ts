/**
 * Rappels d'expiration au format calendrier (.ics) : ouvert sur iPhone / Android / Outlook,
 * il ajoute l'échéance avec deux alarmes (30 jours et 7 jours avant). Aucun serveur requis.
 */
import { categoryMeta } from './documents'

type IcsDoc = { id: string; title: string; category: string; expires_on: string | null; issuer?: string | null; reference?: string | null }

function escape(text: string) {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Lignes de 75 octets max (RFC 5545) */
function fold(line: string) {
  const out: string[] = []
  let rest = line
  while (rest.length > 74) {
    out.push(rest.slice(0, 74))
    rest = ' ' + rest.slice(74)
  }
  out.push(rest)
  return out.join('\r\n')
}

const stamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

export function documentsToIcs(docs: IcsDoc[], now = new Date()): string {
  const events = docs
    .filter((d) => d.expires_on)
    .flatMap((d) => {
      const day = d.expires_on!.replace(/-/g, '')
      const next = new Date(`${d.expires_on}T00:00:00Z`)
      next.setUTCDate(next.getUTCDate() + 1)
      const end = next.toISOString().slice(0, 10).replace(/-/g, '')
      const label = categoryMeta(d.category).label
      const details = [label, d.issuer, d.reference && `N° ${d.reference}`].filter(Boolean).join(' · ')
      return [
        'BEGIN:VEVENT',
        `UID:${d.id}-${day}@carnet-de-plongee`,
        `DTSTAMP:${stamp(now)}`,
        `DTSTART;VALUE=DATE:${day}`,
        `DTEND;VALUE=DATE:${end}`,
        `SUMMARY:${escape(`Expiration : ${d.title}`)}`,
        `DESCRIPTION:${escape(`${details}\nPensez à le renouveler avant votre prochaine plongée.`)}`,
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escape(`${d.title} expire dans 30 jours`)}`,
        'TRIGGER:-P30D',
        'END:VALARM',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escape(`${d.title} expire dans 7 jours`)}`,
        'TRIGGER:-P7D',
        'END:VALARM',
        'END:VEVENT',
      ]
    })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Carnet de plongee//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...events, 'END:VCALENDAR']
    .map(fold)
    .join('\r\n')
}

export function downloadIcs(docs: IcsDoc[], fileName = 'rappels-documents-plongee.ics') {
  const blob = new Blob([documentsToIcs(docs)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
