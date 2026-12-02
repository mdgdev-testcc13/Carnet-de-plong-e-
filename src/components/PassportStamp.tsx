import { useId, type CSSProperties } from 'react'
import { formatDepth, formatStampDate, padNumber, parseLocalDateTime } from '@/lib/format'
import { hashSeed, inkColor, truncate } from '@/lib/stamps'
import type { PassportStamp as Stamp } from '@/lib/types'
import { cn } from './ui/cn'

export type StampData = Pick<
  Stamp,
  | 'id'
  | 'stamp_number'
  | 'dive_started_at'
  | 'site_name'
  | 'location'
  | 'max_depth_m'
  | 'duration_min'
  | 'shape'
  | 'ink'
  | 'rotation_deg'
>

type Props = {
  stamp: StampData
  className?: string
  /** Texture d'encre (désactivable pour les petites tailles) */
  texture?: boolean
  /** Animation « coup de tampon » */
  animate?: boolean
  /** Applique l'inclinaison enregistrée en base */
  tilted?: boolean
}

const PAPER = '#f7f1e3'

/**
 * Tampon de passeport vectoriel. Forme, encre et inclinaison sont choisies par
 * la base au moment de l'enregistrement de la plongée (voir trigger SQL).
 */
export function PassportStamp({ stamp, className, texture = true, animate = false, tilted = true }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const color = inkColor(stamp.ink)
  const seed = hashSeed(stamp.id)
  const rotation = tilted ? stamp.rotation_deg : 0
  const date = formatStampDate(stamp.dive_started_at)
  const depth = formatDepth(stamp.max_depth_m)
  const duration = `${stamp.duration_min} min`
  const number = `N° ${padNumber(stamp.stamp_number)}`
  const label = `Tampon ${number} — ${stamp.site_name}, ${date}, ${depth}, ${duration}`

  const style = {
    '--stamp-rot': `${rotation}deg`,
    transform: animate ? undefined : `rotate(${rotation}deg)`,
  } as CSSProperties

  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label={label}
      className={cn('block h-auto w-full overflow-visible', animate && 'animate-stamp-in', className)}
      style={style}
    >
      {texture && (
        <defs>
          <filter id={`ink-${uid}`} x="-5%" y="-5%" width="110%" height="110%">
            {/* bords irréguliers */}
            <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed={seed} result="grain" />
            <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="rough" />
            {/* manques d'encre */}
            <feTurbulence type="fractalNoise" baseFrequency="0.06 0.09" numOctaves="3" seed={seed + 7} result="blotch" />
            <feColorMatrix
              in="blotch"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 2.15"
              result="mask"
            />
            <feComposite in="rough" in2="mask" operator="in" />
          </filter>
        </defs>
      )}

      <g
        fill={color}
        stroke={color}
        filter={texture ? `url(#ink-${uid})` : undefined}
        opacity={0.9}
        style={{ fontFamily: 'var(--font-stamp)' }}
      >
        {stamp.shape === 'round' && <RoundStamp uid={uid} stamp={stamp} date={date} depth={depth} duration={duration} number={number} />}
        {stamp.shape === 'rect' && <RectStamp stamp={stamp} date={date} depth={depth} duration={duration} number={number} />}
        {stamp.shape === 'hex' && <HexStamp stamp={stamp} date={date} depth={depth} duration={duration} number={number} />}
      </g>
    </svg>
  )
}

type ShapeProps = { stamp: StampData; date: string; depth: string; duration: string; number: string }

