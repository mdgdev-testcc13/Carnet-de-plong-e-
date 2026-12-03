import { useState } from 'react'
import { Wind } from 'lucide-react'
import { formatNumber, parseDecimal } from '@/lib/format'
import { bestMix, equivalentAirDepth, maxOperatingDepth, ppo2At, PPO2_LIMIT, PPO2_WORK } from '@/lib/nitrox'
import { Field, UnitInput } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/components/ui/cn'

const MIXES = [21, 28, 32, 36, 40, 50]

export default function NitroxPage() {
  const [o2, setO2] = useState('32')
  const [ppo2, setPpo2] = useState('1,4')
  const [depth, setDepth] = useState('30')

  const fo2Pct = parseDecimal(o2)
  const fo2 = fo2Pct !== null && fo2Pct >= 21 && fo2Pct <= 100 ? fo2Pct / 100 : null
  const p = parseDecimal(ppo2)
  const pmax = p !== null && p >= 1 && p <= 1.6 ? p : null
  const d = parseDecimal(depth)
  const dd = d !== null && d >= 0 && d <= 100 ? d : null

  const ppAtDepth = fo2 !== null && dd !== null ? ppo2At(fo2, dd) : null
  const level = ppAtDepth === null ? 'ok' : ppAtDepth > PPO2_LIMIT ? 'danger' : ppAtDepth > PPO2_WORK ? 'warn' : 'ok'

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader back title="Calculs Nitrox" subtitle="MOD, PpO2, meilleur mélange" />

      <div className="card flex flex-col gap-4 p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Oxygène">{(f) => <UnitInput {...f} unit="%" value={o2} onChange={(e) => setO2(e.target.value)} />}</Field>
          <Field label="PpO2 max">{(f) => <UnitInput {...f} unit="bar" value={ppo2} onChange={(e) => setPpo2(e.target.value)} />}</Field>
          <Field label="Profondeur">{(f) => <UnitInput {...f} unit="m" value={depth} onChange={(e) => setDepth(e.target.value)} />}</Field>
        </div>
        <div className="flex flex-wrap gap-2">
          {MIXES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setO2(String(m))}
              className={cn(
                'h-9 rounded-full px-3.5 text-sm font-semibold transition',
                fo2Pct === m ? 'bg-ocean-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
              )}
            >
              {m === 21 ? 'Air' : `EAN${m}`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Result label={`Profondeur max (PpO2 ${pmax !== null ? formatNumber(pmax, 2) : '—'})`} value={fo2 && pmax ? `${formatNumber(maxOperatingDepth(fo2, pmax))} m` : '—'} strong />
        <Result label="Limite absolue (PpO2 1,6)" value={fo2 ? `${formatNumber(maxOperatingDepth(fo2, PPO2_LIMIT))} m` : '—'} />
        <Result
          label={`PpO2 à ${dd !== null ? formatNumber(dd) : '—'} m`}
          value={ppAtDepth !== null ? `${formatNumber(ppAtDepth, 2)} bar` : '—'}
          tone={level}
        />
        <Result label={`Meilleur mélange à ${dd !== null ? formatNumber(dd) : '—'} m`} value={dd !== null && pmax ? `${Math.round(bestMix(dd, pmax) * 100)} %` : '—'} />
        <Result label={`Profondeur équivalente air à ${dd !== null ? formatNumber(dd) : '—'} m`} value={fo2 && dd !== null ? `${formatNumber(equivalentAirDepth(fo2, dd))} m` : '—'} wide />
      </div>

      <p className="flex items-start gap-2 rounded-2xl bg-ocean-50 p-3 text-xs text-ocean-800">
        <Wind className="mt-0.5 size-4 shrink-0" aria-hidden />
        Aide-mémoire : PpO2 = %O2 × (1 + profondeur / 10). Analysez toujours votre mélange avant la plongée ; l’ordinateur et votre formation Nitrox
        font foi.
      </p>
    </div>
  )
}

function Result({ label, value, strong, wide, tone = 'ok' }: { label: string; value: string; strong?: boolean; wide?: boolean; tone?: 'ok' | 'warn' | 'danger' }) {
  return (
    <div
      className={cn(
        'card p-4',
        wide && 'col-span-2',
        strong && 'bg-gradient-to-br from-ocean-700 to-ocean-900 text-white',
        tone === 'danger' && 'bg-rose-50 ring-1 ring-rose-200',
        tone === 'warn' && 'bg-amber-50 ring-1 ring-amber-200',
      )}
    >
      <p className={cn('text-xs font-semibold', strong ? 'text-ocean-100' : 'text-slate-500')}>{label}</p>
      <p className={cn('mt-1 text-2xl font-extrabold tabular-nums', strong ? 'text-white' : tone === 'danger' ? 'text-rose-700' : tone === 'warn' ? 'text-amber-800' : 'text-slate-900')}>
        {value}
      </p>
    </div>
  )
}
