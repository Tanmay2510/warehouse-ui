import type { Role } from '../api/types'
import { ALL_ROLES, DASHBOARD_ROLES, USER_ADMIN_ROLES } from '../auth/roles'

export interface NavItem {
  path: string
  label: string
  roles: readonly Role[]
}

/** The single source for the nav and for each route's role check. */
export const NAV_ITEMS = {
  map: { path: '/map', label: 'Warehouse map', roles: ALL_ROLES },
  shuttle: { path: '/shuttle', label: 'Shuttle', roles: ALL_ROLES },
  dashboard: { path: '/dashboard', label: 'Dashboard', roles: DASHBOARD_ROLES },
  users: { path: '/users', label: 'Users', roles: USER_ADMIN_ROLES },
} satisfies Record<string, NavItem>

export const NAV_ORDER: readonly NavItem[] = [NAV_ITEMS.map, NAV_ITEMS.shuttle, NAV_ITEMS.dashboard, NAV_ITEMS.users]

export const HOME_PATH = NAV_ITEMS.map.path
