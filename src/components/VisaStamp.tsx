import { useId } from 'react'
import { formatStampDate } from '@/lib/format'
import { hashSeed } from '@/lib/stamps'
import type { Visa } from '@/lib/visas'

const INKS = ['#7c2d12', '#14532d', '#1e3a8a', '#581c87', '#831843', '#134e4a']

/** Visa d'entrée façon passeport : un par pays plongé. */
export function VisaStamp({ visa }: { visa: Visa }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const seed = hashSeed(visa.code)
  const ink = INKS[seed % INKS.length]!
  const rot = (seed % 11) - 5
  const name = visa.name.toUpperCase()
  return (
    <div className="relative" style={{ transform: `rotate(${rot}deg)` }}>
      <svg viewBox="0 0 260 150" className="block h-auto w-full" role="img" aria-label={`Visa ${visa.name}, entrée le ${formatStampDate(visa.firstDate)}, ${visa.count} plongée(s)`}>
        <defs>
          <filter id={`v-${uid}`}>
            <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed={seed} result="g" />
            <feDisplacementMap in="SourceGraphic" in2="g" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <g fill={ink} stroke={ink} opacity={0.88} filter={`url(#v-${uid})`} style={{ fontFamily: 'var(--font-stamp)' }}>
          <rect x="4" y="4" width="252" height="142" rx="16" fill="none" strokeWidth="3.5" />
          <rect x="11" y="11" width="238" height="128" rx="11" fill="none" strokeWidth="1.2" strokeDasharray="5 3" />
          <text x="24" y="38" stroke="none" fontSize="12" letterSpacing="2.5">VISA · IMMERSION</text>
          <text x="236" y="38" stroke="none" fontSize="12" textAnchor="end" fontWeight="700">{visa.code}</text>
          <text x="130" y="76" stroke="none" fontSize={name.length > 14 ? 19 : 24} textAnchor="middle" fontWeight="700" letterSpacing="1">
            {name}
          </text>
          <line x1="24" x2="236" y1="90" y2="90" strokeWidth="1.2" />
          <text x="24" y="112" stroke="none" fontSize="12">ENTRÉE</text>
          <text x="24" y="128" stroke="none" fontSize="14" fontWeight="700">{formatStampDate(visa.firstDate)}</text>
          <text x="236" y="112" stroke="none" fontSize="12" textAnchor="end">PLONGÉES</text>
          <text x="236" y="128" stroke="none" fontSize="14" textAnchor="end" fontWeight="700">{visa.count}</text>
        </g>
      </svg>
      <span className="absolute top-1 right-1 text-2xl drop-shadow-sm" aria-hidden>
        {visa.flag}
      </span>
    </div>
  )
}
