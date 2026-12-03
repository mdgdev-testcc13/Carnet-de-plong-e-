/**
 * Thème clair / sombre / automatique (réglage du téléphone).
 * Mémorisé sur l'appareil et dans le compte (suit l'utilisateur sur ses appareils).
 */
export type ThemeChoice = 'light' | 'dark' | 'auto'

const STORAGE_KEY = 'carnet-theme'
const listeners = new Set<() => void>()

export const isThemeChoice = (v: unknown): v is ThemeChoice => v === 'light' || v === 'dark' || v === 'auto'

function readStored(): ThemeChoice {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return isThemeChoice(v) ? v : 'auto'
  } catch {
    return 'auto'
  }
}

let current: ThemeChoice = typeof window === 'undefined' ? 'auto' : readStored()
let media: MediaQueryList | null = null

export function getTheme(): ThemeChoice {
  return current
}

export function subscribeTheme(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function isDarkActive(choice: ThemeChoice = current): boolean {
  if (choice === 'dark') return true
  if (choice === 'light') return false
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

/** Applique le thème au document (classe « dark », barre d'état du téléphone). */
export function applyTheme(choice: ThemeChoice = current) {
  if (typeof document === 'undefined') return
  const dark = isDarkActive(choice)
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = dark ? '#06101d' : '#0b1c36'

  // En mode automatique, suit le changement de réglage du téléphone en direct
  if (!media && typeof window !== 'undefined' && window.matchMedia) {
    media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener?.('change', () => {
      if (current === 'auto') applyTheme('auto')
    })
  }
}

export function setTheme(choice: ThemeChoice) {
  if (!isThemeChoice(choice)) return
  current = choice
  try {
    localStorage.setItem(STORAGE_KEY, choice)
  } catch {
    /* stockage indisponible : valable pour cette visite */
  }
  applyTheme(choice)
  listeners.forEach((cb) => cb())
}
