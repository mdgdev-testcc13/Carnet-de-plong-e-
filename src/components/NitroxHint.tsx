import { Wind } from 'lucide-react'
import { formatNumber, parseDecimal } from '@/lib/format'
import { FO2_AIR, maxOperatingDepth, oxygenFraction, ppo2At, PPO2_LIMIT, PPO2_WORK } from '@/lib/nitrox'
import { cn } from './ui/cn'

/** Aide Nitrox du formulaire : MOD du mélange choisi et PpO2 à la profondeur saisie. */
export function NitroxHint({ gas, depth }: { gas: unknown; depth: string }) {
  const fo2 = oxygenFraction(Array.isArray(gas) ? gas[0] : gas)
  if (fo2 === null || fo2 <= FO2_AIR + 0.005) return null
  const d = parseDecimal(depth)
  const ppo2 = d !== null ? ppo2At(fo2, d) : null
  const level = ppo2 === null ? 'ok' : ppo2 > PPO2_LIMIT ? 'danger' : ppo2 > PPO2_WORK ? 'warn' : 'ok'
  return (
    <p
      className={cn(
        'flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-[13px]',
        level === 'danger' ? 'bg-rose-50 text-rose-700' : level === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-ocean-50 text-ocean-800',
      )}
    >
      <Wind className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        Nitrox {Math.round(fo2 * 100)} % : profondeur max <strong>{formatNumber(maxOperatingDepth(fo2, PPO2_WORK))} m</strong> (PpO2 1,4) ·{' '}
        {formatNumber(maxOperatingDepth(fo2, PPO2_LIMIT))} m (1,6)
        {ppo2 !== null && d !== null && (
          <>
            <br />
            PpO2 à {formatNumber(d)} m : <strong>{formatNumber(ppo2, 2)} bar</strong>
            {level === 'danger' ? ' — au-delà de 1,6 : toxicité de l’oxygène !' : level === 'warn' ? ' — au-dessus de 1,4' : ''}
          </>
        )}
      </span>
    </p>
  )
}
