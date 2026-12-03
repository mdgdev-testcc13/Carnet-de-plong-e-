import { useMemo, useState } from 'react'
import type { ProfileSample } from '@/lib/types'
import { formatNumber } from '@/lib/format'
import { CHART, niceTicks, useWidth } from './useWidth'
import { ChartTooltip, TooltipLabel, TooltipValue } from './Tooltip'
import { DataTable } from './DataTable'

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/** Profil de plongée : profondeur en fonction du temps (axe vertical inversé). */
export function ProfileChart({ samples, height = 200 }: { samples: ProfileSample[]; height?: number }) {
  const { ref, width } = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { top: 10, right: 12, bottom: 24, left: 36 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const t0 = samples[0]?.[0] ?? 0
  const tMax = Math.max(1, (samples[samples.length - 1]?.[0] ?? 1) - t0)
  const dMax = Math.max(1, ...samples.map((s) => s[1]))
  const dTicks = niceTicks(dMax, 3)
  const bottom = dTicks[dTicks.length - 1]!
  const x = (t: number) => pad.left + ((t - t0) / tMax) * innerW
  const y = (d: number) => pad.top + (d / bottom) * innerH
  const minutes = tMax / 60
  const tStep = minutes > 60 ? 20 : minutes > 25 ? 10 : 5

  const { line, area, deepest } = useMemo(() => {
    const pts = samples.map((s) => `${x(s[0]).toFixed(1)},${y(s[1]).toFixed(1)}`)
    const deepestIdx = samples.reduce((b, s, i) => (s[1] > samples[b]![1] ? i : b), 0)
    return {
      line: `M${pts.join(' L')}`,
      area: `M${x(t0).toFixed(1)},${y(0)} L${pts.join(' L')} L${x(t0 + tMax).toFixed(1)},${y(0)} Z`,
      deepest: deepestIdx,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samples, width])

  if (samples.length < 2) return null

  const pick = (clientX: number, rect: DOMRect) => {
    const t = t0 + ((clientX - rect.left - pad.left) / innerW) * tMax
    let best = 0
    for (let i = 1; i < samples.length; i++) if (Math.abs(samples[i]![0] - t) < Math.abs(samples[best]![0] - t)) best = i
    setHover(best)
  }
  const h = hover !== null ? samples[hover] : null
  // Tableau : un point toutes les 5 minutes (le plus proche), plus le dernier
  const nearest = (t: number) => samples.reduce((b, s) => (Math.abs(s[0] - t) < Math.abs(b[0] - t) ? s : b), samples[0]!)
  const tableRows = [
    ...Array.from({ length: Math.floor(minutes / 5) + 1 }, (_, k) => nearest(t0 + k * 300)),
    samples[samples.length - 1]!,
  ].filter((s, i, arr) => arr.indexOf(s) === i)

  return (
    <div ref={ref} className="relative">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Profil : profondeur max ${formatNumber(dMax)} m, durée ${Math.round(minutes)} min`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setHover(null)}
        className="touch-pan-y"
      >
        {dTicks.map((d) => (
          <g key={d}>
            <line x1={pad.left} x2={width - pad.right} y1={y(d)} y2={y(d)} stroke={CHART.grid} strokeWidth={1} />
            <text x={pad.left - 6} y={y(d) + 4} textAnchor="end" fontSize={11} fill={CHART.axisText}>
              {d} m
            </text>
          </g>
        ))}
        {Array.from({ length: Math.floor(minutes / tStep) + 1 }, (_, k) => k * tStep).map((m) => (
          <text key={m} x={x(t0 + m * 60)} y={height - 6} textAnchor="middle" fontSize={11} fill={CHART.axisText}>
            {m}′
          </text>
        ))}
        <path d={area} fill={CHART.wash} />
        <path d={line} fill="none" stroke={CHART.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {/* point le plus profond, étiqueté */}
        <circle cx={x(samples[deepest]![0])} cy={y(samples[deepest]![1])} r={4} fill={CHART.series} stroke={CHART.surface} strokeWidth={2} />
        {hover === null && (
          <text
            x={x(samples[deepest]![0])}
            y={y(samples[deepest]![1]) + 16}
            textAnchor="middle"
            fontSize={11}
            fontWeight={700}
            fill={CHART.text}
          >
            {formatNumber(samples[deepest]![1])} m
          </text>
        )}
        {h && (
          <>
            <line x1={x(h[0])} x2={x(h[0])} y1={pad.top} y2={pad.top + innerH} stroke={CHART.axisText} strokeWidth={1} />
            <circle cx={x(h[0])} cy={y(h[1])} r={5} fill={CHART.series} stroke={CHART.surface} strokeWidth={2} />
          </>
        )}
      </svg>
      {h && (
        <ChartTooltip x={x(h[0])} y={y(h[1]) + 40} width={width}>
          <TooltipValue>{formatNumber(h[1])} m</TooltipValue>
          <TooltipLabel>
            {mmss(h[0] - t0)}
            {h[2] !== null ? ` · ${formatNumber(h[2])} °C` : ''}
          </TooltipLabel>
        </ChartTooltip>
      )}
      <DataTable
        caption="Profil de plongée"
        columns={['Temps', 'Profondeur', 'Température']}
        rows={tableRows.map((s) => [mmss(s[0] - t0), `${formatNumber(s[1])} m`, s[2] !== null ? `${formatNumber(s[2])} °C` : '—'])}
      />
    </div>
  )
}
