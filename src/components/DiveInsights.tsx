import { Link } from 'react-router'
import { Repeat, ShieldAlert, Wind } from 'lucide-react'
import type { ReactNode } from 'react'
import { useDiveLog } from '@/hooks/useDives'
import { useProfile } from '@/hooks/useProfile'
import { formatNumber } from '@/lib/format'
import { gasCheck } from '@/lib/nitrox'
import { depthWarning, prerogativeFor } from '@/lib/prerogatives'
import { formatInterval, surfaceIntervalBefore } from '@/lib/safety'
import type { DiveEntry } from '@/lib/types'
import { cn } from './ui/cn'

type Tone = 'info' | 'warn' | 'danger'

/** Repères de sécurité d'une plongée : intervalle de surface, mélange, prérogatives. */
export function DiveInsights({ dive }: { dive: DiveEntry }) {
  const { data: dives } = useDiveLog()
  const { data: profile } = useProfile()

  const items: { key: string; tone: Tone; icon: ReactNode; content: ReactNode }[] = []

  const interval = dives ? surfaceIntervalBefore(dive, dives) : null
  if (interval && interval.kind !== 'none') {
    items.push({
      key: 'interval',
      tone: interval.kind === 'consecutive' ? 'warn' : 'info',
      icon: <Repeat className="size-4" />,
      content: (
        <>
          <strong>{interval.kind === 'consecutive' ? 'Plongée consécutive' : 'Plongée successive'}</strong> : intervalle de surface de{' '}
          <strong>{formatInterval(interval.minutes)}</strong> après{' '}
          <Link to={`/dives/${interval.previous.id}`} className="font-semibold underline underline-offset-2">
            la plongée précédente
          </Link>
          {interval.kind === 'consecutive' ? ' (moins de 15 min : tables MN90, une seule plongée).' : ' (moins de 12 h : azote résiduel).'}
        </>
      ),
    })
  }

  const gas = gasCheck(dive)
  if (gas && (gas.isNitrox || gas.level !== 'ok')) {
    items.push({
      key: 'gas',
      tone: gas.level === 'danger' ? 'danger' : gas.level === 'warn' ? 'warn' : 'info',
      icon: <Wind className="size-4" />,
      content: (
        <>
          <strong>{gas.isNitrox ? `Nitrox ${Math.round(gas.fo2 * 100)} %` : 'Air'}</strong> : PpO2 max{' '}
          <strong>{formatNumber(gas.ppo2, 2)} bar</strong> à {formatNumber(dive.max_depth_m)} m · profondeur max d’utilisation {formatNumber(gas.mod14)} m (1,4)
          {gas.level === 'danger' ? ' — au-delà de 1,6 bar !' : gas.level === 'warn' ? ' — au-dessus de 1,4 bar.' : '.'}
        </>
      ),
    })
  }

  const warning = depthWarning(prerogativeFor(profile?.certification_level), dive)
  if (warning) {
    items.push({
      key: 'prerog',
      tone: 'warn',
      icon: <ShieldAlert className="size-4" />,
      content: (
        <>
          {warning}{' '}
          <Link to="/training" className="font-semibold underline underline-offset-2">
            Voir mes prérogatives
          </Link>
        </>
      ),
    })
  }

  if (!items.length) return null
  return (
    <ul className="flex flex-col gap-2">
      {items.map((it) => (
        <li
          key={it.key}
          className={cn(
            'flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[14px] leading-snug',
            it.tone === 'danger' ? 'bg-rose-50 text-rose-700' : it.tone === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-ocean-50 text-ocean-800',
          )}
        >
          <span className="mt-0.5 shrink-0">{it.icon}</span>
          <span>{it.content}</span>
        </li>
      ))}
    </ul>
  )
}
