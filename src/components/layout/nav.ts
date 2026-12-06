import type { LucideIcon } from 'lucide-react'
import {
  Backpack,
  BookOpen,
  ChartColumn,
  Fish,
  FolderLock,
  GraduationCap,
  History,
  House,
  LayoutGrid,
  Map,
  MapPin,
  ShieldCheck,
  Siren,
  Stamp,
  UserRound,
  Users,
  Wind,
  Wrench,
} from 'lucide-react'

export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean; hint?: string }

/** Barre du bas (mobile) : 4 onglets + bouton central */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Accueil', icon: House, end: true },
  { to: '/dives', label: 'Carnet', icon: BookOpen, end: true },
  { to: '/passport', label: 'Passeport', icon: Stamp },
  { to: '/more', label: 'Plus', icon: LayoutGrid },
]

/** Toutes les sections, regroupées (page « Plus » et barre latérale) */
export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Mon carnet',
    items: [
      { to: '/map', label: 'Carte des sites', icon: Map, hint: 'Tous vos sites sur la carte' },
      { to: '/sites', label: 'Sites favoris', icon: MapPin, hint: 'Vos coins préférés et vos notes' },
      { to: '/stats', label: 'Statistiques', icon: ChartColumn, hint: 'Heures, profondeurs, consommation' },
      { to: '/aquarium', label: 'Aquarium', icon: Fish, hint: 'La faune observée' },
      { to: '/import', label: 'Mon historique', icon: History, hint: 'Ancien carnet, tableur, saisie rapide' },
    ],
  },
  {
    label: 'Sécurité & matériel',
    items: [
      { to: '/emergency', label: 'Urgence', icon: Siren, hint: 'Numéros, fiche médicale, hors ligne' },
      { to: '/gear', label: 'Matériel', icon: Wrench, hint: 'Révisions et rappels' },
      { to: '/checklist', label: 'Sac de plongée', icon: Backpack, hint: 'Ne rien oublier' },
      { to: '/nitrox', label: 'Calculs Nitrox', icon: Wind, hint: 'MOD, PpO2, meilleur mélange' },
    ],
  },
  {
    label: 'Progression',
    items: [
      { to: '/training', label: 'Formation', icon: GraduationCap, hint: 'Prérogatives et objectifs validés' },
      { to: '/buddies', label: 'Binômes', icon: Users, hint: 'Partager vos plongées' },
      { to: '/documents', label: 'Documents', icon: FolderLock, hint: 'Brevets, licence, certificat médical' },
      { to: '/profile', label: 'Profil', icon: UserRound, hint: 'Compte, apparence, export' },
    ],
  },
]

/** Barre latérale (ordinateur) */
export const SIDEBAR_MAIN: NavItem[] = [
  { to: '/', label: 'Accueil', icon: House, end: true },
  { to: '/dives', label: 'Carnet', icon: BookOpen, end: true },
  { to: '/passport', label: 'Passeport', icon: Stamp },
]

/** Section réservée à l'administrateur (affichée seulement si `is_app_admin()` est vrai) */
export const ADMIN_GROUP: { label: string; items: NavItem[] } = {
  label: 'Administration',
  items: [{ to: '/admin', label: 'Statistiques du site', icon: ShieldCheck, hint: 'Inscriptions, activité, espace utilisé' }],
}

/** Groupes du menu « Plus » et de la barre latérale, selon le rôle */
export function navGroups(isAdmin: boolean) {
  return isAdmin ? [...NAV_GROUPS, ADMIN_GROUP] : NAV_GROUPS
}
