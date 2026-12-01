import { Button } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { HOME_PATH } from '../app/navigation'
import { ROLE_LABELS } from '../auth/roles'
import { useCurrentUser } from '../auth/useAuth'
import { FullPageError } from '../components/FullPageStatus'

export default function ForbiddenPage() {
  const user = useCurrentUser()
  return (
    <FullPageError
      title="Not available for your role"
      message={`Your account (${ROLE_LABELS[user.role]}) can't open this page.`}
      actions={
        <Button variant="contained" component={RouterLink} to={HOME_PATH}>
          Go to the warehouse map
        </Button>
      }
    />
  )
}
