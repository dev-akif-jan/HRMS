import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { Layout } from './components/Layout'
import { ThemeSync } from './components/ThemeSync'
import { ProtectedRoute } from './components/ProtectedRoute'
import { ApprovalsPage } from './pages/ApprovalsPage'
import { CalendarPage } from './pages/CalendarPage'
import { DashboardPage } from './pages/Dashboard'
import { HolidaysPage } from './pages/HolidaysPage'
import { HrPage } from './pages/HrPage'
import { InventoryPage } from './pages/InventoryPage'
import { LeavePage } from './pages/LeavePage'
import { LoginPage } from './pages/Login'
import { PlatformPage } from './pages/PlatformPage'
import { SettingsPage } from './pages/SettingsPage'
import { useAuthStore } from './stores/authStore'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
})

function LoginGate() {
  const token = useAuthStore((s) => s.accessToken)
  if (token) return <Navigate to="/" replace />
  return <LoginPage />
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginGate />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/leave" element={<LeavePage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/approvals" element={<ApprovalsPage />} />
            <Route path="/holidays" element={<HolidaysPage />} />
            <Route path="/hr" element={<HrPage />} />
            <Route path="/platform" element={<PlatformPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
