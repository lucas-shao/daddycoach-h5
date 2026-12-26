import { Navigate, useLocation } from 'react-router-dom'
import { sanitizeReturnPath } from './safeRedirect'

export function ReportFallback() {
  const location = useLocation()
  return <Navigate to={sanitizeReturnPath(location.pathname)} replace />
}
