/** Chargement à la demande des pages (découpage du code : démarrage plus rapide sur mobile). */
export const pages = {
  LoginPage: () => import('@/pages/auth/LoginPage'),
  SignupPage: () => import('@/pages/auth/SignupPage'),
  ForgotPasswordPage: () => import('@/pages/auth/ForgotPasswordPage'),
  ResetPasswordPage: () => import('@/pages/auth/ResetPasswordPage'),
  DashboardPage: () => import('@/pages/DashboardPage'),
  LogbookPage: () => import('@/pages/LogbookPage'),
  DiveDetailPage: () => import('@/pages/DiveDetailPage'),
  DiveFormPage: () => import('@/pages/DiveFormPage'),
  PassportPage: () => import('@/pages/PassportPage'),
  DocumentsPage: () => import('@/pages/DocumentsPage'),
  ProfilePage: () => import('@/pages/ProfilePage'),
  NotFoundPage: () => import('@/pages/NotFoundPage'),
  MapPage: () => import('@/pages/MapPage'),
  AquariumPage: () => import('@/pages/AquariumPage'),
  StatsPage: () => import('@/pages/StatsPage'),
  ValidatePage: () => import('@/pages/ValidatePage'),
  MorePage: () => import('@/pages/MorePage'),
  EmergencyPage: () => import('@/pages/EmergencyPage'),
  GearPage: () => import('@/pages/GearPage'),
  TrainingPage: () => import('@/pages/TrainingPage'),
  BuddiesPage: () => import('@/pages/BuddiesPage'),
  ChecklistPage: () => import('@/pages/ChecklistPage'),
  ImportPage: () => import('@/pages/ImportPage'),
  NitroxPage: () => import('@/pages/NitroxPage'),
  SitesPage: () => import('@/pages/SitesPage'),
  AdminPage: () => import('@/pages/AdminPage'),
}

/** Précharge toutes les pages en arrière-plan : elles restent disponibles hors ligne. */
export function prefetchPages() {
  for (const load of Object.values(pages)) void load().catch(() => undefined)
}

