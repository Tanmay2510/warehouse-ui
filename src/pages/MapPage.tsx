import { Alert, Box, Drawer, Paper, Stack, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import type { WarehouseMap } from '../api/warehouse'
import { FullPageError, FullPageSpinner, RetryButton } from '../components/FullPageStatus'
import { PageHeader } from '../components/PageHeader'
import { LocationDetails } from '../features/map/LocationDetails'
import { MapLegend } from '../features/map/MapLegend'
import { useWarehouseMap } from '../features/map/useWarehouseMap'
import { WarehouseGrid } from '../features/map/WarehouseGrid'
import { formatTime } from '../utils/format'

export default function MapPage() {
  const theme = useTheme()
  const isWide = useMediaQuery(theme.breakpoints.up('md'))
  const mapQuery = useWarehouseMap()

  // The selected location lives in the URL (?location=B2), so it survives a reload and can be linked to.
  const [params, setParams] = useSearchParams()
  const selectedCode = params.get('location')?.toUpperCase() ?? null

  const select = (code: string | null) => {
    setParams(code && code !== selectedCode ? { location: code } : {}, { replace: true })
  }

  if (mapQuery.isPending) return <FullPageSpinner label="Loading the warehouse map…" />
  if (mapQuery.isError && !mapQuery.data) {
    return (
      <FullPageError
        title="Couldn't load the warehouse map"
        message={errorMessage(mapQuery.error)}
        actions={<RetryButton onClick={() => void mapQuery.refetch()} />}
      />
    )
  }

  const map = mapQuery.data
  const selected = map.locations.find((location) => location.code === selectedCode) ?? null
  const details = selected && <LocationDetails location={selected} onClose={() => select(null)} />

  return (
    <>
      <PageHeader
        title="Warehouse map"
        subtitle={<Summary map={map} />}
        actions={
          <Typography variant="caption" color="text.secondary" data-testid="map-updated-at">
            Live · updated {formatTime(mapQuery.dataUpdatedAt)}
          </Typography>
        }
      />

      {mapQuery.isRefetchError && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Couldn't refresh the map ({errorMessage(mapQuery.error)}). Showing data from{' '}
          {formatTime(mapQuery.dataUpdatedAt)} and still retrying.
        </Alert>
      )}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 340px' },
          gap: { xs: 2, md: 3 },
          alignItems: 'start',
        }}
      >
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={2} sx={{ alignItems: 'center' }}>
            <WarehouseGrid map={map} selected={selectedCode} onSelect={select} />
            <Box sx={{ alignSelf: 'stretch' }}>
              <MapLegend />
            </Box>
          </Stack>
        </Paper>

        {isWide && (
          <Paper variant="outlined" sx={{ p: 2.5, position: 'sticky', top: 88 }}>
            {details ?? (
              <Typography variant="body2" color="text.secondary">
                Select a location to see its details.
              </Typography>
            )}
          </Paper>
        )}
      </Box>

      {!isWide && (
        <Drawer
          anchor="bottom"
          open={selected !== null}
          onClose={() => select(null)}
          slotProps={{
            paper: { sx: { borderTopLeftRadius: 16, borderTopRightRadius: 16, p: 2.5, maxHeight: '85dvh' } },
          }}
        >
          {details}
        </Drawer>
      )}
    </>
  )
}

function Summary({ map }: { map: WarehouseMap }) {
  return (
    <span data-testid="map-summary">
      <strong>{map.occupied}</strong> of {map.storage_capacity} storage locations occupied ·{' '}
      <strong>{map.free}</strong> free
    </span>
  )
}
