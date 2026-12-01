import { Alert, Box, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import { errorMessage } from '../api/client'
import { FullPageError, FullPageSpinner, RetryButton } from '../components/FullPageStatus'
import { PageHeader } from '../components/PageHeader'
import { LongestStoredTable, PalletSearch, ProductsTable, RecentMovements } from '../features/dashboard/InspectionTables'
import { OccupancyChart } from '../features/dashboard/OccupancyChart'
import { StatTiles } from '../features/dashboard/StatTiles'
import { useDashboardSummary, useOccupancyHistory } from '../features/dashboard/useDashboard'
import { formatTime } from '../utils/format'

/** Auditor and admin view: current occupancy, 7-day history and pallet inspection. Read-only. */
export default function DashboardPage() {
  const summary = useDashboardSummary()
  const history = useOccupancyHistory()

  if (summary.isPending) return <FullPageSpinner label="Loading the dashboard…" />
  if (summary.isError && !summary.data) {
    return (
      <FullPageError
        title="Couldn't load the dashboard"
        message={errorMessage(summary.error)}
        actions={<RetryButton onClick={() => void summary.refetch()} />}
      />
    )
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Occupancy and pallet placement, for inspection"
        actions={
          <Typography variant="caption" color="text.secondary">
            Updated {formatTime(summary.dataUpdatedAt)}
          </Typography>
        }
      />

      {summary.isRefetchError && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Couldn't refresh ({errorMessage(summary.error)}). Showing the last figures.
        </Alert>
      )}

      <Stack spacing={{ xs: 2, md: 3 }}>
        <StatTiles summary={summary.data} />

        {history.data ? (
          <OccupancyChart history={history.data} />
        ) : (
          <Paper variant="outlined" sx={{ p: 2.5 }}>
            {history.isError ? (
              <Alert severity="error">Couldn't load the history: {errorMessage(history.error)}</Alert>
            ) : (
              <LinearProgress aria-label="Loading history" />
            )}
          </Paper>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: { xs: 2, md: 3 } }}>
          <ProductsTable summary={summary.data} />
          <LongestStoredTable summary={summary.data} />
        </Box>

        <RecentMovements />
        <PalletSearch />
      </Stack>
    </>
  )
}
