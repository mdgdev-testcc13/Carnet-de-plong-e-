import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { AppLayout } from '@/components/layout/AppLayout'
import { FullPageSpinner } from '@/components/ui/Feedback'
import { ErrorBoundary } from '@/components/ErrorBoundary'

import { pages } from './pageLoaders'

const LoginPage = lazy(pages.LoginPage)
const SignupPage = lazy(pages.SignupPage)
const ForgotPasswordPage = lazy(pages.ForgotPasswordPage)
const ResetPasswordPage = lazy(pages.ResetPasswordPage)
const DashboardPage = lazy(pages.DashboardPage)
const LogbookPage = lazy(pages.LogbookPage)
const DiveDetailPage = lazy(pages.DiveDetailPage)
const DiveFormPage = lazy(pages.DiveFormPage)
const PassportPage = lazy(pages.PassportPage)
const DocumentsPage = lazy(pages.DocumentsPage)
const ProfilePage = lazy(pages.ProfilePage)
const NotFoundPage = lazy(pages.NotFoundPage)
const MapPage = lazy(pages.MapPage)
const AquariumPage = lazy(pages.AquariumPage)
const StatsPage = lazy(pages.StatsPage)
const MorePage = lazy(pages.MorePage)
const EmergencyPage = lazy(pages.EmergencyPage)
const GearPage = lazy(pages.GearPage)
const TrainingPage = lazy(pages.TrainingPage)
const BuddiesPage = lazy(pages.BuddiesPage)
const ChecklistPage = lazy(pages.ChecklistPage)
const ImportPage = lazy(pages.ImportPage)
const NitroxPage = lazy(pages.NitroxPage)
const SitesPage = lazy(pages.SitesPage)
const AdminPage = lazy(pages.AdminPage)
// Page publique : le moniteur signe sans compte
const ValidatePage = lazy(pages.ValidatePage)

function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading, passwordRecovery } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageSpinner />
  if (passwordRecovery) return <Navigate to="/reset-password" replace />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <FullPageSpinner />
  if (session) return <Navigate to="/" replace />
  return children
}

export function AppRoutes() {
  return (
    <ErrorBoundary>
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="/signup" element={<PublicOnly><SignupPage /></PublicOnly>} />
        <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/validate/:token" element={<ValidatePage />} />

        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<DashboardPage />} />
          <Route path="dives" element={<LogbookPage />} />
          <Route path="dives/new" element={<DiveFormPage />} />
          <Route path="dives/:id" element={<DiveDetailPage />} />
          <Route path="dives/:id/edit" element={<DiveFormPage />} />
          <Route path="passport" element={<PassportPage />} />
          <Route path="map" element={<MapPage />} />
          <Route path="aquarium" element={<AquariumPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="more" element={<MorePage />} />
          <Route path="emergency" element={<EmergencyPage />} />
          <Route path="gear" element={<GearPage />} />
          <Route path="training" element={<TrainingPage />} />
          <Route path="buddies" element={<BuddiesPage />} />
          <Route path="checklist" element={<ChecklistPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="nitrox" element={<NitroxPage />} />
          <Route path="sites" element={<SitesPage />} />
          <Route path="admin" element={<AdminPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
    </ErrorBoundary>
  )
}
