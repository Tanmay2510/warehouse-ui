/**
 * Fetch wrapper for the warehouse API.
 *
 * - The access token lives only in memory. The refresh token is in localStorage so a reload or a
 *   new tab stays signed in.
 * - On a 401 the client refreshes once and retries the request. Refresh tokens rotate (the old
 *   one stops working), so only one refresh runs at a time: one shared promise per tab, plus a
 *   Web Lock across tabs where the browser supports it.
 * - Every failure is thrown as an ApiError parsed from the API's {code, detail, field_errors}.
 * - If the session can't be renewed, the tokens are cleared and auth-failure listeners are told.
 */
import { API_BASE_URL } from '../config'
import type { FieldErrors, TokenPair } from './types'

export const REFRESH_STORAGE_KEY = 'warehouse.refreshToken'
const REFRESH_LOCK = 'warehouse.refresh'

export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number
  readonly code: string
  readonly fieldErrors: FieldErrors

  constructor(status: number, code: string, detail: string, fieldErrors: FieldErrors = {}) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }

  get detail(): string {
    return this.message
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

/** A message suitable for showing to the user, for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}

// ---------------------------------------------------------------------------------------------
// Token storage

let accessToken: string | null = null

function readRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeRefreshToken(token: string | null): void {
  try {
    if (token === null) localStorage.removeItem(REFRESH_STORAGE_KEY)
    else localStorage.setItem(REFRESH_STORAGE_KEY, token)
  } catch {
    // Storage blocked (e.g. private mode): the session then lasts only as long as this page.
  }
}

export function setTokens(tokens: TokenPair): void {
  accessToken = tokens.access
  writeRefreshToken(tokens.refresh)
}

/** Forget both tokens. Returns the refresh token that was stored, so it can be revoked. */
export function clearTokens(): string | null {
  const refresh = readRefreshToken()
  accessToken = null
  writeRefreshToken(null)
  return refresh
}

export function hasStoredSession(): boolean {
  return readRefreshToken() !== null
}

// ---------------------------------------------------------------------------------------------
// Auth-failure notification

const authFailureListeners = new Set<() => void>()

/** Called when the session can't be renewed and the user must sign in again. Returns an unsubscribe function. */
export function onAuthFailure(listener: () => void): () => void {
  authFailureListeners.add(listener)
  return () => {
    authFailureListeners.delete(listener)
  }
}

function failAuth(): void {
  clearTokens()
  authFailureListeners.forEach((listener) => listener())
}

// ---------------------------------------------------------------------------------------------
// Errors

function isFieldErrors(value: unknown): value is FieldErrors {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((messages) => Array.isArray(messages))
  )
}

function fallbackMessage(status: number): string {
  if (status === 401) return 'Your session has ended. Please sign in again.'
  if (status === 403) return "You don't have permission to do that."
  if (status === 404) return 'Not found.'
  if (status === 429) return 'Too many attempts. Please wait a moment and try again.'
  if (status >= 500) return 'The server had a problem. Please try again.'
  return `Request failed (HTTP ${status}).`
}

async function parseError(response: Response): Promise<ApiError> {
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    // Not JSON (e.g. a proxy error page). Fall back to a generic message.
  }
  if (typeof body === 'object' && body !== null) {
    const { code, detail, field_errors: fieldErrors } = body as Record<string, unknown>
    return new ApiError(
      response.status,
      typeof code === 'string' ? code : `http_${response.status}`,
      typeof detail === 'string' && detail ? detail : fallbackMessage(response.status),
      isFieldErrors(fieldErrors) ? fieldErrors : {},
    )
  }
  return new ApiError(response.status, `http_${response.status}`, fallbackMessage(response.status))
}

const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again. (The hosted API can take up to a minute to wake up.)"

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_BASE_URL}${path}`, init)
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new ApiError(0, 'network_error', NETWORK_ERROR_MESSAGE)
  }
}

// ---------------------------------------------------------------------------------------------
// Refresh

let refreshInFlight: Promise<void> | null = null

async function runRefresh(isRetry: boolean): Promise<void> {
  const token = readRefreshToken()
  if (!token) throw new ApiError(401, 'not_authenticated', fallbackMessage(401))

  const response = await send('/api/auth/refresh/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ refresh: token }),
  })
  if (response.ok) {
    setTokens((await response.json()) as TokenPair)
    return
  }
  if (response.status === 401 || response.status === 400) {
    // Another tab may have rotated the token while this request was in flight (browsers without
    // Web Locks). If storage now holds a newer token, try once more with it.
    const latest = readRefreshToken()
    if (!isRetry && latest && latest !== token) return runRefresh(true)
    throw new ApiError(401, 'session_expired', fallbackMessage(401))
  }
  throw await parseError(response)
}

/** Get a new access token. Concurrent callers share one request. */
function refreshAccessToken(): Promise<void> {
  if (!refreshInFlight) {
    const task = () => runRefresh(false)
    const locked = typeof navigator !== 'undefined' && 'locks' in navigator
    refreshInFlight = (locked ? navigator.locks.request(REFRESH_LOCK, task) : task()).finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

/** Refresh, and end the session if the refresh token is no longer accepted. Network errors pass through. */
async function refreshOrFail(): Promise<void> {
  try {
    await refreshAccessToken()
  } catch (error) {
    if (isApiError(error) && error.status === 401) failAuth()
    throw error
  }
}

// ---------------------------------------------------------------------------------------------
// Requests

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  /** Send the access token, and refresh it on a 401 (default true). */
  auth?: boolean
  signal?: AbortSignal
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options

  const buildInit = (): RequestInit => {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`
    return { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal }
  }

  // After a reload only the refresh token survives, so get an access token first.
  if (auth && !accessToken && hasStoredSession()) await refreshOrFail()

  let response = await send(path, buildInit())
  if (response.status === 401 && auth && hasStoredSession()) {
    await refreshOrFail()
    response = await send(path, buildInit())
  }

  if (!response.ok) {
    const error = await parseError(response)
    if (auth && response.status === 401) failAuth()
    throw error
  }

  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}
