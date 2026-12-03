/**
 * Logos au choix : chaque utilisateur choisit le sien dans Profil › Apparence.
 * Le choix est enregistré dans le compte (métadonnées Supabase Auth) et sur l'appareil,
 * puis appliqué partout : en-tête, écran de connexion, onglet du navigateur,
 * icône d'écran d'accueil (apple-touch-icon + manifest).
 */
import carnetBouteilles from '@/assets/logos/carnet-bouteilles.svg'
import passeport from '@/assets/logos/passeport.svg'
import carnetOuvert from '@/assets/logos/carnet-ouvert.svg'

export const LOGOS = [
  { id: 'bouteilles', label: 'Carnet & bouteilles', src: carnetBouteilles },
  { id: 'passeport', label: 'Passeport', src: passeport },
  { id: 'carnet', label: 'Carnet ouvert', src: carnetOuvert },
] as const

export type LogoId = (typeof LOGOS)[number]['id']

export const DEFAULT_LOGO: LogoId = 'bouteilles'

export function isLogoId(value: unknown): value is LogoId {
  return LOGOS.some((l) => l.id === value)
}

export function logoSrc(id: LogoId): string {
  return (LOGOS.find((l) => l.id === id) ?? LOGOS[0]).src
}

// --- Petit magasin partagé (lu par useSyncExternalStore) ----------------------

const STORAGE_KEY = 'carnet-logo'
const listeners = new Set<() => void>()

function readStored(): LogoId {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return isLogoId(v) ? v : DEFAULT_LOGO
  } catch {
    return DEFAULT_LOGO
  }
}

let current: LogoId = typeof window === 'undefined' ? DEFAULT_LOGO : readStored()

export function getLogo(): LogoId {
  return current
}

export function subscribeLogo(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Change le logo affiché (et le mémorise sur l'appareil). */
export function setLogo(id: LogoId) {
  if (!isLogoId(id)) return
  current = id
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    /* stockage indisponible : le choix reste valable pour cette visite */
  }
  applyHeadIcons(id)
  listeners.forEach((cb) => cb())
}

/** Met à jour l'icône de l'onglet, l'icône iPhone et le manifest (icône Android). */
export function applyHeadIcons(id: LogoId) {
  if (typeof document === 'undefined') return
  const base = import.meta.env.BASE_URL
  const set = (rel: string, href: string, type?: string) => {
    let link = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
    if (!link) {
      link = document.createElement('link')
      link.rel = rel
      document.head.appendChild(link)
    }
    if (type) link.type = type
    if (link.getAttribute('href') !== href) link.href = href
  }
  set('icon', logoSrc(id), 'image/svg+xml')
  set('apple-touch-icon', `${base}icons/${id}-180.png`)
  set('manifest', `${base}${id === DEFAULT_LOGO ? 'manifest.webmanifest' : `manifest-${id}.webmanifest`}`)
}
