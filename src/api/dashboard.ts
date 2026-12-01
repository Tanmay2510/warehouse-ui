import { apiRequest } from './client'
import type { Movement } from './operations'
import type { PalletDetail } from './warehouse'

// Shapes from docs/API.md ("Dashboard"). Auditor and admin only; technicians get 403.

export interface DashboardSummary {
  as_of: string
  storage_capacity: number
  occupied: number
  free: number
  occupancy_pct: number
  total_quantity: number
  distinct_products: number
  products: { product_name: string; pallets: number; quantity: number }[]
  longest_stored: {
    pallet_id: number
    pallet_number: string
    product_name: string
    location: string
    loaded_at: string
    days_in_stock: number
  }[]
  movements: {
    today: { loads: number; unloads: number }
    last_7_days: { loads: number; unloads: number }
  }
}

export interface HistoryPoint {
  date: string // YYYY-MM-DD, a UTC day
  occupied: number
  free: number
  loads: number
  unloads: number
  is_today: boolean
}

export interface OccupancyHistory {
  timezone: 'UTC'
  as_of: string
  days: number
  storage_capacity: number
  definition: string
  points: HistoryPoint[]
}

export interface Page<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export type PalletStatusFilter = 'in_stock' | 'unloaded' | 'all'

export const dashboardKeys = {
  all: ['dashboard'] as const,
  summary: () => [...dashboardKeys.all, 'summary'] as const,
  history: (days: number) => [...dashboardKeys.all, 'history', days] as const,
  movements: (limit: number) => [...dashboardKeys.all, 'movements', limit] as const,
  pallets: (status: PalletStatusFilter, q: string) => [...dashboardKeys.all, 'pallets', status, q] as const,
}

export function getDashboardSummary(signal?: AbortSignal) {
  return apiRequest<DashboardSummary>('/api/dashboard/summary/', { signal })
}

export function getOccupancyHistory(days: number, signal?: AbortSignal) {
  return apiRequest<OccupancyHistory>(`/api/dashboard/history/?days=${days}`, { signal })
}

export function getMovements(limit: number, signal?: AbortSignal) {
  return apiRequest<Page<Movement>>(`/api/movements/?limit=${limit}`, { signal })
}

export function getPallets(status: PalletStatusFilter, q: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ status, limit: '100' })
  if (q.trim()) params.set('q', q.trim())
  return apiRequest<Page<PalletDetail>>(`/api/pallets/?${params}`, { signal })
}
