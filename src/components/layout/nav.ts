import type { LucideIcon } from 'lucide-react'
import { ChartColumn, BookOpen, Fish, FolderLock, House, Map, Stamp, UserRound } from 'lucide-react'

export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Barre du bas (mobile) : 4 onglets + bouton central */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Accueil', icon: House, end: true },
  { to: '/dives', label: 'Carnet', icon: BookOpen, end: true },
  { to: '/passport', label: 'Passeport', icon: Stamp },
  { to: '/documents', label: 'Documents', icon: FolderLock },
  { to: '/profile', label: 'Profil', icon: UserRound },
]

/** Barre latérale (ordinateur) : toutes les sections */
export const SIDEBAR_ITEMS: NavItem[] = [
  { to: '/', label: 'Accueil', icon: House, end: true },
  { to: '/dives', label: 'Carnet', icon: BookOpen, end: true },
  { to: '/map', label: 'Carte des sites', icon: Map },
  { to: '/passport', label: 'Passeport', icon: Stamp },
  { to: '/aquarium', label: 'Aquarium', icon: Fish },
  { to: '/stats', label: 'Statistiques', icon: ChartColumn },
  { to: '/documents', label: 'Documents', icon: FolderLock },
  { to: '/profile', label: 'Profil', icon: UserRound },
]
