import { Alert, Box, Button, Drawer, Paper, Stack, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { canOperateStock } from '../auth/roles'
import { useCurrentUser } from '../auth/useAuth'
import { LoadDialog } from '../features/operations/LoadDialog'
import { UnloadDialog, type UnloadTarget } from '../features/operations/UnloadDialog'
import { errorMessage } from '../api/client'
import type { WarehouseMap } from '../api/warehouse'
import { FullPageError, FullPageSpinner, RetryButton } from '../components/FullPageStatus'
import { PageHeader } from '../components/PageHeader'
import { LocationDetails } from '../features/map/LocationDetails'
import { MapLegend } from '../features/map/MapLegend'
import { useWarehouseMap } from '../features/map/useWarehouseMap'
import { WarehouseGrid } from '../features/map/WarehouseGrid'
import { formatTime } from '../utils/format'

const SIDE_PANEL_MIN_WIDTH = 720

export default function MapPage() {
  const theme = useTheme()
  // Side panel from 720px (tablets too); below that the details open as a bottom sheet.
  const isWide = useMediaQuery(theme.breakpoints.up(SIDE_PANEL_MIN_WIDTH))
  const mapQuery = useWarehouseMap()
  const canOperate = canOperateStock(useCurrentUser().role)

  const [loadOpen, setLoadOpen] = useState(false)
  const [loadTarget, setLoadTarget] = useState<string | null>(null)
  const [loadSession, setLoadSession] = useState(0) // new key per opening = fresh form
  const [unloadTarget, setUnloadTarget] = useState<UnloadTarget | null>(null)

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

  const openLoad = (location: string | null) => {
    setLoadSession((n) => n + 1)
    setLoadTarget(location)
    setLoadOpen(true)
  }

  // Only technicians and admins see stock actions. The API enforces this too.
  let actions: ReactNode = null
  if (selected && selected.kind === 'STORAGE') {
    if (!canOperate) {
      actions = (
        <Typography variant="caption" color="text.secondary">
          Your role can view stock but not load or unload.
        </Typography>
      )
    } else if (selected.pallet) {
      const pallet = selected.pallet
      actions = (
        <Button variant="contained" color="error" fullWidth onClick={() => setUnloadTarget({ location: selected.code, pallet })}>
          Unload pallet
        </Button>
      )
    } else {
      actions = (
        <Button variant="contained" fullWidth onClick={() => openLoad(selected.code)}>
          Load pallet here
        </Button>
      )
    }
  }

  const details = selected && <LocationDetails location={selected} onClose={() => select(null)} actions={actions} />

  return (
    <>
      <PageHeader
        title="Warehouse map"
        subtitle={<Summary map={map} />}
        actions={
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <Typography variant="caption" color="text.secondary" data-testid="map-updated-at">
              Live · updated {formatTime(mapQuery.dataUpdatedAt)}
            </Typography>
            {canOperate && (
              <Button
                variant="contained"
                onClick={() => openLoad(null)}
                disabled={map.free === 0}
                sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                Load pallet
              </Button>
            )}
          </Stack>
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
          gridTemplateColumns: 'minmax(0, 1fr)',
          [theme.breakpoints.up(SIDE_PANEL_MIN_WIDTH)]: { gridTemplateColumns: 'minmax(0, 1fr) 300px' },
          [theme.breakpoints.up('md')]: { gridTemplateColumns: 'minmax(0, 1fr) 340px' },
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
            paper: {
              sx: {
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
                p: 2.5,
                pb: 'max(20px, env(safe-area-inset-bottom))', // clear the iPhone home bar
                maxHeight: '85dvh',
                width: '100%',
                maxWidth: 560,
                mx: 'auto',
              },
            },
          }}
        >
          {details}
        </Drawer>
      )}

      {canOperate && (
        <>
          <LoadDialog
            key={loadSession}
            open={loadOpen}
            initialLocation={loadTarget}
            locations={map.locations}
            onClose={() => setLoadOpen(false)}
            onLoaded={(code) => {
              setLoadOpen(false)
              setParams({ location: code }, { replace: true }) // show the result
            }}
          />
          <UnloadDialog target={unloadTarget} onClose={() => setUnloadTarget(null)} />
        </>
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
