import { Navigate, Route, Routes } from 'react-router-dom'
import { HOME_PATH, NAV_ITEMS } from './app/navigation'
import { RequireAuth } from './auth/RequireAuth'
import { RequireRole } from './auth/RequireRole'
import { AppShell } from './layout/AppShell'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import MapPage from './pages/MapPage'
import NotFoundPage from './pages/NotFoundPage'
import ShuttlePage from './pages/ShuttlePage'
import UsersPage from './pages/UsersPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to={HOME_PATH} replace />} />
          <Route path={NAV_ITEMS.map.path} element={<MapPage />} />
          <Route path={NAV_ITEMS.shuttle.path} element={<ShuttlePage />} />
          <Route element={<RequireRole roles={NAV_ITEMS.dashboard.roles} />}>
            <Route path={NAV_ITEMS.dashboard.path} element={<DashboardPage />} />
          </Route>
          <Route element={<RequireRole roles={NAV_ITEMS.users.roles} />}>
            <Route path={NAV_ITEMS.users.path} element={<UsersPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
