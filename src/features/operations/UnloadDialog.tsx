import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { useState } from 'react'
import { errorMessage, isApiError } from '../../api/client'
import { STATE_CONFLICT_CODES } from '../../api/operations'
import type { PalletSummary } from '../../api/warehouse'
import { useNotify } from '../../notifications/NotifyContext'
import { useUnloadPallet } from './useOperations'

export interface UnloadTarget {
  location: string
  /** The pallet the user saw when they clicked Unload. */
  pallet: PalletSummary
}

interface Props {
  target: UnloadTarget | null
  onClose: () => void
}

/**
 * Confirms an unload: the shuttle brings the pallet back to A1 and it leaves stock. The request
 * names the pallet the user saw, so if someone else changed that location in the meantime the
 * API refuses rather than unloading the wrong pallet.
 */
export function UnloadDialog({ target, onClose }: Props) {
  const notify = useNotify()
  const mutation = useUnloadPallet()
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    if (mutation.isPending) return
    setError(null)
    mutation.reset()
    onClose()
  }

  const confirm = () => {
    if (!target || mutation.isPending) return
    setError(null)
    mutation.mutate(
      { location: target.location, pallet_id: target.pallet.id },
      {
        onSuccess: (result) => {
          notify(`Pallet ${result.pallet.pallet_number} unloaded from ${target.location}. It has left the warehouse via A1.`, 'success')
          mutation.reset()
          onClose()
        },
        onError: (err) => {
          if (isApiError(err) && STATE_CONFLICT_CODES.has(err.code)) {
            // The location changed under us. Nothing was unloaded; the map is refetching.
            notify(`Nothing was unloaded. ${err.detail}`, 'error')
            mutation.reset()
            onClose()
          } else {
            setError(errorMessage(err))
          }
        },
      },
    )
  }

  const pending = mutation.isPending

  return (
    <Dialog open={target !== null} onClose={close} aria-labelledby="unload-dialog-title" maxWidth="xs" fullWidth>
      <DialogTitle id="unload-dialog-title">Unload {target?.location}?</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} role="alert">
            {error}
          </Alert>
        )}
        {target && (
          <DialogContentText>
            The shuttle will return pallet <strong>{target.pallet.pallet_number}</strong> ({target.pallet.product_name},
            qty {target.pallet.quantity}) from {target.location} to A1, and it will leave warehouse stock.{' '}
            {target.location} will become free.
          </DialogContentText>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={close} disabled={pending}>
          Cancel
        </Button>
        <Button onClick={confirm} variant="contained" color="error" disabled={pending}>
          {pending ? 'Unloading…' : 'Unload pallet'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
