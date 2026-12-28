import { lazy, Suspense } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom'
import { queryClient } from './queryClient'
import { SessionGuard } from './SessionGuard'
import { HomePage } from '../features/home/HomePage'
import { isLearningEnabled } from './featureFlags'
import { DocumentMeta } from './DocumentMeta'
import { ReportFallback } from './ReportFallback'

const LoginPage = lazy(() =>
  import('../features/auth/LoginPage').then((mod) => ({ default: mod.LoginPage })),
)
const ReportPage = lazy(() =>
  import('../features/report/ReportPage').then((mod) => ({ default: mod.ReportPage })),
)
const SettingsPage = lazy(() =>
  import('../features/settings/SettingsPage').then((mod) => ({ default: mod.SettingsPage })),
)
const WeekPlanPage = lazy(() =>
  import('../features/week/WeekPlanPage').then((mod) => ({ default: mod.WeekPlanPage })),
)
const MathDetailPage = lazy(() =>
  import('../features/math/MathDetailPage').then((mod) => ({ default: mod.MathDetailPage })),
)
const EnglishDetailPage = lazy(() =>
  import('../features/english/EnglishDetailPage').then((mod) => ({ default: mod.EnglishDetailPage })),
)

function RouteFallback() {
  return (
    <main style={{ padding: 24, color: 'var(--muted)' }} aria-live="polite">
      正在加载…
    </main>
  )
}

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
    <>
      <DocumentMeta />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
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
          <Route path="*" element={<ReportFallback />} />
        </Routes>
      </Suspense>
    </>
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
