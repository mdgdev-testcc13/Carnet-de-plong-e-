import { cn } from './ui/cn'

/** Logo : vagues + bulles */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('size-10', className)} aria-hidden>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1a6fa8" />
          <stop offset="1" stopColor="#0b1c36" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#logo-g)" />
      <path d="M12 38c5 0 5-4 10-4s5 4 10 4 5-4 10-4 5 4 10 4" fill="none" stroke="#5eead4" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M12 47c5 0 5-4 10-4s5 4 10 4 5-4 10-4 5 4 10 4" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="40" cy="17" r="4.5" fill="none" stroke="#fff" strokeWidth="2.5" />
      <circle cx="31" cy="24" r="2.6" fill="none" stroke="#fff" strokeWidth="2" />
      <circle cx="36" cy="28.5" r="1.6" fill="#fff" />
    </svg>
  )
}

/** Décor de vagues + bulles pour les cartes sombres */
export function WaveDecor({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 200" preserveAspectRatio="none" className={cn('pointer-events-none absolute inset-0 h-full w-full', className)} aria-hidden>
      <path d="M0 140 C 60 120, 120 160, 200 140 S 340 120, 400 135 L 400 200 L 0 200 Z" fill="white" fillOpacity="0.05" />
      <path d="M0 165 C 80 150, 140 185, 220 165 S 350 150, 400 162 L 400 200 L 0 200 Z" fill="white" fillOpacity="0.06" />
      <g fill="none" stroke="white" strokeOpacity="0.22">
        <circle cx="330" cy="46" r="9" strokeWidth="2" />
        <circle cx="352" cy="78" r="5" strokeWidth="1.6" />
        <circle cx="316" cy="92" r="3.5" strokeWidth="1.4" />
        <circle cx="345" cy="112" r="2" strokeWidth="1.2" />
      </g>
    </svg>
  )
}

/** Illustration pour les états vides : plongeur stylisé sous la surface */
export function DiverIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" className={cn('mb-5 w-48', className)} aria-hidden>
      <defs>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9ebff" />
          <stop offset="1" stopColor="#b6d6fb" />
        </linearGradient>
      </defs>
      <rect x="10" y="10" width="200" height="130" rx="32" fill="url(#sea)" />
      <path d="M10 46 C 50 36, 80 56, 120 46 S 180 36, 210 44" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <g transform="translate(70 76) rotate(-12)">
        <rect x="0" y="0" width="64" height="18" rx="9" fill="#1d59ae" />
        <rect x="8" y="-9" width="34" height="11" rx="5.5" fill="#94a3b8" />
        <circle cx="70" cy="9" r="11" fill="#173b70" />
        <rect x="64" y="3" width="14" height="9" rx="3" fill="#5eead4" />
        <path d="M0 6 L -26 -4 L -24 10 Z" fill="#14b8a6" />
        <path d="M0 13 L -26 18 L -20 28 Z" fill="#14b8a6" />
      </g>
      <g fill="none" stroke="#1d59ae" strokeOpacity=".5">
        <circle cx="156" cy="62" r="5" strokeWidth="2" />
        <circle cx="166" cy="48" r="3" strokeWidth="1.6" />
        <circle cx="160" cy="36" r="2" strokeWidth="1.4" />
      </g>
      <path d="M30 140 q 12 -26 4 -44 M 40 140 q -2 -20 8 -32 M 182 140 q -8 -22 2 -40" stroke="#14b8a6" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".55" />
    </svg>
  )
}
