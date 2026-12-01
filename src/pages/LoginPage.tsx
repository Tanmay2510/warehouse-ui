import { Alert, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { errorMessage, isApiError } from '../api/client'
import { HOME_PATH } from '../app/navigation'
import { useAuth } from '../auth/useAuth'
import { FullPageSpinner } from '../components/FullPageStatus'
import { WarehouseIcon } from '../components/icons'
import { useDelayedFlag } from '../hooks/useDelayedFlag'

interface Credentials {
  username: string
  password: string
}

function redirectTarget(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from
  // Only same-app paths, never "//other-host" or "/login" itself.
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login')) {
    return from
  }
  return HOME_PATH
}

export default function LoginPage() {
  const { status, login, notice } = useAuth()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const mutation = useMutation({
    mutationFn: ({ username, password }: Credentials) => login(username, password),
  })
  const slow = useDelayedFlag(mutation.isPending, 4000)

  if (status === 'authenticated') return <Navigate to={redirectTarget(location.state)} replace />
  if (status === 'loading') return <FullPageSpinner label="Checking your session…" />

  const error = mutation.error
  const fieldErrors = isApiError(error) ? error.fieldErrors : {}
  // A validation error's detail is generic ("Invalid input."), and its messages are shown on the fields instead.
  const showAlert = error && !(isApiError(error) && error.code === 'validation_error')
  const canSubmit = username.trim() !== '' && password !== '' && !mutation.isPending

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!canSubmit) return
    mutation.mutate({ username: username.trim(), password })
  }

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        px: 2,
        py: 4,
        bgcolor: 'background.default',
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 400 }} variant="outlined">
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack spacing={1} sx={{ alignItems: 'center', mb: 3 }}>
            <WarehouseIcon color="primary" sx={{ fontSize: 40 }} />
            <Typography variant="h5" component="h1">
              Warehouse
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Sign in to continue
            </Typography>
          </Stack>

          <Stack component="form" spacing={2} onSubmit={onSubmit} noValidate>
            {notice && !error && <Alert severity="info">{notice}</Alert>}
            {showAlert && (
              <Alert severity="error" role="alert">
                {errorMessage(error)}
              </Alert>
            )}

            <TextField
              label="Username"
              name="username"
              autoComplete="username"
              autoFocus
              fullWidth
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              error={Boolean(fieldErrors.username)}
              helperText={fieldErrors.username?.join(' ')}
              slotProps={{ htmlInput: { autoCapitalize: 'none', spellCheck: false } }}
            />
            <TextField
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              fullWidth
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={Boolean(fieldErrors.password)}
              helperText={fieldErrors.password?.join(' ')}
            />

            <Button type="submit" variant="contained" size="large" disabled={!canSubmit}>
              {mutation.isPending ? 'Signing in…' : 'Sign in'}
            </Button>
            {slow && (
              <Typography variant="body2" color="text.secondary" role="status">
                Still working. The server may be waking up, which can take up to a minute.
              </Typography>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}
