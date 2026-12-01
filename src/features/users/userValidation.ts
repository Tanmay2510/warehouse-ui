import { isApiError, errorMessage } from '../../api/client'

// Mirrors the API's rules (docs/API.md). The API also rejects passwords that are too common, all
// numeric or too similar to the username; those messages come back as field errors.

export const PASSWORD_MIN = 12
export const PASSWORD_MAX = 128
const USERNAME_RE = /^[\p{L}\p{N}_.@+-]+$/u

export function validateUsername(value: string): string | undefined {
  const v = value.trim()
  if (!v) return 'Enter a username.'
  if (v.length > 150) return 'At most 150 characters.'
  if (!USERNAME_RE.test(v)) return "Use letters, digits and @ . + - _ only."
  return undefined
}

export function validatePassword(password: string, confirm: string): { password?: string; confirm?: string } {
  const errors: { password?: string; confirm?: string } = {}
  if (!password) errors.password = 'Enter a password.'
  else if (password.length < PASSWORD_MIN) errors.password = `At least ${PASSWORD_MIN} characters.`
  else if (password.length > PASSWORD_MAX) errors.password = `At most ${PASSWORD_MAX} characters.`
  else if (/\s/.test(password)) errors.password = 'No spaces or other whitespace.'
  if (!errors.password && password !== confirm) errors.confirm = "The passwords don't match."
  return errors
}

export function validateName(value: string): string | undefined {
  return value.trim().length > 150 ? 'At most 150 characters.' : undefined
}

/** Random password that meets the rules: 20 characters from an unambiguous alphabet. */
export function generatePassword(length = 20): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_.!'
  const bytes = crypto.getRandomValues(new Uint32Array(length))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

/**
 * Split an API error into messages for known fields plus a general message. Unknown fields and
 * errors with no field errors (403, 409, network) become the general message.
 */
export function splitApiError<F extends string>(
  error: unknown,
  fields: readonly F[],
): { fieldErrors: Partial<Record<F, string>>; general: string | null } {
  if (!isApiError(error)) return { fieldErrors: {}, general: errorMessage(error) }
  const fieldErrors: Partial<Record<F, string>> = {}
  const leftovers: string[] = []
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if ((fields as readonly string[]).includes(field)) fieldErrors[field as F] = messages.join(' ')
    else leftovers.push(...messages)
  }
  const matched = Object.keys(fieldErrors).length > 0
  const general = leftovers.length > 0 ? leftovers.join(' ') : matched ? null : error.detail
  return { fieldErrors, general }
}
