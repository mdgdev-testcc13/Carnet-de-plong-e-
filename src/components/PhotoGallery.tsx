import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react'
import type { DivePhoto } from '@/lib/types'
import { FadeImage } from './SignedImage'
import { cn } from './ui/cn'

type Props = {
  photos: DivePhoto[]
  urls: Record<string, string> | undefined
  className?: string
}

/** Grille de photos + visionneuse plein écran (glisser, flèches clavier). */
export function PhotoGallery({ photos, urls, className }: Props) {
  const [index, setIndex] = useState<number | null>(null)

  return (
    <>
      <div className={cn('grid grid-cols-3 gap-1.5 sm:grid-cols-4', className)}>
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setIndex(i)}
            className={cn(
              'overflow-hidden rounded-2xl transition active:scale-[0.98]',
              photos.length >= 3 && i === 0 && 'col-span-2 row-span-2',
            )}
            aria-label={`Agrandir la photo ${i + 1}`}
          >
            <FadeImage src={urls?.[photo.storage_path]} alt={photo.caption ?? ''} className="aspect-square h-full w-full" />
          </button>
        ))}
      </div>
      {index !== null && (
        <Lightbox photos={photos} urls={urls} index={index} onIndexChange={setIndex} onClose={() => setIndex(null)} />
      )}
    </>
  )
}

type LightboxProps = {
  photos: DivePhoto[]
  urls: Record<string, string> | undefined
  index: number
  onIndexChange: (i: number) => void
  onClose: () => void
}

function Lightbox({ photos, urls, index, onIndexChange, onClose }: LightboxProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const touchX = useRef<number | null>(null)
  const photo = photos[index]!
  const url = urls?.[photo.storage_path]
  const go = (delta: number) => onIndexChange((index + delta + photos.length) % photos.length)

  useEffect(() => {
    ref.current?.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0 text-white"
      aria-label="Visionneuse de photos"
    >
      <div
        className="relative flex h-full w-full items-center justify-center"
        onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchX.current
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
          touchX.current = null
        }}
      >
        {url && <img src={url} alt={photo.caption ?? ''} className="max-h-full max-w-full object-contain" />}

        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold tabular-nums backdrop-blur">
            {index + 1} / {photos.length}
          </span>
          <div className="flex gap-2">
            {url && (
              <a
                href={url}
                download
                target="_blank"
                rel="noreferrer"
                className="grid size-11 place-items-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20"
                aria-label="Ouvrir l'original"
              >
                <Download className="size-5" />
              </a>
            )}
            <button
              type="button"
              autoFocus
              onClick={onClose}
              className="grid size-11 place-items-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20"
              aria-label="Fermer"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-3 hidden size-12 place-items-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20 sm:grid"
              aria-label="Photo précédente"
            >
              <ChevronLeft className="size-6" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-3 hidden size-12 place-items-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20 sm:grid"
              aria-label="Photo suivante"
            >
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
        {photo.caption && (
          <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-sm">
            {photo.caption}
          </p>
        )}
      </div>
    </dialog>
  )
}
