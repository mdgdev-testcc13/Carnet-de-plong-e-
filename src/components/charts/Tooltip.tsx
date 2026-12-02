import type { ReactNode } from 'react'

/** Infobulle : la valeur d'abord (forte), le libellé ensuite. */
export function ChartTooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(8, x - 70), width - 148)
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 w-[140px] rounded-xl bg-slate-900/95 px-3 py-2 text-xs text-white shadow-lg"
      style={{ left, top: Math.max(0, y - 64) }}
    >
      {children}
    </div>
  )
}

export function TooltipValue({ children }: { children: ReactNode }) {
  return <p className="text-[15px] leading-tight font-bold">{children}</p>
}

export function TooltipLabel({ children }: { children: ReactNode }) {
  return <p className="mt-0.5 text-slate-300">{children}</p>
}
