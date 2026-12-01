import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { errorMessage } from '../../api/client'
import type { User } from '../../api/types'
import { useNotify } from '../../notifications/NotifyContext'
import { useSetActive } from './useUsers'

/**
 * Remove or restore access. Users are deactivated, never deleted, so the stock history keeps
 * their names.
 */
export function AccessDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const notify = useNotify()
  const mutation = useSetActive()
  const deactivating = user.is_active

  const close = () => {
    if (!mutation.isPending) onClose()
  }

  const confirm = () =>
    mutation.mutate(
      { id: user.id, active: !deactivating },
      {
        onSuccess: (updated) => {
          notify(updated.is_active ? `${updated.username} can sign in again.` : `${updated.username} no longer has access.`)
          onClose()
        },
      },
    )

  return (
    <Dialog open onClose={close} fullWidth maxWidth="xs" aria-labelledby="access-dialog-title">
      <DialogTitle id="access-dialog-title">
        {deactivating ? `Remove access for ${user.username}?` : `Restore access for ${user.username}?`}
      </DialogTitle>
      <DialogContent>
        {mutation.isError && (
          <Alert severity="error" sx={{ mb: 2 }} role="alert">
            {errorMessage(mutation.error)}
          </Alert>
        )}
        <DialogContentText>
          {deactivating
            ? 'They will be signed out on their next request and can no longer sign in. Their account and history are kept, so you can restore access later.'
            : 'They will be able to sign in again with their existing password and role.'}
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={close} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button onClick={confirm} variant="contained" color={deactivating ? 'error' : 'primary'} disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : deactivating ? 'Remove access' : 'Restore access'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
