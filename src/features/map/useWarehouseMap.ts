import { useQuery } from '@tanstack/react-query'
import { getLocation, getWarehouseMap, warehouseKeys } from '../../api/warehouse'

/**
 * Polled every 3 s, so changes from other sessions show within the brief's 5 s. Polling pauses
 * while the tab is hidden, and a refetch on focus catches up straight away.
 */
export const MAP_POLL_MS = 3000

export function useWarehouseMap() {
  return useQuery({
    queryKey: warehouseKeys.map(),
    queryFn: ({ signal }) => getWarehouseMap(signal),
    refetchInterval: MAP_POLL_MS,
    refetchIntervalInBackground: false,
  })
}

/** Full details for one location. Refetched when the polled map shows a different pallet there. */
export function useLocationDetail(code: string | null, palletId: number | null) {
  return useQuery({
    queryKey: warehouseKeys.location(code ?? '', palletId),
    queryFn: ({ signal }) => getLocation(code!, signal),
    enabled: code !== null,
    staleTime: 30_000,
  })
}
