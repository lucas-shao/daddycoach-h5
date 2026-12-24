import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { queryClient } from './queryClient'
import { SessionGuard } from './SessionGuard'
import { LoginPage } from '../features/auth/LoginPage'
import { ReportPage } from '../features/report/ReportPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { WeekPlanPage } from '../features/week/WeekPlanPage'
import { MathDetailPage } from '../features/math/MathDetailPage'
import { EnglishDetailPage } from '../features/english/EnglishDetailPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/report"
        element={
          <SessionGuard>
            <ReportPage />
          </SessionGuard>
        }
      />
      <Route
        path="/report/:date/week"
        element={
          <SessionGuard>
            <WeekPlanPage />
          </SessionGuard>
        }
      />
      <Route
        path="/report/:date/math/:id"
        element={
          <SessionGuard>
            <MathDetailPage />
          </SessionGuard>
        }
      />
      <Route
        path="/report/:date/english/:id"
        element={
          <SessionGuard>
            <EnglishDetailPage />
          </SessionGuard>
        }
      />
      <Route
        path="/report/:date"
        element={
          <SessionGuard>
            <ReportPage />
          </SessionGuard>
        }
      />
      <Route
        path="/settings"
        element={
          <SessionGuard>
            <SettingsPage />
          </SessionGuard>
        }
      />
      <Route path="/" element={<Navigate to="/report" replace />} />
      <Route path="*" element={<Navigate to="/report" replace />} />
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
