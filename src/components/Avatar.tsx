import { useState } from 'react'
import { useAvatarUrl } from '@/hooks/useAvatar'
import { useDisplayName } from '@/hooks/useProfile'
import { initials } from '@/lib/format'
import { cn } from './ui/cn'

/** Photo de profil, ou initiales sur fond dégradé à défaut. */
export function Avatar({ className, textClassName }: { className?: string; textClassName?: string }) {
  const name = useDisplayName()
  const { path, url } = useAvatarUrl()
  const [failed, setFailed] = useState<string | null>(null)
  const showPhoto = path && url && failed !== url

  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-lagoon-400 to-ocean-600 font-bold text-white',
        className,
      )}
    >
      {showPhoto ? (
        <img src={url} alt="" className="h-full w-full object-cover" onError={() => setFailed(url)} draggable={false} />
      ) : (
        <span className={textClassName}>{initials(name)}</span>
      )}
    </span>
  )
}
