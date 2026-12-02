import { Component, type ReactNode } from 'react'
import { CloudOff, RotateCcw } from 'lucide-react'

type State = { error: Error | null }

const isChunkError = (e: Error) => /dynamically imported module|importing a module script failed|loading chunk|failed to fetch/i.test(e.message)

/** Filet de sécurité : page non disponible hors ligne, ou erreur inattendue. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error(error)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const offline = isChunkError(error) || !navigator.onLine
    return (
      <div className="grid min-h-[60dvh] place-items-center px-6 text-center">
        <div>
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-3xl bg-ocean-50 text-ocean-600">
            <CloudOff className="size-7" aria-hidden />
          </div>
          <h2 className="text-lg font-bold text-slate-900">{offline ? 'Page indisponible hors ligne' : 'Un souci est survenu'}</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-[15px] text-slate-500">
            {offline
              ? "Cette page n'a pas encore été chargée sur cet appareil. Reconnectez-vous puis réessayez."
              : 'Rechargez la page pour continuer. Vos données sont en sécurité.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-2xl bg-ocean-600 px-5 font-semibold text-white"
          >
            <RotateCcw className="size-4" aria-hidden /> Recharger
          </button>
        </div>
      </div>
    )
  }
}
