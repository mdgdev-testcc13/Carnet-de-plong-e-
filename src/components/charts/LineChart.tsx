import { useState } from 'react'
import { CHART, niceTicks, useWidth } from './useWidth'
import { ChartTooltip, TooltipLabel, TooltipValue } from './Tooltip'
import { DataTable } from './DataTable'

export type Point = { key: string; label: string; value: number; detail?: string }

type Props = {
  data: Point[]
  valueLabel: string
  format?: (v: number) => string
  height?: number
}

/** Courbe d'une série avec réticule qui s'accroche au point le plus proche. */
export function LineChart({ data, valueLabel, format = String, height = 180 }: Props) {
  const { ref, width } = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { top: 18, right: 14, bottom: 24, left: 34 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const values = data.map((d) => d.value)
  const ticks = niceTicks(Math.max(1, ...values), 3)
  const top = ticks[ticks.length - 1]!
  const x = (i: number) => pad.left + (data.length <= 1 ? innerW / 2 : (i / (data.length - 1)) * innerW)
  const y = (v: number) => pad.top + innerH - (v / top) * innerH
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ')
  const last = data.length - 1

  const pick = (clientX: number, rect: DOMRect) => {
    const rel = clientX - rect.left - pad.left
    const i = data.length <= 1 ? 0 : Math.round((rel / innerW) * (data.length - 1))
    setHover(Math.max(0, Math.min(last, i)))
  }

  return (
    <div ref={ref} className="relative">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${valueLabel} : ${data.map((d) => `${d.detail ?? d.label} ${format(d.value)}`).join(', ')}`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setHover(null)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setHover((h) => Math.min(last, (h ?? -1) + 1))
          if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? 1) - 1))
        }}
        onBlur={() => setHover(null)}
        className="touch-pan-y outline-none"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke={CHART.grid} strokeWidth={1} />
            <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill={CHART.axisText}>
              {t}
            </text>
          </g>
        ))}
        {data.length > 0 && (
          <>
            <text x={x(0)} y={height - 6} textAnchor="start" fontSize={11} fill={CHART.axisText}>
              {data[0]!.label}
            </text>
            {last > 0 && (
              <text x={x(last)} y={height - 6} textAnchor="end" fontSize={11} fill={CHART.axisText}>
                {data[last]!.label}
              </text>
            )}
          </>
        )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + innerH} stroke={CHART.axisText} strokeWidth={1} />}
        <path d={line} fill="none" stroke={CHART.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) => (
          <circle key={d.key} cx={x(i)} cy={y(d.value)} r={hover === i ? 5 : 4} fill={CHART.series} stroke={CHART.surface} strokeWidth={2} />
        ))}
        {last >= 0 && hover === null && (
          <text x={x(last)} y={y(data[last]!.value) - 10} textAnchor="end" fontSize={11} fontWeight={700} fill={CHART.text}>
            {format(data[last]!.value)}
          </text>
        )}
      </svg>
      {hover !== null && data[hover] && (
        <ChartTooltip x={x(hover)} y={y(data[hover]!.value)} width={width}>
          <TooltipValue>{format(data[hover]!.value)}</TooltipValue>
          <TooltipLabel>{data[hover]!.detail ?? data[hover]!.label}</TooltipLabel>
        </ChartTooltip>
      )}
      <DataTable caption={valueLabel} columns={['Plongée', valueLabel]} rows={data.map((d) => [d.detail ?? d.label, format(d.value)])} />
    </div>
  )
}
