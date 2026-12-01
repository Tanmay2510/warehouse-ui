import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { useState, type FormEvent } from 'react'
import type { User } from '../../api/types'
import { useAuth } from '../../auth/useAuth'
import { useNotify } from '../../notifications/NotifyContext'
import { PasswordFields } from './PasswordFields'
import { useSetPassword } from './useUsers'
import { splitApiError, validatePassword } from './userValidation'

interface Props {
  user: User
  isSelf: boolean
  onClose: () => void
}

/**
 * Set a new password. The API ends all of that user's sessions (refresh tokens revoked). For
 * your own account that includes this one, so you're signed out straight away rather than
 * being surprised up to 15 minutes later.
 */
export function SetPasswordDialog({ user, isSelf, onClose }: Props) {
  const notify = useNotify()
  const { logout } = useAuth()
  const mutation = useSetPassword()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState<string | undefined>()
  const [general, setGeneral] = useState<string | null>(null)

  const clientErrors = validatePassword(password, confirm)
  const errors = {
    password: serverError ?? (submitted ? clientErrors.password : undefined),
    confirm: submitted ? clientErrors.confirm : undefined,
  }

  const close = () => {
    if (!mutation.isPending) onClose()
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setGeneral(null)
    if (clientErrors.password || clientErrors.confirm || mutation.isPending) return
    mutation.mutate(
      { id: user.id, password },
      {
        onSuccess: () => {
          if (isSelf) {
            notify('Password changed. Please sign in with your new password.', 'info')
            logout()
          } else {
            notify(`Password reset for ${user.username}. Any sessions they had were signed out.`)
            onClose()
          }
        },
        onError: (error) => {
          const { fieldErrors, general } = splitApiError(error, ['password'] as const)
          setServerError(fieldErrors.password)
          setGeneral(general)
        },
      },
    )
  }

  return (
    <Dialog open onClose={close} fullWidth maxWidth="xs" aria-labelledby="set-password-title">
      <form onSubmit={onSubmit} noValidate>
        <DialogTitle id="set-password-title">{isSelf ? 'Change your password' : `Reset password for ${user.username}`}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {isSelf
              ? 'All your sessions, including this one, will be signed out.'
              : `${user.username}'s existing sessions will be signed out.`}
          </DialogContentText>
          {general && (
            <Alert severity="error" sx={{ mb: 2 }} role="alert">
              {general}
            </Alert>
          )}
          <PasswordFields
            label="New password"
            password={password}
            confirm={confirm}
            onChange={(p, c) => {
              setPassword(p)
              setConfirm(c)
              setServerError(undefined)
            }}
            errors={errors}
            disabled={mutation.isPending}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={close} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Set password'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
