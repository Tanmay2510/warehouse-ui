import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useState } from 'react'
import { errorMessage } from '../api/client'
import type { User } from '../api/types'
import { ROLE_LABELS } from '../auth/roles'
import { useCurrentUser } from '../auth/useAuth'
import { FullPageError, FullPageSpinner, RetryButton } from '../components/FullPageStatus'
import { MoreVertIcon } from '../components/icons'
import { PageHeader } from '../components/PageHeader'
import { AccessDialog } from '../features/users/AccessDialog'
import { SetPasswordDialog } from '../features/users/SetPasswordDialog'
import { UserFormDialog } from '../features/users/UserFormDialog'
import { useUsers } from '../features/users/useUsers'
import { formatDateTime } from '../utils/format'

const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: '1px', // not 1: in sx a bare 1 means 100%
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; user: User }
  | { kind: 'password'; user: User }
  | { kind: 'access'; user: User }
  | null

type Action = { label: string; open: () => void; danger?: boolean }

/**
 * Admin accounts are protected by the API: no role change or deactivation, and an admin can reset
 * only their own password. The UI offers only what the API will accept.
 */
function actionsFor(user: User, me: User, setDialog: (d: DialogState) => void): Action[] {
  const isSelf = user.id === me.id
  const protectedAdmin = user.role === 'ADMIN'
  const actions: Action[] = []
  if (!protectedAdmin) actions.push({ label: 'Edit role and name', open: () => setDialog({ kind: 'edit', user }) })
  if (!protectedAdmin || isSelf) {
    actions.push({ label: isSelf ? 'Change my password' : 'Reset password', open: () => setDialog({ kind: 'password', user }) })
  }
  if (!protectedAdmin && !isSelf) {
    actions.push(
      user.is_active
        ? { label: 'Remove access', open: () => setDialog({ kind: 'access', user }), danger: true }
        : { label: 'Restore access', open: () => setDialog({ kind: 'access', user }) },
    )
  }
  return actions
}

function sortUsers(users: User[]): User[] {
  const roleOrder = { ADMIN: 0, TECHNICIAN: 1, AUDITOR: 2 }
  return [...users].sort(
    (a, b) =>
      Number(b.is_active) - Number(a.is_active) ||
      roleOrder[a.role] - roleOrder[b.role] ||
      a.username.localeCompare(b.username),
  )
}

export default function UsersPage() {
  const me = useCurrentUser()
  const theme = useTheme()
  const wide = useMediaQuery(theme.breakpoints.up('md'))
  const query = useUsers()
  const [dialog, setDialog] = useState<DialogState>(null)
  const [dialogKey, setDialogKey] = useState(0)

  const open = (next: DialogState) => {
    setDialogKey((k) => k + 1) // fresh form state per opening
    setDialog(next)
  }
  const closeDialog = () => setDialog(null)

  if (query.isPending) return <FullPageSpinner label="Loading users…" />
  if (query.isError && !query.data) {
    return (
      <FullPageError
        title="Couldn't load users"
        message={errorMessage(query.error)}
        actions={<RetryButton onClick={() => void query.refetch()} />}
      />
    )
  }

  const users = sortUsers(query.data)
  const active = users.filter((u) => u.is_active).length

  return (
    <>
      <PageHeader
        title="Users"
        subtitle={`${active} active · ${users.length - active} without access`}
        actions={
          <Button variant="contained" onClick={() => open({ kind: 'create' })}>
            Add user
          </Button>
        }
      />

      {wide ? (
        <TableContainer component={Paper} variant="outlined">
          <Table aria-label="Users">
            <TableHead>
              <TableRow>
                <TableCell>Username</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Access</TableCell>
                <TableCell>Last sign-in</TableCell>
                <TableCell align="right">
                  <Box component="span" sx={VISUALLY_HIDDEN}>
                    Actions
                  </Box>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id} data-testid={`user-row-${user.username}`} sx={{ opacity: user.is_active ? 1 : 0.65 }}>
                  <TableCell sx={{ fontWeight: 500 }}>
                    {user.username}
                    {user.id === me.id && <Chip size="small" label="You" sx={{ ml: 1 }} />}
                  </TableCell>
                  <TableCell>{fullName(user)}</TableCell>
                  <TableCell>
                    <RoleChip user={user} />
                  </TableCell>
                  <TableCell>
                    <AccessChip user={user} />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{user.last_login ? formatDateTime(user.last_login) : 'Never'}</TableCell>
                  <TableCell align="right">
                    <RowMenu user={user} actions={actionsFor(user, me, open)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Stack spacing={1.5} component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }} aria-label="Users">
          {users.map((user) => (
            <Card component="li" key={user.id} variant="outlined" data-testid={`user-row-${user.username}`} sx={{ opacity: user.is_active ? 1 : 0.7 }}>
              <CardContent sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', '&:last-child': { pb: 2 } }}>
                <Stack spacing={0.75} sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography component="div" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                    {user.username}
                    {user.id === me.id && <Chip size="small" label="You" sx={{ ml: 1 }} />}
                  </Typography>
                  {fullName(user) !== '—' && (
                    <Typography variant="body2" color="text.secondary">
                      {fullName(user)}
                    </Typography>
                  )}
                  <Stack direction="row" spacing={1}>
                    <RoleChip user={user} />
                    <AccessChip user={user} />
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    Last sign-in: {user.last_login ? formatDateTime(user.last_login) : 'never'}
                  </Typography>
                </Stack>
                <RowMenu user={user} actions={actionsFor(user, me, open)} />
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {dialog?.kind === 'create' && <UserFormDialog key={dialogKey} user={null} onClose={closeDialog} />}
      {dialog?.kind === 'edit' && <UserFormDialog key={dialogKey} user={dialog.user} onClose={closeDialog} />}
      {dialog?.kind === 'password' && (
        <SetPasswordDialog key={dialogKey} user={dialog.user} isSelf={dialog.user.id === me.id} onClose={closeDialog} />
      )}
      {dialog?.kind === 'access' && <AccessDialog key={dialogKey} user={dialog.user} onClose={closeDialog} />}
    </>
  )
}

function fullName(user: User): string {
  return [user.first_name, user.last_name].filter(Boolean).join(' ') || '—'
}

function RoleChip({ user }: { user: User }) {
  return <Chip size="small" label={ROLE_LABELS[user.role]} variant={user.role === 'ADMIN' ? 'filled' : 'outlined'} />
}

function AccessChip({ user }: { user: User }) {
  return user.is_active ? (
    <Chip size="small" color="success" variant="outlined" label="Active" />
  ) : (
    <Chip size="small" label="No access" />
  )
}

function RowMenu({ user, actions }: { user: User; actions: Action[] }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  if (actions.length === 0) {
    return (
      <Typography variant="caption" color="text.secondary" title="Admin accounts are protected">
        Protected
      </Typography>
    )
  }
  const menuId = `user-menu-${user.id}`
  return (
    <>
      <IconButton
        aria-label={`Actions for ${user.username}`}
        aria-controls={anchor ? menuId : undefined}
        aria-haspopup="menu"
        aria-expanded={anchor ? true : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
        size="small"
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu id={menuId} anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        {actions.map((action) => (
          <MenuItem
            key={action.label}
            onClick={() => {
              setAnchor(null)
              action.open()
            }}
            sx={action.danger ? { color: 'error.main' } : undefined}
          >
            {action.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
