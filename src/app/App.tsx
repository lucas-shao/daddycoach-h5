import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { queryClient } from './queryClient'
import { SessionGuard } from './SessionGuard'
import { LoginPage } from '../features/auth/LoginPage'
import { ReportPage } from '../features/report/ReportPage'
import { SettingsPage } from '../features/settings/SettingsPage'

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
