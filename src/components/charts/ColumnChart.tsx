import { useState } from 'react'
import { CHART, niceTicks, useWidth } from './useWidth'
import { ChartTooltip, TooltipLabel, TooltipValue } from './Tooltip'
import { DataTable } from './DataTable'

export type Column = { key: string; label: string; value: number; detail?: string }

type Props = {
  data: Column[]
  /** Libellé de la valeur dans l'infobulle et le tableau */
  valueLabel: string
  format?: (v: number) => string
  height?: number
  /** N'afficher qu'un libellé d'axe X sur n (lisibilité mobile) */
  labelEvery?: number
}

/** Colonnes verticales, une seule série (pas de légende : le titre la nomme). */
export function ColumnChart({ data, valueLabel, format = String, height = 180, labelEvery = 1 }: Props) {
  const { ref, width } = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { top: 22, right: 8, bottom: 24, left: 30 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const max = Math.max(1, ...data.map((d) => d.value))
  const ticks = niceTicks(max, 3)
  const top = ticks[ticks.length - 1]!
  const band = innerW / Math.max(1, data.length)
  const barW = Math.min(24, band - 2)
  const y = (v: number) => pad.top + innerH - (v / top) * innerH
  const peak = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0)
  // Étiquettes espacées si les colonnes sont étroites (mobile), en gardant toujours la plus récente
  const every = Math.max(labelEvery, Math.ceil(30 / Math.max(1, band)))

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} role="img" aria-label={`${valueLabel} : ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke={CHART.grid} strokeWidth={1} />
            <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill={CHART.axisText} className="tabular-nums">
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = pad.left + band * i + band / 2
          const h = Math.max(0, y(0) - y(d.value))
          const r = Math.min(4, h, barW / 2)
          const x0 = cx - barW / 2
          const yTop = y(d.value)
          // coins arrondis en haut seulement (carré sur la ligne de base)
          const path = h > 0 ? `M${x0},${y(0)} V${yTop + r} Q${x0},${yTop} ${x0 + r},${yTop} H${x0 + barW - r} Q${x0 + barW},${yTop} ${x0 + barW},${yTop + r} V${y(0)} Z` : ''
          return (
            <g key={d.key}>
              {path && <path d={path} fill={hover === i ? CHART.seriesHover : CHART.series} />}
              {i === peak && d.value > 0 && (
                <text x={cx} y={yTop - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill={CHART.text}>
                  {format(d.value)}
                </text>
              )}
              {(data.length - 1 - i) % every === 0 && (
                <text x={cx} y={height - 6} textAnchor="middle" fontSize={11} fill={CHART.axisText}>
                  {d.label}
                </text>
              )}
              {/* zone de survol : toute la colonne */}
              <rect
                x={pad.left + band * i}
                y={pad.top}
                width={band}
                height={innerH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${d.label} : ${format(d.value)}`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="outline-none"
              />
            </g>
          )
        })}
        <line x1={pad.left} x2={width - pad.right} y1={y(0)} y2={y(0)} stroke={CHART.axisText} strokeOpacity={0.4} strokeWidth={1} />
      </svg>
      {hover !== null && data[hover] && (
        <ChartTooltip x={pad.left + band * hover + band / 2} y={y(data[hover]!.value)} width={width}>
          <TooltipValue>{format(data[hover]!.value)}</TooltipValue>
          <TooltipLabel>{data[hover]!.detail ?? data[hover]!.label}</TooltipLabel>
        </ChartTooltip>
      )}
      <DataTable caption={valueLabel} columns={['Période', valueLabel]} rows={data.map((d) => [d.detail ?? d.label, format(d.value)])} />
    </div>
  )
}
