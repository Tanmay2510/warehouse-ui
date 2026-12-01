import { apiRequest } from './client'

// Shapes from docs/API.md ("Warehouse").

export type LocationKind = 'TRANSFER' | 'STORAGE'

export interface PalletSummary {
  id: number
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  loaded_at: string
}

export interface PalletDetail {
  id: number
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  location: string | null
  status: 'IN_STOCK' | 'UNLOADED'
  loaded_at: string
  loaded_by: string | null
  unloaded_at: string | null
  unloaded_by: string | null
}

export interface MapLocation {
  code: string
  column: string
  row: number
  kind: LocationKind
  is_occupied: boolean
  pallet: PalletSummary | null
}

export interface LocationDetail extends Omit<MapLocation, 'pallet'> {
  pallet: PalletDetail | null
}

export interface WarehouseMap {
  as_of: string
  columns: string[]
  rows: number[]
  transfer_point: string
  storage_capacity: number
  occupied: number
  free: number
  locations: MapLocation[]
}

export const warehouseKeys = {
  all: ['warehouse'] as const,
  map: () => [...warehouseKeys.all, 'map'] as const,
  /** Includes the pallet id, so the detail refetches whenever the map shows a different pallet there. */
  location: (code: string, palletId: number | null) => [...warehouseKeys.all, 'location', code, palletId] as const,
}

export function getWarehouseMap(signal?: AbortSignal): Promise<WarehouseMap> {
  return apiRequest<WarehouseMap>('/api/warehouse/map/', { signal })
}

export function getLocation(code: string, signal?: AbortSignal): Promise<LocationDetail> {
  return apiRequest<LocationDetail>(`/api/locations/${encodeURIComponent(code)}/`, { signal })
}
