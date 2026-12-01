import { createContext } from 'react'
import type { User } from '../api/types'

/**
 * - `loading`: a stored session is being checked.
 * - `authenticated`: the user is known.
 * - `anonymous`: the user must sign in.
 * - `error`: the server could not be reached while checking a stored session.
 */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error'

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  /** Why the user was signed out, if it wasn't their own choice. */
  notice: string | null
  /** The error that put status into `error`. */
  error: unknown
  login: (username: string, password: string) => Promise<User>
  logout: () => void
  retry: () => void
}

export const ME_QUERY_KEY = ['auth', 'me'] as const

export const AuthContext =createContext<AuthContextValue | null>(null)
