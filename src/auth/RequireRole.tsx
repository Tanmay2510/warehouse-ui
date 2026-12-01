import { Outlet } from 'react-router-dom'
import type { Role } from '../api/types'
import ForbiddenPage from '../pages/ForbiddenPage'
import { hasRole } from './roles'
import { useCurrentUser } from './useAuth'

/**
 * Hides a page from roles that can't use it. This is a convenience only: the API returns 403
 * for those roles anyway.
 */
export function RequireRole({ roles }: { roles: readonly Role[] }) {
  const user = useCurrentUser()
  return hasRole(user.role, roles) ? <Outlet /> : <ForbiddenPage />
}
