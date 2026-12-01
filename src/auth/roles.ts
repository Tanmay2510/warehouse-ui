import type { Role } from '../api/types'

// The API enforces every permission. These helpers only decide what the UI shows.

export const ALL_ROLES: readonly Role[] = ['ADMIN', 'AUDITOR', 'TECHNICIAN']

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin',
  AUDITOR: 'Auditor',
  TECHNICIAN: 'Technician',
}

export const STOCK_ROLES: readonly Role[] = ['ADMIN', 'TECHNICIAN']
export const DASHBOARD_ROLES: readonly Role[] = ['ADMIN', 'AUDITOR']
export const USER_ADMIN_ROLES: readonly Role[] = ['ADMIN']

export function hasRole(role: Role | undefined, allowed: readonly Role[]): boolean {
  return role !== undefined && allowed.includes(role)
}

export const canOperateStock = (role: Role | undefined) => hasRole(role, STOCK_ROLES)
export const canViewDashboard = (role: Role | undefined) => hasRole(role, DASHBOARD_ROLES)
export const canManageUsers = (role: Role | undefined) => hasRole(role, USER_ADMIN_ROLES)
