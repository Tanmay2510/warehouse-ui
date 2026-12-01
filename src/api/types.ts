// Shapes from docs/API.md.

export type Role = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN'

export interface User {
  id: number
  username: string
  first_name: string
  last_name: string
  role: Role
  is_active: boolean
  last_login: string | null
  date_joined: string
}

export interface TokenPair {
  access: string
  refresh: string
}

export interface LoginResponse extends TokenPair {
  user: User
}

/** Field name → messages, as in the API's `field_errors`. */
export type FieldErrors = Record<string, string[]>
