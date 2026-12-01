import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'

export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Stack spacing={2} sx={{ alignItems: 'center' }} role="status" aria-live="polite">
        <CircularProgress aria-hidden />
        <Typography color="text.secondary">{label}</Typography>
      </Stack>
    </Box>
  )
}

export function FullPageError({
  title,
  message,
  actions,
}: {
  title: string
  message: string
  actions?: ReactNode
}) {
  return (
    <Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Stack spacing={2} sx={{ maxWidth: 480, width: '100%' }}>
        <Alert severity="error" variant="outlined">
          <Typography variant="subtitle1" component="h1" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          {message}
        </Alert>
        {actions && (
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            {actions}
          </Stack>
        )}
      </Stack>
    </Box>
  )
}

export function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="contained" onClick={onClick}>
      Try again
    </Button>
  )
}
