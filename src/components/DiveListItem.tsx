import { Link } from 'react-router'
import { ArrowDown, Camera, ChevronRight, Clock, Repeat } from 'lucide-react'
import { formatDepth, formatDuration, formatShortDate, formatTime } from '@/lib/format'
import type { DiveEntry } from '@/lib/types'
import { FadeImage } from './SignedImage'
import { cn } from './ui/cn'
import { StarRatingView } from './StarRating'

type Props = {
  dive: DiveEntry
  coverUrl?: string
  className?: string
  /** Plongée successive (moins de 12 h après la précédente) */
  successive?: boolean
}

export function DiveListItem({ dive, coverUrl, className, successive }: Props) {
  return (
    <Link
      to={`/dives/${dive.id}`}
      className={cn(
        'group flex items-center gap-3.5 rounded-3xl p-2.5 pr-3 transition hover:bg-white hover:shadow-card active:scale-[0.99]',
        className,
      )}
    >
      <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl">
        {dive.cover_path ? (
          <FadeImage src={coverUrl} className="h-full w-full" />
        ) : (
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-ocean-600 to-ocean-950 text-white">
            <div className="text-center leading-none">
              <span className="block text-[10px] font-semibold tracking-wider text-ocean-200 uppercase">N°</span>
              <span className="text-xl font-extrabold tabular-nums">{dive.dive_number}</span>
            </div>
          </div>
        )}
        {dive.cover_path && (
          <span className="absolute bottom-1 left-1 rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums backdrop-blur">
            #{dive.dive_number}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-bold text-slate-900">{dive.site_name}</p>
        <p className="truncate text-[13px] text-slate-500">
          {formatShortDate(dive.started_at)} · {formatTime(dive.started_at)}
          {dive.location ? ` · ${dive.location}` : ''}
        </p>
        <div className="mt-1.5 flex items-center gap-3 text-[13px] font-semibold text-slate-700 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <ArrowDown className="size-3.5 text-ocean-500" aria-hidden />
            {formatDepth(dive.max_depth_m)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5 text-teal-500" aria-hidden />
            {formatDuration(dive.duration_min)}
          </span>
          {successive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ocean-50 px-1.5 py-0.5 text-[11px] font-bold text-ocean-700" title="Plongée successive (moins de 12 h après la précédente)">
              <Repeat className="size-3" aria-hidden />
              Succ.
            </span>
          )}
          <StarRatingView value={dive.rating} className="max-sm:hidden" />
          {dive.photo_count > 0 && (
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Camera className="size-3.5" aria-hidden />
              {dive.photo_count}
            </span>
          )}
        </div>
      </div>
      <ChevronRight className="size-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" aria-hidden />
    </Link>
  )
}
