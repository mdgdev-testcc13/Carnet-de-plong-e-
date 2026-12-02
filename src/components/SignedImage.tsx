import { useState, type ImgHTMLAttributes } from 'react'
import { ImageOff } from 'lucide-react'
import { cn } from './ui/cn'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src: string | undefined }

/** Image avec fondu à l'affichage et repli propre en cas d'erreur. */
export function FadeImage({ src, className, alt = '', ...props }: Props) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className={cn('grid place-items-center bg-slate-100 text-slate-400', className)}>
        <ImageOff className="size-6" aria-hidden />
      </div>
    )
  }

  return (
    <div className={cn('relative overflow-hidden bg-slate-200/70', className)}>
      {src && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn('h-full w-full object-cover transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0')}
          {...props}
        />
      )}
    </div>
  )
}
