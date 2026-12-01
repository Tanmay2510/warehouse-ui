import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe, login as apiLogin, logout as apiLogout } from '../api/auth'
import { clearTokens, hasStoredSession, isApiError, onAuthFailure, REFRESH_STORAGE_KEY } from '../api/client'
import type { User } from '../api/types'
import { AuthContext, ME_QUERY_KEY, type AuthContextValue, type AuthStatus } from './AuthContext'

const SESSION_ENDED = 'Your session has ended. Please sign in again.'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [hasSession, setHasSession] = useState(hasStoredSession)
  const [notice, setNotice] = useState<string | null>(null)

  // The API reads the role from the database on every request. Refetching `me` on window focus
  // (when older than a minute) keeps the UI's copy close to it after an admin changes a role.
  const meQuery = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: ({ signal }) => getMe(signal),
    enabled: hasSession,
    staleTime: 60_000,
  })

  const endSession = useCallback(
    (message: string | null) => {
      setHasSession(false)
      setNotice(message)
      queryClient.clear()
    },
    [queryClient],
  )

  // The API client reports when a refresh token is rejected (expired, revoked, user deactivated).
  useEffect(() => onAuthFailure(() => endSession(SESSION_ENDED)), [endSession])

  // Keep tabs in step: signing out in one tab signs out all of them, and signing in picks up the new session.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== REFRESH_STORAGE_KEY) return
      if (event.newValue === null) {
        clearTokens()
        endSession(null)
      } else if (event.oldValue === null) {
        setHasSession(true)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [endSession])

  const login = useCallback(
    async (username: string, password: string): Promise<User> => {
      const user = await apiLogin(username, password)
      queryClient.setQueryData(ME_QUERY_KEY, user)
      setNotice(null)
      setHasSession(true)
      return user
    },
    [queryClient],
  )

  const logout = useCallback(() => {
    void apiLogout() // clears the tokens synchronously, then revokes in the background
    endSession(null)
  }, [endSession])

  const { data: user, error, isError, refetch } = meQuery
  const retry = useCallback(() => void refetch(), [refetch])

  let status: AuthStatus
  if (!hasSession) status = 'anonymous'
  else if (user) status = 'authenticated'
  else if (isError) status = isApiError(error) && error.status === 401 ? 'anonymous' : 'error'
  else status = 'loading'

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: status === 'authenticated' ? (user ?? null) : null,
      notice,
      error: status === 'error' ? error : null,
      login,
      logout,
      retry,
    }),
    [status, user, notice, error, login, logout, retry],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
