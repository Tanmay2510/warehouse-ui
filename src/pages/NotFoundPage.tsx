import { Button } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { HOME_PATH } from '../app/navigation'
import { FullPageError } from '../components/FullPageStatus'

export default function NotFoundPage() {
  return (
    <FullPageError
      title="Page not found"
      message="There's no page at this address."
      actions={
        <Button variant="contained" component={RouterLink} to={HOME_PATH}>
          Go to the warehouse map
        </Button>
      }
    />
  )
}
