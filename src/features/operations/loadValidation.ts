import type { LoadInput } from '../../api/operations'

/**
 * Client-side checks that mirror the API's rules (docs/API.md), so most mistakes are caught
 * before a request. The API still validates everything: its field errors are shown on the same
 * fields.
 */

export const MAX_QUANTITY = 100_000

export interface LoadForm {
  pallet_number: string
  barcode: string
  product_name: string
  quantity: string
  location: string
}

export type LoadField = keyof LoadForm
export type LoadErrors = Partial<Record<LoadField, string>>

export const EMPTY_LOAD_FORM: LoadForm = {
  pallet_number: '',
  barcode: '',
  product_name: '',
  quantity: '',
  location: '',
}

const PALLET_NUMBER_RE = /^[A-Z0-9][A-Z0-9._-]*$/
const BARCODE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const CONTROL_CHARS_RE = /\p{Cc}/u
const CHARSET_HINT = "Use letters, digits, '.', '_' or '-', starting with a letter or digit."

export function normalizeLoadForm(form: LoadForm) {
  return {
    pallet_number: form.pallet_number.trim().toUpperCase(),
    barcode: form.barcode.trim(),
    product_name: form.product_name.split(/\s+/).filter(Boolean).join(' '),
    quantity: form.quantity.trim(),
    location: form.location.trim().toUpperCase(),
  }
}

/** Returns field errors, or the normalized request body when there are none. */
export function validateLoad(
  form: LoadForm,
  freeLocations: ReadonlySet<string>,
): { errors: LoadErrors; input: LoadInput | null } {
  const v = normalizeLoadForm(form)
  const errors: LoadErrors = {}

  if (!v.pallet_number) errors.pallet_number = 'Enter the pallet number.'
  else if (v.pallet_number.length > 32) errors.pallet_number = 'At most 32 characters.'
  else if (!PALLET_NUMBER_RE.test(v.pallet_number)) errors.pallet_number = CHARSET_HINT

  if (!v.barcode) errors.barcode = 'Enter the barcode.'
  else if (v.barcode.length > 64) errors.barcode = 'At most 64 characters.'
  else if (!BARCODE_RE.test(v.barcode)) errors.barcode = CHARSET_HINT

  if (!v.product_name) errors.product_name = 'Enter the item or product name.'
  else if (v.product_name.length > 120) errors.product_name = 'At most 120 characters.'
  else if (CONTROL_CHARS_RE.test(v.product_name)) errors.product_name = 'Remove control characters.'

  const quantity = Number(v.quantity)
  if (!v.quantity) errors.quantity = 'Enter the quantity.'
  else if (!/^\d+$/.test(v.quantity) || !Number.isSafeInteger(quantity)) errors.quantity = 'Enter a whole number.'
  else if (quantity < 1 || quantity > MAX_QUANTITY) errors.quantity = `Enter a number from 1 to ${MAX_QUANTITY.toLocaleString()}.`

  if (!v.location) errors.location = 'Choose a destination.'
  else if (v.location === 'A1') errors.location = 'A1 is the transfer point. Choose a storage location.'
  else if (!freeLocations.has(v.location)) errors.location = `${v.location} is no longer free. Choose another location.`

  if (Object.keys(errors).length > 0) return { errors, input: null }
  return { errors, input: { ...v, quantity } }
}

/** Where a 409 code belongs in the form. Codes not listed here are shown as a general message. */
export const CONFLICT_FIELD: Record<string, LoadField> = {
  location_occupied: 'location',
  duplicate_pallet: 'pallet_number',
  duplicate_barcode: 'barcode',
}
