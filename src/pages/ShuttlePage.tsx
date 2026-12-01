import { Alert, Box, Card, CardContent, Chip, LinearProgress, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { errorMessage } from '../api/client'
import { getShuttle, shuttleKeys, UNAVAILABLE_STATUSES, type ShuttleStatus } from '../api/shuttle'
import { FullPageError, FullPageSpinner, RetryButton } from '../components/FullPageStatus'
import { PageHeader } from '../components/PageHeader'
import { formatDateTime } from '../utils/format'

/** Each status has a label and a description as well as a colour. */
const STATUS_INFO: Record<ShuttleStatus, { label: string; color: 'success' | 'info' | 'warning' | 'error' | 'default'; text: string }> = {
  IDLE: { label: 'Idle', color: 'success', text: 'Ready for the next load or unload.' },
  BUSY: { label: 'Busy', color: 'info', text: 'Moving a pallet.' },
  CHARGING: { label: 'Charging', color: 'warning', text: 'Charging. Loads and unloads are refused until it is back.' },
  ERROR: { label: 'Error', color: 'error', text: 'Reporting a fault. Loads and unloads are refused.' },
  OFFLINE: { label: 'Offline', color: 'default', text: 'Not connected. Loads and unloads are refused.' },
}

const LOW_BATTERY = 20

export default function ShuttlePage() {
  // Status isn't editable in this app, but it's stored in the database, so refresh it now and then.
  const query = useQuery({
    queryKey: shuttleKeys.detail,
    queryFn: ({ signal }) => getShuttle(signal),
    refetchInterval: 10_000,
  })

  if (query.isPending) return <FullPageSpinner label="Loading shuttle status…" />
  if (query.isError && !query.data) {
    return (
      <FullPageError
        title="Couldn't load the shuttle status"
        message={errorMessage(query.error)}
        actions={<RetryButton onClick={() => void query.refetch()} />}
      />
    )
  }

  const shuttle = query.data
  const info = STATUS_INFO[shuttle.status] ?? { label: shuttle.status, color: 'default', text: '' }
  const battery = Math.max(0, Math.min(100, shuttle.battery_pct))
  const low = battery <= LOW_BATTERY

  return (
    <>
      <PageHeader title="Shuttle" subtitle="Moves pallets between the A1 transfer point and storage." />
      {query.isRefetchError && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Couldn't refresh ({errorMessage(query.error)}). Showing the last known status.
        </Alert>
      )}

      <Card variant="outlined" sx={{ maxWidth: 520 }} data-testid="shuttle-card">
        <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
          <Stack spacing={3}>
            <Box>
              <Typography variant="overline" color="text.secondary">
                Identifier
              </Typography>
              <Typography variant="h5" component="p" data-testid="shuttle-identifier">
                {shuttle.identifier}
              </Typography>
            </Box>

            <Box>
              <Typography variant="overline" color="text.secondary" component="p">
                Status
              </Typography>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mt: 0.5 }}>
                <Chip label={info.label} color={info.color} data-testid="shuttle-status" sx={{ fontWeight: 600 }} />
                <Typography variant="body2" color="text.secondary">
                  {info.text}
                </Typography>
              </Stack>
              {UNAVAILABLE_STATUSES.has(shuttle.status) && (
                <Alert severity="warning" sx={{ mt: 2 }}>
                  Stock operations are unavailable while the shuttle is {info.label.toLowerCase()}.
                </Alert>
              )}
            </Box>

            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Typography variant="overline" color="text.secondary" id="battery-label">
                  Battery
                </Typography>
                <Typography variant="h6" component="p" data-testid="shuttle-battery">
                  {battery}%
                </Typography>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={battery}
                color={low ? 'warning' : 'success'}
                aria-labelledby="battery-label"
                sx={{ height: 10, borderRadius: 5 }}
              />
              {low && (
                <Typography variant="caption" color="warning.dark" sx={{ display: 'block', mt: 0.5 }}>
                  Low battery
                </Typography>
              )}
            </Box>

            <Typography variant="caption" color="text.secondary">
              Last updated {formatDateTime(shuttle.updated_at)}. Values are stored in the database and are read-only here.
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </>
  )
}
