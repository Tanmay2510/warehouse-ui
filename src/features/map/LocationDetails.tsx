import { Alert, Box, Chip, IconButton, LinearProgress, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { errorMessage } from '../../api/client'
import type { MapLocation } from '../../api/warehouse'
import { CloseIcon } from '../../components/icons'
import { formatDateTime, formatNumber } from '../../utils/format'
import { CELL_STYLES, cellState } from './cellState'
import { useLocationDetail } from './useWarehouseMap'

interface Props {
  location: MapLocation
  onClose: () => void
  /** Shown under the details, e.g. Load / Unload actions in a later slice. */
  actions?: ReactNode
}

export function LocationDetails({ location, onClose, actions }: Props) {
  const state = cellState(location)
  const style = CELL_STYLES[state]
  const palletId = location.pallet?.id ?? null
  const detail = useLocationDetail(state === 'occupied' ? location.code : null, palletId)

  // The polled map is the source of truth for *which* pallet is here, and the detail query adds
  // who loaded it. Until the detail arrives, fall back to the map's summary.
  const fullPallet = detail.data?.pallet?.id === palletId ? detail.data.pallet : null
  const pallet = fullPallet ?? location.pallet

  return (
    <Box component="section" aria-labelledby="location-details-title" data-testid="location-details">
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 2 }}>
        <Typography id="location-details-title" variant="h6" component="h2" sx={{ flexGrow: 1 }}>
          Location {location.code}
        </Typography>
        <Chip
          label={style.label}
          size="small"
          sx={{ bgcolor: style.bg, color: style.text, border: `1px ${style.borderStyle} ${style.border}`, fontWeight: 600 }}
        />
        <IconButton aria-label="Close details" onClick={onClose} size="small" edge="end">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>

      {state === 'transfer' && (
        <Typography variant="body2" color="text.secondary">
          A1 is the transfer point, not a storage location. Pallets are palletized here and the shuttle
          moves them to storage. Unloaded pallets come back here and leave the warehouse, so A1 never
          holds stock.
        </Typography>
      )}

      {state === 'free' && (
        <Typography variant="body2" color="text.secondary">
          This storage location is free.
        </Typography>
      )}

      {state === 'occupied' && pallet && (
        <>
          {detail.isFetching && !fullPallet && <LinearProgress sx={{ mb: 1 }} aria-label="Loading pallet details" />}
          <Box
            component="dl"
            sx={{
              display: 'grid',
              gridTemplateColumns: 'max-content 1fr',
              columnGap: 2,
              rowGap: 1,
              m: 0,
              '& dt': { color: 'text.secondary', typography: 'body2' },
              '& dd': { m: 0, typography: 'body2', fontWeight: 500, overflowWrap: 'anywhere' },
            }}
          >
            <dt>Pallet number</dt>
            <dd>{pallet.pallet_number}</dd>
            <dt>Barcode</dt>
            <dd>{pallet.barcode}</dd>
            <dt>Item</dt>
            <dd>{pallet.product_name}</dd>
            <dt>Quantity</dt>
            <dd>{formatNumber(pallet.quantity)}</dd>
            <dt>Loaded</dt>
            <dd>{formatDateTime(pallet.loaded_at)}</dd>
            <dt>Loaded by</dt>
            <dd>{fullPallet ? (fullPallet.loaded_by ?? '—') : '…'}</dd>
          </Box>
          {detail.isError && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Couldn't load every detail: {errorMessage(detail.error)}
            </Alert>
          )}
        </>
      )}

      {actions && <Box sx={{ mt: 3 }}>{actions}</Box>}
    </Box>
  )
}
