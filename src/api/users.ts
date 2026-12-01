import { apiRequest } from './client'
import type { Role, User } from './types'

// Admin only (docs/API.md "Users"). The API also protects admin accounts: their role can't be
// changed, they can't be deactivated, and an admin can reset only their own password.

export type AssignableRole = Exclude<Role, 'ADMIN'>
export const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['TECHNICIAN', 'AUDITOR']

export interface CreateUserInput {
  username: string
  password: string
  role: AssignableRole
  first_name?: string
  last_name?: string
}

export interface UpdateUserInput {
  role?: AssignableRole
  first_name?: string
  last_name?: string
}

export const userKeys = { list: ['users'] as const }

export function listUsers(signal?: AbortSignal) {
  return apiRequest<User[]>('/api/users/', { signal })
}

export function createUser(input: CreateUserInput) {
  return apiRequest<User>('/api/users/', { method: 'POST', body: input })
}

export function updateUser(id: number, input: UpdateUserInput) {
  return apiRequest<User>(`/api/users/${id}/`, { method: 'PATCH', body: input })
}

export function setUserPassword(id: number, password: string) {
  return apiRequest<void>(`/api/users/${id}/set-password/`, { method: 'POST', body: { password } })
}

export function setUserActive(id: number, active: boolean) {
  return apiRequest<User>(`/api/users/${id}/${active ? 'reactivate' : 'deactivate'}/`, { method: 'POST', body: {} })
}
