import { Button } from '@mui/material'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { FullPageError, FullPageSpinner, RetryButton } from '../components/FullPageStatus'
import { useAuth } from './useAuth'

/** Renders child routes only for a signed-in user. Otherwise sends them to /login and back afterwards. */
export function RequireAuth() {
  const { status, error, retry, logout } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullPageSpinner label="Checking your session…" />
  if (status === 'error') {
    return (
      <FullPageError
        title="Couldn't load your session"
        message={errorMessage(error)}
        actions={
          <>
            <Button onClick={logout}>Sign out</Button>
            <RetryButton onClick={retry} />
          </>
        }
      />
    )
  }
  if (status === 'anonymous') {
    const from = `${location.pathname}${location.search}`
    return <Navigate to="/login" replace state={{ from }} />
  }
  return <Outlet />
}
