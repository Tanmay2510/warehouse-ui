import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  dashboardKeys,
  getDashboardSummary,
  getMovements,
  getOccupancyHistory,
  getPallets,
  type PalletStatusFilter,
} from '../../api/dashboard'

// Dashboard figures refresh every 15 s (the map's 3 s rule is about the floor view, so the
// dashboard doesn't need to be that fresh). The window-focus refetch catches up on return.
const DASHBOARD_POLL_MS = 15_000

export const HISTORY_DAYS = 7

export function useDashboardSummary() {
  return useQuery({
    queryKey: dashboardKeys.summary(),
    queryFn: ({ signal }) => getDashboardSummary(signal),
    refetchInterval: DASHBOARD_POLL_MS,
  })
}

export function useOccupancyHistory() {
  return useQuery({
    queryKey: dashboardKeys.history(HISTORY_DAYS),
    queryFn: ({ signal }) => getOccupancyHistory(HISTORY_DAYS, signal),
    refetchInterval: DASHBOARD_POLL_MS,
  })
}

export function useRecentMovements(limit = 10) {
  return useQuery({
    queryKey: dashboardKeys.movements(limit),
    queryFn: ({ signal }) => getMovements(limit, signal),
    refetchInterval: DASHBOARD_POLL_MS,
  })
}

export function usePallets(status: PalletStatusFilter, q: string) {
  return useQuery({
    queryKey: dashboardKeys.pallets(status, q),
    queryFn: ({ signal }) => getPallets(status, q, signal),
    placeholderData: keepPreviousData, // keep the table steady while a new search loads
  })
}
