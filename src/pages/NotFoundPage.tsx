import { Compass } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'

export default function NotFoundPage() {
  return (
    <div className="grid min-h-[70dvh] place-items-center">
      <EmptyState
        icon={<Compass className="size-7" />}
        title="Hors des sentiers balisés"
        description="Cette page n'existe pas (ou plus)."
        action={<ButtonLink to="/">Remonter à la surface</ButtonLink>}
      />
    </div>
  )
}
