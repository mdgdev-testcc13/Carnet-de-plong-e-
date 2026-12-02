import { useEffect, useRef, useState } from 'react'

/** Largeur réelle du conteneur (les graphiques sont dessinés en pixels, texte net). */
export function useWidth<T extends HTMLElement>(initial = 320) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setWidth(Math.max(200, Math.round(el.getBoundingClientRect().width)))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, width }
}

/** Graduations « rondes » : 0, 5, 10… */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1]
  const raw = max / count
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw
  const ticks: number[] = []
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 100) / 100)
  if (ticks[ticks.length - 1]! < max) ticks.push(Math.round((ticks[ticks.length - 1]! + step) * 100) / 100)
  return ticks
}

export const CHART = {
  series: '#1d59ae', // ocean-600
  seriesHover: '#2a72cf', // ocean-500
  wash: 'rgba(29, 89, 174, 0.10)',
  grid: '#e2e8f0', // slate-200
  axisText: '#64748b', // slate-500
  text: '#0f172a', // slate-900
  surface: '#ffffff',
}
