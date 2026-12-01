import { useMutation, useQueryClient } from '@tanstack/react-query'
import { loadPallet, unloadPallet } from '../../api/operations'
import { warehouseKeys } from '../../api/warehouse'

/**
 * Load and unload mutations. Whatever the outcome, the map is refetched straight away: on
 * success it shows the result, and after a failure (e.g. someone else filled the location) it
 * shows why. Mutations are never retried automatically, so a pallet can't be loaded twice.
 */
export function useLoadPallet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: loadPallet,
    onSettled: () => queryClient.invalidateQueries({ queryKey: warehouseKeys.all }),
  })
}

export function useUnloadPallet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: unloadPallet,
    onSettled: () => queryClient.invalidateQueries({ queryKey: warehouseKeys.all }),
  })
}
