import type { LucideIcon } from 'lucide-react'
import { BookOpen, FolderLock, House, Stamp, UserRound } from 'lucide-react'

export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean }

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Accueil', icon: House, end: true },
  { to: '/dives', label: 'Carnet', icon: BookOpen },
  { to: '/passport', label: 'Passeport', icon: Stamp },
  { to: '/documents', label: 'Documents', icon: FolderLock },
  { to: '/profile', label: 'Profil', icon: UserRound },
]
