/**
 * Test configuration comes only from the environment. No credentials live in the repo; the
 * evaluator (or you, locally) supplies the EVAL_* values the API's seed_demo also reads.
 */

export type Role = 'admin' | 'auditor' | 'technician'

const DEFAULT_USERNAMES: Record<Role, string> = {
  admin: 'demo_admin',
  auditor: 'demo_auditor',
  technician: 'demo_technician',
}

export const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '')

export interface Credentials {
  username: string
  password: string
}

export function credentials(role: Role): Credentials {
  const key = role.toUpperCase()
  const username = process.env[`EVAL_${key}_USERNAME`] || DEFAULT_USERNAMES[role]
  const password = process.env[`EVAL_${key}_PASSWORD`]
  if (!password) {
    throw new Error(`EVAL_${key}_PASSWORD is not set. Export the demo passwords before running the tests (see e2e/README.md).`)
  }
  return { username, password }
}

/** Short id that is unique per run, for pallet numbers, barcodes and usernames. */
export function runId(prefix: string): string {
  const stamp = Date.now().toString(36).toUpperCase()
  const random = Math.floor(Math.random() * 36 ** 3).toString(36).toUpperCase().padStart(3, '0')
  return `${prefix}-${stamp}${random}`
}
