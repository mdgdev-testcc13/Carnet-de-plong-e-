import { useNavigate } from 'react-router'
import { BookOpen, Stamp as StampIcon } from 'lucide-react'
import type { PassportStamp as Stamp } from '@/lib/types'
import type { BadgeDef } from '@/lib/badges'
import { padNumber } from '@/lib/format'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'
import { PassportStamp } from './PassportStamp'

type Props = {
  stamp: Stamp | null
  diveId: string | null
  /** Badges débloqués par cette plongée */
  badges?: BadgeDef[]
  onClose: () => void
}

/** Célébration après l'enregistrement d'une plongée : le tampon est apposé. */
export function StampRevealModal({ stamp, diveId, badges = [], onClose }: Props) {
  const navigate = useNavigate()
  const open = Boolean(stamp && diveId)

  return (
    <Modal open={open} onClose={onClose} variant="center" hideClose>
      {stamp && diveId && (
        <div className="pt-6 text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-lagoon-200/60 px-3 py-1 text-xs font-bold tracking-wide text-teal-800 uppercase">
            <StampIcon className="size-3.5" aria-hidden />
            Nouveau tampon
          </p>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
            Plongée enregistrée !
          </h2>
          <p className="mt-1 text-[15px] text-slate-500">
            Le tampon n° {padNumber(stamp.stamp_number)} vient d'être apposé dans votre passeport.
          </p>

          <div className="passport-paper mx-auto mt-6 grid w-full max-w-xs place-items-center rounded-3xl p-6 ring-1 ring-paper-dark">
            <PassportStamp stamp={stamp} animate className="w-56" />
          </div>

          {badges.length > 0 && (
            <div className="mt-5 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
              <p className="text-xs font-bold tracking-wide text-amber-800 uppercase">
                {badges.length === 1 ? 'Nouveau badge !' : `${badges.length} nouveaux badges !`}
              </p>
              <ul className="mt-2 flex flex-wrap justify-center gap-2">
                {badges.map((b) => {
                  const Icon = b.icon
                  return (
                    <li key={b.id} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-amber-950 shadow-sm">
                      <Icon className="size-4 text-amber-600" aria-hidden />
                      {b.label}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Button
              variant="secondary"
              className="w-full sm:flex-1"
              icon={<BookOpen className="size-5" />}
              onClick={() => {
                onClose()
                navigate('/passport')
              }}
            >
              Passeport
            </Button>
            <Button
              className="w-full sm:flex-1"
              autoFocus
              onClick={() => {
                onClose()
                navigate(`/dives/${diveId}`, { replace: true })
              }}
            >
              Voir la plongée
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
