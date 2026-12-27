import { lazy, Suspense } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { queryClient } from './queryClient'
import { SessionGuard } from './SessionGuard'
import { LoginPage } from '../features/auth/LoginPage'
import { ReportPage } from '../features/report/ReportPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { WeekPlanPage } from '../features/week/WeekPlanPage'
import { isLearningEnabled } from './featureFlags'
import { ReportFallback } from './ReportFallback'

const MathDetailPage = lazy(() =>
  import('../features/math/MathDetailPage').then((mod) => ({ default: mod.MathDetailPage })),
)
const EnglishDetailPage = lazy(() =>
  import('../features/english/EnglishDetailPage').then((mod) => ({ default: mod.EnglishDetailPage })),
)

function LearningDetailFallback() {
  return (
    <main style={{ padding: 24, color: 'var(--muted)' }} aria-live="polite">
      正在加载详情…
    </main>
  )
}

function GuardedLayout() {
  return (
    <SessionGuard>
      <Outlet />
    </SessionGuard>
  )
}

export function AppRoutes() {
  const learningEnabled = isLearningEnabled()
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<GuardedLayout />}>
        <Route path="/report" element={<ReportPage />} />
        <Route path="/report/:date/week" element={<WeekPlanPage />} />
        {learningEnabled ? (
          <>
            <Route
              path="/report/:date/math/:id"
              element={
                <Suspense fallback={<LearningDetailFallback />}>
                  <MathDetailPage />
                </Suspense>
              }
            />
            <Route
              path="/report/:date/english/:id"
              element={
                <Suspense fallback={<LearningDetailFallback />}>
                  <EnglishDetailPage />
                </Suspense>
              }
            />
          </>
        ) : null}
        <Route path="/report/:date" element={<ReportPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="/" element={<Navigate to="/report" replace />} />
      <Route path="*" element={<ReportFallback />} />
    </Routes>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
