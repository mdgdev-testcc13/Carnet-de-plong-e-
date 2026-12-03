import { useEffect, useState } from 'react'
import { Plane } from 'lucide-react'
import { noFlyAdvice, type SafetyDive } from '@/lib/safety'
import { formatInterval } from '@/lib/safety'

/** Délai indicatif avant de prendre l'avion (affiché seulement s'il n'est pas écoulé). */
export function NoFlyCard({ dives }: { dives: SafetyDive[] }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  const advice = noFlyAdvice(dives, now)
  if (!advice || advice.remainingMin <= 0) return null
  const sameDay = advice.until.toDateString() === now.toDateString()
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const day = sameDay ? 'aujourd’hui' : advice.until.toDateString() === tomorrow.toDateString() ? 'demain' : advice.until.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const time = advice.until.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="flex items-center gap-3 rounded-3xl border border-slate-200/70 bg-white p-4 shadow-card">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-700">
        <Plane className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-slate-900">
          Pas d’avion avant {day} {time}
        </p>
        <p className="text-sm text-slate-500">
          Encore {formatInterval(advice.remainingMin)} · {advice.reason} ({advice.hours} h, indicatif)
        </p>
      </div>
    </div>
  )
}
