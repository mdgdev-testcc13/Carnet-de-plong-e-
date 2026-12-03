import { countryName } from './countries'
import { TECHNICAL_FIELDS } from './technical-fields'
import type { DiveEntry } from './types'

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  const text = String(value)
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** CSV compatible Excel FR (séparateur « ; », BOM UTF-8). */
export function divesToCsv(dives: DiveEntry[]): string {
  const headers = [
    'N°',
    'Date et heure',
    'Durée (min)',
    'Profondeur max (m)',
    'Site',
    'Lieu',
    'Pays',
    'Latitude',
    'Longitude',
    'Binôme',
    'Structure',
    ...TECHNICAL_FIELDS.map((f) => (f.kind === 'number' ? `${f.label} (${f.unit})` : f.label)),
    'Espèces',
    'Note (/5)',
    'Notes',
  ]
  const rows = [...dives]
    .sort((a, b) => a.dive_number - b.dive_number)
    .map((d) => [
      d.dive_number,
      d.started_at.replace('T', ' ').slice(0, 16),
      d.duration_min,
      String(d.max_depth_m).replace('.', ','),
      d.site_name,
      d.location,
      d.country_code ? countryName(d.country_code) : '',
      d.latitude,
      d.longitude,
      d.buddy,
      d.dive_center,
      ...TECHNICAL_FIELDS.map((f) => {
        const v = d.technical[f.key]
        if (Array.isArray(v)) return v.join(', ')
        return typeof v === 'number' ? String(v).replace('.', ',') : v
      }),
      (d.species ?? []).join(', '),
      d.rating ?? '',
      d.notes,
    ])
  return '﻿' + [headers, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n')
}

export function downloadDivesCsv(dives: DiveEntry[]) {
  const blob = new Blob([divesToCsv(dives)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `carnet-de-plongee-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
