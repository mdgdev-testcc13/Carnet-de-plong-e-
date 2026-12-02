import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { AppLayout } from '@/components/layout/AppLayout'
import { FullPageSpinner } from '@/components/ui/Feedback'

// Découpage du code par page : chargement plus rapide sur mobile
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'))
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const LogbookPage = lazy(() => import('@/pages/LogbookPage'))
const DiveDetailPage = lazy(() => import('@/pages/DiveDetailPage'))
const DiveFormPage = lazy(() => import('@/pages/DiveFormPage'))
const PassportPage = lazy(() => import('@/pages/PassportPage'))
const DocumentsPage = lazy(() => import('@/pages/DocumentsPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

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
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="/signup" element={<PublicOnly><SignupPage /></PublicOnly>} />
        <Route path="/forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<DashboardPage />} />
          <Route path="dives" element={<LogbookPage />} />
          <Route path="dives/new" element={<DiveFormPage />} />
          <Route path="dives/:id" element={<DiveDetailPage />} />
          <Route path="dives/:id/edit" element={<DiveFormPage />} />
          <Route path="passport" element={<PassportPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
