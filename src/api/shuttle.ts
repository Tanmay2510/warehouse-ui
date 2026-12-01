import { apiRequest } from './client'

export type ShuttleStatus = 'IDLE' | 'BUSY' | 'CHARGING' | 'ERROR' | 'OFFLINE'

export interface Shuttle {
  identifier: string
  status: ShuttleStatus
  battery_pct: number
  updated_at: string
}

/** Statuses in which the API refuses load/unload (409 shuttle_unavailable). */
export const UNAVAILABLE_STATUSES: ReadonlySet<ShuttleStatus> = new Set(['CHARGING', 'ERROR', 'OFFLINE'])

export const shuttleKeys = { detail: ['shuttle'] as const }

export function getShuttle(signal?: AbortSignal): Promise<Shuttle> {
  return apiRequest<Shuttle>('/api/shuttle/', { signal })
}
