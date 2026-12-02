/** Barres horizontales étiquetées (peu de catégories : valeur au bout de chaque barre). */
export function BarList({ data, format = String }: { data: { key: string; label: string; value: number }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="flex flex-col gap-2.5">
      {data.map((d) => (
        <li key={d.key} className="grid grid-cols-[88px_1fr] items-center gap-3 text-sm">
          <span className="truncate text-slate-600">{d.label}</span>
          <span className="flex items-center gap-2">
            <span
              className="h-3 rounded-r-[4px] bg-ocean-600"
              style={{ width: `${(d.value / max) * 85}%`, minWidth: d.value > 0 ? 3 : 0 }}
              aria-hidden
            />
            <span className="font-semibold text-slate-900 tabular-nums">{format(d.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
