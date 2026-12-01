import { apiRequest } from './client'
import type { PalletDetail } from './warehouse'

// Shapes from docs/API.md ("Operations"). Technician and admin only; the API returns 403 otherwise.

export interface LoadInput {
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  location: string
}

export interface UnloadInput {
  location: string
  /** The pallet the user saw there. The API refuses (409 stale_state) if a different one is there now. */
  pallet_id: number
}

export interface Movement {
  id: number
  kind: 'LOAD' | 'UNLOAD'
  occurred_at: string
  location: string
  pallet_id: number
  pallet_number: string
  product_name: string
  quantity: number
  performed_by: string | null
}

export interface OperationResult {
  pallet: PalletDetail
  movement: Movement
  summary: unknown
}

/** 409 codes after which the map is out of date and should be refetched. */
export const STATE_CONFLICT_CODES = new Set([
  'location_occupied',
  'location_empty',
  'stale_state',
  'duplicate_pallet',
  'duplicate_barcode',
  'concurrent_update',
])

export function loadPallet(input: LoadInput): Promise<OperationResult> {
  return apiRequest<OperationResult>('/api/operations/load/', { method: 'POST', body: input })
}

export function unloadPallet(input: UnloadInput): Promise<OperationResult> {
  return apiRequest<OperationResult>('/api/operations/unload/', { method: 'POST', body: input })
}