function RoundStamp({ uid, stamp, depth, duration, number }: ShapeProps & { uid: string }) {
  const d = parseLocalDateTime(stamp.dive_started_at)
  const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
    .format(d)
    .replace('.', '')
    .toUpperCase()
  const site = truncate(stamp.site_name.toUpperCase(), 22)
  const bottom = truncate((stamp.location || 'Carnet de plongée').toUpperCase(), 24)

  return (
    <>
      <circle cx="100" cy="100" r="93" fill="none" strokeWidth="5" />
      <circle cx="100" cy="100" r="86" fill="none" strokeWidth="1.4" />
      <circle cx="100" cy="100" r="56" fill="none" strokeWidth="1.4" />
      <path id={`top-${uid}`} d="M 34,100 A 66,66 0 0 1 166,100" fill="none" stroke="none" />
      <path id={`bottom-${uid}`} d="M 23,100 A 77,77 0 0 0 177,100" fill="none" stroke="none" />
      <text stroke="none" fontSize={site.length > 15 ? 11.5 : 14} letterSpacing="1.2" fontWeight="700">
        <textPath href={`#top-${uid}`} startOffset="50%" textAnchor="middle">
          {site}
        </textPath>
      </text>
      <text stroke="none" fontSize="10" letterSpacing="1.6">
        <textPath href={`#bottom-${uid}`} startOffset="50%" textAnchor="middle">
          {bottom}
        </textPath>
      </text>
      <text x="22" y="104" stroke="none" fontSize="10" textAnchor="middle">★</text>
      <text x="178" y="104" stroke="none" fontSize="10" textAnchor="middle">★</text>

      <text x="100" y="69" stroke="none" fontSize="10" textAnchor="middle" letterSpacing="1">
        {number}
      </text>
      <text x="100" y="95" stroke="none" fontSize="19" fontWeight="700" textAnchor="middle">
        {dayMonth}
      </text>
      <text x="100" y="111" stroke="none" fontSize="12.5" textAnchor="middle" letterSpacing="3">
        {d.getFullYear()}
      </text>
      <line x1="70" y1="118" x2="130" y2="118" strokeWidth="1.2" />
      {/* zone utile : corde du cercle intérieur (r = 56) à cette hauteur ≈ 93 unités */}
      <text x="100" y="131" stroke="none" fontSize="10" textAnchor="middle">
        {depth} · {duration}
      </text>
    </>
  )
}

function RectStamp({ stamp, date, depth, duration, number }: ShapeProps) {
  const site = truncate(stamp.site_name.toUpperCase(), 18)
  return (
    <>
      <rect x="6" y="34" width="188" height="132" rx="12" fill="none" strokeWidth="4.5" />
      <rect x="13" y="41" width="174" height="118" rx="7" fill="none" strokeWidth="1.4" />
      <text x="24" y="60" stroke="none" fontSize="8" letterSpacing="0.8">
        CARNET DE PLONGÉE
      </text>
      <text x="176" y="60" stroke="none" fontSize="10" textAnchor="end" fontWeight="700">
        {number}
      </text>
      <line x1="20" y1="67" x2="180" y2="67" strokeWidth="1.2" strokeDasharray="3 2.5" />
      <text x="100" y="91" stroke="none" fontSize={site.length > 13 ? 13 : 16} fontWeight="700" textAnchor="middle" letterSpacing="0.8">
        {site}
      </text>
      {stamp.location && (
        <text x="100" y="106" stroke="none" fontSize="9.5" textAnchor="middle" letterSpacing="1">
          {truncate(stamp.location.toUpperCase(), 28)}
        </text>
      )}
      <text x="100" y="131" stroke="none" fontSize="15" fontWeight="700" textAnchor="middle" letterSpacing="1.5">
        {date}
      </text>
      <line x1="20" y1="139" x2="180" y2="139" strokeWidth="1.2" strokeDasharray="3 2.5" />
      <text x="26" y="153" stroke="none" fontSize="10.5">
        ↓ {depth}
      </text>
      <text x="174" y="153" stroke="none" fontSize="10.5" textAnchor="end">
        {duration}
      </text>
    </>
  )
}

function hexPoints(r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i
    return `${(100 + r * Math.cos(a)).toFixed(2)},${(100 + r * Math.sin(a)).toFixed(2)}`
  }).join(' ')
}

function HexStamp({ stamp, date, depth, duration, number }: ShapeProps) {
  const site = truncate(stamp.site_name.toUpperCase(), 15)
  return (
    <>
      <polygon points={hexPoints(94)} fill="none" strokeWidth="4.5" strokeLinejoin="round" />
      <polygon points={hexPoints(85)} fill="none" strokeWidth="1.4" strokeLinejoin="round" />
      <text x="100" y="44" stroke="none" fontSize="10.5" textAnchor="middle" letterSpacing="1.2" fontWeight="700">
        {number}
      </text>
      <text x="100" y="74" stroke="none" fontSize={site.length > 11 ? 12.5 : 15} fontWeight="700" textAnchor="middle" letterSpacing="0.8">
        {site}
      </text>
      {stamp.location && (
        <text x="100" y="90" stroke="none" fontSize="9" textAnchor="middle" letterSpacing="1">
          {truncate(stamp.location.toUpperCase(), 22)}
        </text>
      )}
      <rect x="22" y="100" width="156" height="27" rx="3" stroke="none" />
      <text x="100" y="119" stroke="none" fill={PAPER} fontSize="14" fontWeight="700" textAnchor="middle" letterSpacing="1.4">
        {date}
      </text>
      <text x="100" y="147" stroke="none" fontSize="11.5" textAnchor="middle">
        {depth} · {duration}
      </text>
      <text x="100" y="165" stroke="none" fontSize="9" textAnchor="middle">
        ★ ★ ★
      </text>
    </>
  )
}
