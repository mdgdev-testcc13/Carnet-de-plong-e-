import { useEffect, useRef, useState } from 'react'
import { Eraser } from 'lucide-react'

type Props = { onChange: (path: string | null) => void }

const W = 600
const H = 220

/**
 * Zone de signature au doigt ou à la souris. Le tracé est converti en données
 * de chemin SVG (« M x y L x y … ») : léger, net à toute taille, sans image.
 */
export function SignaturePad({ onChange }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [strokes, setStrokes] = useState<string[]>([])
  const drawing = useRef<string | null>(null)
  const last = useRef<[number, number] | null>(null)
  const [, force] = useState(0)

  useEffect(() => {
    const path = strokes.join(' ').trim()
    onChange(path.length >= 10 ? path : null)
  }, [strokes, onChange])

  const coords = (e: React.PointerEvent): [number, number] => {
    const r = svgRef.current!.getBoundingClientRect()
    const x = Math.round(((e.clientX - r.left) / r.width) * W)
    const y = Math.round(((e.clientY - r.top) / r.height) * H)
    return [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-white">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-44 w-full touch-none select-none sm:h-52"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            const [x, y] = coords(e)
            last.current = [x, y]
            drawing.current = `M${x} ${y}`
            force((n) => n + 1)
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return
            const [x, y] = coords(e)
            // ignore les micro-mouvements : tracé léger (≤ 40 000 caractères en base)
            if (last.current && Math.hypot(x - last.current[0], y - last.current[1]) < 3) return
            if (drawing.current.length > 6000 || strokes.join(' ').length > 36000) return
            last.current = [x, y]
            drawing.current += ` L${x} ${y}`
            force((n) => n + 1)
          }}
          onPointerUp={() => {
            // On capture le trait AVANT de remettre la référence à zéro :
            // la fonction passée à setStrokes s'exécute plus tard, au rendu.
            const finished = drawing.current
            drawing.current = null
            last.current = null
            if (finished && finished.includes('L')) setStrokes((s) => [...s, finished])
            else force((n) => n + 1)
          }}
          onPointerCancel={() => (drawing.current = null)}
          role="img"
          aria-label="Zone de signature"
        >
          <line x1="30" x2={W - 30} y1={H - 40} y2={H - 40} stroke="#cbd5e1" strokeWidth="2" />
          <path d={[...strokes, drawing.current ?? ''].join(' ')} fill="none" stroke="#0b1c36" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {strokes.length === 0 && !drawing.current && (
          <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-slate-400">Signez ici avec le doigt</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => setStrokes([])}
        disabled={strokes.length === 0}
        className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800 disabled:opacity-40"
      >
        <Eraser className="size-4" aria-hidden /> Effacer
      </button>
    </div>
  )
}

/** Affiche une signature enregistrée */
export function SignatureView({ path, className }: { path: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`rounded-xl bg-[#ffffff] ${className ?? ''}`} role="img" aria-label="Signature du moniteur">
      <path d={path} fill="none" stroke="#0b1c36" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
