import type { BadgeState } from '@/lib/badges'
import { formatDate } from '@/lib/format'
import { cn } from './ui/cn'

const TIERS = {
  bronze: { ring: 'from-amber-600 to-orange-800', text: 'text-orange-950' },
  silver: { ring: 'from-[#cbd5e1] to-[#64748b]', text: 'text-[#0f172a]' },
  gold: { ring: 'from-yellow-300 to-amber-500', text: 'text-amber-950' },
}

/** Sceau de badge : coloré une fois obtenu, gris avec progression sinon. */
export function BadgeSeal({ state, compact }: { state: BadgeState; compact?: boolean }) {
  const { badge, earned } = state
  const Icon = badge.icon
  const tier = TIERS[badge.tier]
  return (
    <div className="flex flex-col items-center text-center">
      <div
        className={cn(
          'relative grid place-items-center rounded-full p-[3px]',
          compact ? 'size-16' : 'size-20',
          earned ? `bg-gradient-to-br ${tier.ring} shadow-md` : 'bg-slate-200',
        )}
      >
        <div className={cn('grid h-full w-full place-items-center rounded-full border-2 border-dashed', earned ? 'border-white/60 bg-[#ffffffd9]' : 'border-slate-300 bg-slate-100')}>
          <Icon className={cn(compact ? 'size-6' : 'size-8', earned ? tier.text : 'text-slate-400')} aria-hidden />
        </div>
        {!earned && state.progress > 0 && (
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r="16.5" fill="none" stroke="#1d59ae" strokeWidth="2" strokeDasharray={`${state.progress * 103.7} 103.7`} strokeLinecap="round" />
          </svg>
        )}
      </div>
      <p className={cn('mt-2 text-[13px] leading-tight font-bold', earned ? 'text-slate-900' : 'text-slate-500')}>{badge.label}</p>
      {!compact && (
        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
          {earned && state.earnedAt ? `Obtenu le ${formatDate(state.earnedAt)}` : `${badge.description} · ${state.progressLabel}`}
        </p>
      )}
    </div>
  )
}
