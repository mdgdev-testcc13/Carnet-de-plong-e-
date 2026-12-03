/**
 * Export PDF du carnet, imprimable façon carnet officiel (stage, club étranger…).
 * jsPDF est chargé à la demande : il n'alourdit pas l'application.
 */
import { supabase } from './supabase'
import { countryName } from './countries'
import { formatDate, formatDuration, formatNumber, formatTime } from './format'
import { TECH, techTags } from './technical-fields'
import type { DiveEntry, Passport, Profile } from './types'

type Validation = { dive_id: string; signer_name: string | null; signer_qualification: string | null; signed_at: string | null; signature_svg: string | null }

type Options = {
  dives: DiveEntry[]
  profile: Profile | null
  passport: Passport | null
  displayName: string
}

const NAVY: [number, number, number] = [11, 28, 54]
const OCEAN: [number, number, number] = [29, 89, 174]
const MUTED: [number, number, number] = [100, 116, 139]

/** Convertit « M x y L x y … » en traits jsPDF, mis à l'échelle dans une boîte. */
function drawSignature(doc: import('jspdf').jsPDF, path: string, x: number, y: number, w: number, h: number) {
  const strokes = path.split('M').filter(Boolean).map((s) => s.trim().split(/\s*L\s*/).map((p) => p.split(/\s+/).map(Number) as [number, number]))
  const sx = w / 600
  const sy = h / 220
  const s = Math.min(sx, sy)
  doc.setDrawColor(...NAVY)
  doc.setLineWidth(0.25)
  for (const pts of strokes) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1]!
      const [x1, y1] = pts[i]!
      if ([x0, y0, x1, y1].every(Number.isFinite)) doc.line(x + x0 * s, y + y0 * s, x + x1 * s, y + y1 * s)
    }
  }
}

export async function exportLogbookPdf({ dives, profile, passport, displayName }: Options) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])

  // Validations signées (pour la colonne « Visa du moniteur »)
  const { data: validations } = await supabase
    .from('dive_validations')
    .select('dive_id, signer_name, signer_qualification, signed_at, signature_svg')
    .not('signed_at', 'is', null)
  const validated = new Map<string, Validation>(
    (validations ?? []).filter((v): v is typeof v & { dive_id: string } => Boolean(v.dive_id)).map((v) => [v.dive_id, v]),
  )

  const chrono = [...dives].sort((a, b) => a.dive_number - b.dive_number)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()

  // --- En-tête ---------------------------------------------------------------
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, W, 34, 'F')
  doc.setTextColor(212, 176, 98)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('CARNET DE PLONGÉE', 14, 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(255, 255, 255)
  const identity = [displayName, profile?.certification_level, profile?.club].filter(Boolean).join('  ·  ')
  doc.text(identity, 14, 25)
  if (passport) doc.text(`Passeport ${passport.passport_number}`, W - 14, 16, { align: 'right' })
  doc.text(`Édité le ${formatDate(new Date().toISOString().slice(0, 10))}`, W - 14, 25, { align: 'right' })

  // --- Synthèse ----------------------------------------------------------------
  const minutes = chrono.reduce((a, d) => a + d.duration_min, 0)
  const maxDepth = chrono.reduce((a, d) => Math.max(a, d.max_depth_m), 0)
  const countries = new Set(chrono.map((d) => d.country_code).filter(Boolean)).size
  const summary = [
    ['Plongées', String(chrono.length)],
    ['Temps total', formatDuration(minutes)],
    ['Profondeur max', `${formatNumber(maxDepth)} m`],
    ['Pays', String(countries)],
    ['Validées', String(chrono.filter((d) => validated.has(d.id)).length)],
  ]
  doc.setTextColor(...NAVY)
  summary.forEach(([label, value], i) => {
    const x = 14 + i * 54
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text(label!.toUpperCase(), x, 44)
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...NAVY)
    doc.text(value!, x, 51)
    doc.setFont('helvetica', 'normal')
  })

  // --- Tableau des plongées ------------------------------------------------------
  autoTable(doc, {
    startY: 58,
    head: [['N°', 'Date', 'Heure', 'Site / lieu', 'Prof.', 'Durée', 'Type · gaz', 'Binôme', 'Visa du moniteur']],
    body: chrono.map((d) => {
      const v = validated.get(d.id)
      const place = [d.site_name, d.location || (d.country_code ? countryName(d.country_code) : null)].filter(Boolean).join('\n')
      const kind = [techTags(d.technical, TECH.diveType).join(', '), d.technical[TECH.gas]].filter(Boolean).join(' · ')
      return [
        String(d.dive_number),
        formatDate(d.started_at),
        formatTime(d.started_at),
        place,
        `${formatNumber(d.max_depth_m)} m`,
        `${d.duration_min} min`,
        kind || '',
        d.buddy ?? '',
        v ? `${v.signer_name ?? ''}${v.signer_qualification ? ` (${v.signer_qualification})` : ''}` : '',
      ]
    }),
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [226, 232, 240], lineWidth: 0.2, valign: 'middle' },
    headStyles: { fillColor: OCEAN, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [246, 249, 252] },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 24 },
      2: { cellWidth: 14 },
      3: { cellWidth: 62 },
      4: { cellWidth: 16, halign: 'right' },
      5: { cellWidth: 17, halign: 'right' },
      6: { cellWidth: 44 },
      7: { cellWidth: 36 },
      8: { cellWidth: 45, minCellHeight: 17, valign: 'top', fontSize: 7.5 },
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 8) return
      const dive = chrono[data.row.index]
      const sig = dive ? validated.get(dive.id)?.signature_svg : null
      // Signature sous le nom du moniteur (moitié basse de la cellule)
      if (sig) drawSignature(doc, sig, data.cell.x + 2, data.cell.y + data.cell.height * 0.4, data.cell.width - 4, data.cell.height * 0.58)
    },
    didDrawPage: () => {
      const H = doc.internal.pageSize.getHeight()
      doc.setFontSize(8)
      doc.setTextColor(...MUTED)
      doc.text(`Page ${doc.getNumberOfPages()}`, W - 14, H - 8, { align: 'right' })
      doc.text('Carnet de plongée numérique', 14, H - 8)
    },
    margin: { left: 14, right: 14, bottom: 14 },
  })

  doc.save(`carnet-de-plongee-${new Date().toISOString().slice(0, 10)}.pdf`)
}
