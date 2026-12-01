import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { dashboardKeys } from '../../api/dashboard'
import { loadPallet, unloadPallet } from '../../api/operations'
import { warehouseKeys } from '../../api/warehouse'

/** Everything a stock operation can change: the map, location details and dashboard figures. */
function refreshStock(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: warehouseKeys.all }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
  ])
}

/**
 * Load and unload mutations. Whatever the outcome, stock queries are refetched straight away:
 * on success they show the result, and after a failure (e.g. someone else filled the location)
 * they show why. Mutations are never retried automatically, so a pallet can't be loaded twice.
 */
export function useLoadPallet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: loadPallet,
    onSettled: () => refreshStock(queryClient),
  })
}

export function useUnloadPallet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: unloadPallet,
    onSettled: () => refreshStock(queryClient),
  })
}
