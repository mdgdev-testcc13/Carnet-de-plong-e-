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

export type IcsEvent = {
  uid: string
  /** Jour de l'événement (AAAA-MM-JJ, journée entière) */
  date: string
  title: string
  description: string
  /** Alarmes : nombre de jours avant l'échéance, avec leur texte */
  alarms: { days: number; text: string }[]
}

export function eventsToIcs(events: IcsEvent[], now = new Date()): string {
  const lines = events.flatMap((e) => {
    const day = e.date.replace(/-/g, '')
    const next = new Date(`${e.date}T00:00:00Z`)
    next.setUTCDate(next.getUTCDate() + 1)
    const end = next.toISOString().slice(0, 10).replace(/-/g, '')
    return [
      'BEGIN:VEVENT',
      `UID:${e.uid}-${day}@carnet-de-plongee`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${day}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escape(e.title)}`,
      `DESCRIPTION:${escape(e.description)}`,
      'TRANSP:TRANSPARENT',
      ...e.alarms.flatMap((a) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(a.text)}`, `TRIGGER:-P${a.days}D`, 'END:VALARM']),
      'END:VEVENT',
    ]
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Carnet de plongee//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...lines, 'END:VCALENDAR']
    .map(fold)
    .join('\r\n')
}

export function documentsToIcs(docs: IcsDoc[], now = new Date()): string {
  return eventsToIcs(
    docs
      .filter((d) => d.expires_on)
      .map((d) => {
        const label = categoryMeta(d.category).label
        const details = [label, d.issuer, d.reference && `N° ${d.reference}`].filter(Boolean).join(' · ')
        return {
          uid: d.id,
          date: d.expires_on!,
          title: `Expiration : ${d.title}`,
          description: `${details}\nPensez à le renouveler avant votre prochaine plongée.`,
          alarms: [
            { days: 30, text: `${d.title} expire dans 30 jours` },
            { days: 7, text: `${d.title} expire dans 7 jours` },
          ],
        }
      }),
    now,
  )
}

export function downloadIcs(docs: IcsDoc[], fileName = 'rappels-documents-plongee.ics') {
  downloadIcsText(documentsToIcs(docs), fileName)
}

export function downloadIcsText(text: string, fileName: string) {
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
