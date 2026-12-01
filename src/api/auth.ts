import { apiRequest, clearTokens, setTokens } from './client'
import type { LoginResponse, User } from './types'

export async function login(username: string, password: string): Promise<User> {
  const data = await apiRequest<LoginResponse>('/api/auth/token/', {
    method: 'POST',
    body: { username, password },
    auth: false,
  })
  setTokens(data)
  return data.user
}

/**
 * Clears the local session right away (before the first await), then asks the API to revoke the
 * refresh token. Revocation is best effort: a network failure must not keep the user signed in.
 */
export async function logout(): Promise<void> {
  const refresh = clearTokens()
  if (!refresh) return
  try {
    await apiRequest('/api/auth/logout/', { method: 'POST', body: { refresh }, auth: false })
  } catch {
    // Already signed out locally; the token expires on its own within 12 h.
  }
}

export function getMe(signal?: AbortSignal): Promise<User> {
  return apiRequest<User>('/api/auth/me/', { signal })
}
