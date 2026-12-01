import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useState, type FormEvent } from 'react'
import type { User } from '../../api/types'
import { ASSIGNABLE_ROLES, type AssignableRole } from '../../api/users'
import { ROLE_LABELS } from '../../auth/roles'
import { useNotify } from '../../notifications/NotifyContext'
import { PasswordFields } from './PasswordFields'
import { useCreateUser, useUpdateUser } from './useUsers'
import { splitApiError, validateName, validatePassword, validateUsername } from './userValidation'

const FIELDS = ['username', 'password', 'role', 'first_name', 'last_name'] as const
type Field = (typeof FIELDS)[number] | 'confirm'

interface Props {
  /** null = create a new user; otherwise edit this one (role and names). */
  user: User | null
  onClose: () => void
}

/** Create a user, or change an existing user's role and name. Mount with a `key` per opening. */
export function UserFormDialog({ user, onClose }: Props) {
  const isEdit = user !== null
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const notify = useNotify()
  const createMutation = useCreateUser()
  const updateMutation = useUpdateUser()
  const pending = createMutation.isPending || updateMutation.isPending

  const [username, setUsername] = useState(user?.username ?? '')
  const [firstName, setFirstName] = useState(user?.first_name ?? '')
  const [lastName, setLastName] = useState(user?.last_name ?? '')
  const [role, setRole] = useState<AssignableRole | ''>(user && user.role !== 'ADMIN' ? user.role : '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<Partial<Record<Field, string>>>({})
  const [general, setGeneral] = useState<string | null>(null)

  const clientErrors: Partial<Record<Field, string>> = {
    first_name: validateName(firstName),
    last_name: validateName(lastName),
    role: role ? undefined : 'Choose a role.',
    ...(isEdit ? {} : { username: validateUsername(username), ...validatePassword(password, confirm) }),
  }
  const hasClientErrors = Object.values(clientErrors).some(Boolean)
  const errorFor = (field: Field) => serverErrors[field] ?? (submitted ? clientErrors[field] : undefined)
  const clearServer = (...fields: Field[]) =>
    setServerErrors((current) => {
      const next = { ...current }
      fields.forEach((f) => delete next[f])
      return next
    })

  const close = () => {
    if (!pending) onClose()
  }

  const onError = (error: unknown) => {
    const { fieldErrors, general } = splitApiError(error, FIELDS)
    setServerErrors(fieldErrors)
    setGeneral(general)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setGeneral(null)
    if (hasClientErrors || !role || pending) return

    if (isEdit) {
      updateMutation.mutate(
        { id: user.id, role, first_name: firstName.trim(), last_name: lastName.trim() },
        {
          onSuccess: (updated) => {
            notify(`Updated ${updated.username} (${ROLE_LABELS[updated.role]}).`)
            onClose()
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(
        { username: username.trim(), password, role, first_name: firstName.trim(), last_name: lastName.trim() },
        {
          onSuccess: (created) => {
            notify(`Created ${created.username} as ${ROLE_LABELS[created.role]}. Pass the password on securely.`)
            onClose()
          },
          onError,
        },
      )
    }
  }

  return (
    <Dialog open onClose={close} fullScreen={fullScreen} fullWidth maxWidth="sm" aria-labelledby="user-form-title">
      <form onSubmit={onSubmit} noValidate>
        <DialogTitle id="user-form-title">{isEdit ? `Edit ${user.username}` : 'Add user'}</DialogTitle>
        <DialogContent>
          {general && (
            <Alert severity="error" sx={{ mb: 2 }} role="alert">
              {general}
            </Alert>
          )}
          <Stack spacing={2} sx={{ pt: 1 }}>
            {!isEdit && (
              <TextField
                label="Username"
                name="username"
                autoComplete="off"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value)
                  clearServer('username')
                }}
                error={Boolean(errorFor('username'))}
                helperText={errorFor('username') ?? 'Letters, digits and @ . + - _. Must be unique (ignoring case).'}
                required
                disabled={pending}
                autoFocus
                slotProps={{ htmlInput: { maxLength: 150, autoCapitalize: 'none', spellCheck: false } }}
              />
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="First name"
                name="first_name"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value)
                  clearServer('first_name')
                }}
                error={Boolean(errorFor('first_name'))}
                helperText={errorFor('first_name') ?? 'Optional'}
                disabled={pending}
                fullWidth
                slotProps={{ htmlInput: { maxLength: 150 } }}
              />
              <TextField
                label="Last name"
                name="last_name"
                value={lastName}
                onChange={(e) => {
                  setLastName(e.target.value)
                  clearServer('last_name')
                }}
                error={Boolean(errorFor('last_name'))}
                helperText={errorFor('last_name') ?? 'Optional'}
                disabled={pending}
                fullWidth
                slotProps={{ htmlInput: { maxLength: 150 } }}
              />
            </Stack>
            <TextField
              select
              id="user-role"
              label="Role"
              name="role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as AssignableRole)
                clearServer('role')
              }}
              error={Boolean(errorFor('role'))}
              helperText={
                errorFor('role') ??
                (role === 'TECHNICIAN' ? 'Loads and unloads pallets.' : role === 'AUDITOR' ? 'Read-only, with the dashboard.' : ' ')
              }
              required
              disabled={pending}
            >
              {ASSIGNABLE_ROLES.map((r) => (
                <MenuItem key={r} value={r}>
                  {ROLE_LABELS[r]}
                </MenuItem>
              ))}
            </TextField>
            {!isEdit && (
              <PasswordFields
                password={password}
                confirm={confirm}
                onChange={(p, c) => {
                  setPassword(p)
                  setConfirm(c)
                  clearServer('password', 'confirm')
                }}
                errors={{ password: errorFor('password'), confirm: errorFor('confirm') }}
                disabled={pending}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {pending ? 'Saving…' : isEdit ? 'Save changes' : 'Create user'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
