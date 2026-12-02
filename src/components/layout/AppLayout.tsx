import { Suspense, useEffect } from 'react'
import { ErrorBoundary } from '../ErrorBoundary'
import { prefetchPages } from '@/pageLoaders'
import { Link, Outlet, useLocation } from 'react-router'
import { BottomNav } from './BottomNav'
import { Sidebar } from './Sidebar'
import { Logo } from '../Brand'
import { FullPageSpinner } from '../ui/Feedback'
import { useUser } from '@/hooks/useAuth'
import { useDisplayName } from '@/hooks/useProfile'
import { useRealtimeSync } from '@/hooks/useRealtimeSync'
import { useOutboxSync } from '@/hooks/useOutbox'
import { OfflineBanner } from '../OfflineBanner'
import { initials } from '@/lib/format'
import { cn } from '../ui/cn'

/** Pages de saisie : on masque la barre du bas pour laisser place au bouton Enregistrer. */
const FOCUS_ROUTES = [/^\/dives\/new$/, /^\/dives\/[^/]+\/edit$/]

export function AppLayout() {
  const user = useUser()
  const name = useDisplayName()
  const { pathname } = useLocation()
  const focus = FOCUS_ROUTES.some((r) => r.test(pathname))

  useRealtimeSync(user.id)
  useOutboxSync()

  // Une fois connecté, charge les autres pages pendant que le réseau est là (usage hors ligne)
  useEffect(() => {
    const id = setTimeout(prefetchPages, 2500)
    return () => clearTimeout(id)
  }, [])

  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-40">
          <OfflineBanner />
        </div>
        {/* En-tête mobile */}
        {!focus && (
          <header className="sticky top-0 z-30 flex items-center justify-between bg-foam/85 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 backdrop-blur-xl lg:hidden">
            <Link to="/" className="flex items-center gap-2.5" aria-label="Accueil">
              <Logo className="size-9" />
              <span className="text-[17px] font-extrabold tracking-tight text-slate-900">Carnet</span>
            </Link>
            <Link
              to="/profile"
              aria-label="Mon profil"
              className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-lagoon-400 to-ocean-600 text-sm font-bold text-white ring-4 ring-white"
            >
              {initials(name)}
            </Link>
          </header>
        )}

        <main
          className={cn(
            'mx-auto w-full max-w-5xl px-4 pt-3 sm:px-6 lg:px-10 lg:pt-10',
            focus ? 'pb-10 pt-[max(1rem,env(safe-area-inset-top))]' : 'pb-32 lg:pb-12',
          )}
        >
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<FullPageSpinner />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      {!focus && <BottomNav />}
    </div>
  )
}
