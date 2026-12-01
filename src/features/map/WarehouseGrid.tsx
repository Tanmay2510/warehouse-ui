import { Box, ButtonBase, Typography } from '@mui/material'
import type { MapLocation, WarehouseMap } from '../../api/warehouse'
import { CELL_STYLES, cellState, describeLocation } from './cellState'

interface Props {
  map: WarehouseMap
  selected: string | null
  onSelect: (code: string) => void
}

/**
 * The 5×5 floor: columns A–E across, rows 1–5 down, so A1 sits top-left. Each cell is a button
 * with its code and a state label, sized to fit a 360px-wide phone.
 */
export function WarehouseGrid({ map, selected, onSelect }: Props) {
  const byCode = new Map(map.locations.map((location) => [location.code, location]))

  return (
    <Box
      role="group"
      aria-label="Warehouse floor"
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: `1rem repeat(${map.columns.length}, minmax(0, 1fr))`,
          sm: `1.5rem repeat(${map.columns.length}, minmax(0, 1fr))`,
        },
        gap: { xs: 0.5, sm: 1 },
        width: '100%',
        // Square cells: cap the width by the viewport height too, so the whole floor fits on a
        // phone held sideways (never narrower than 280px, never wider than 640px).
        maxWidth: 'clamp(280px, calc((100dvh - 150px) * 1.1), 640px)',
        mx: 'auto',
      }}
    >
      {/* Column headers */}
      <Box aria-hidden />
      {map.columns.map((column) => (
        <Typography key={column} aria-hidden variant="caption" sx={{ textAlign: 'center', fontWeight: 600 }}>
          {column}
        </Typography>
      ))}

      {map.rows.map((row) => [
        <Typography
          key={`row-${row}`}
          aria-hidden
          variant="caption"
          sx={{ alignSelf: 'center', textAlign: 'center', fontWeight: 600 }}
        >
          {row}
        </Typography>,
        ...map.columns.map((column) => {
          const location = byCode.get(`${column}${row}`)
          return location ? (
            <Cell
              key={location.code}
              location={location}
              selected={selected === location.code}
              onSelect={onSelect}
            />
          ) : (
            <Box key={`${column}${row}`} />
          )
        }),
      ])}
    </Box>
  )
}

function Cell({
  location,
  selected,
  onSelect,
}: {
  location: MapLocation
  selected: boolean
  onSelect: (code: string) => void
}) {
  const state = cellState(location)
  const style = CELL_STYLES[state]
  const label = state === 'transfer' ? 'Transfer' : style.label

  return (
    <ButtonBase
      onClick={() => onSelect(location.code)}
      aria-label={describeLocation(location)}
      aria-pressed={selected}
      data-testid={`location-${location.code}`}
      data-state={state}
      focusRipple
      sx={{
        aspectRatio: '1 / 1',
        minWidth: 0,
        borderRadius: 1.5,
        border: `2px ${style.borderStyle} ${style.border}`,
        bgcolor: style.bg,
        color: style.text,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 0.25,
        px: { xs: 0.25, sm: 0.5 },
        overflow: 'hidden',
        // Text sizes below follow the cell's own width (container query units), so the labels
        // fit at 320px and still grow on larger screens.
        containerType: 'inline-size',
        outline: selected ? '3px solid' : 'none',
        outlineColor: 'primary.main',
        outlineOffset: 2,
        transition: 'filter 120ms',
        '&:hover': { filter: 'brightness(0.95)' },
        '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
    >
      <Typography component="span" sx={{ fontWeight: 700, fontSize: 'clamp(0.85rem, 30cqi, 1.15rem)', lineHeight: 1.1 }}>
        {location.code}
      </Typography>
      <Typography component="span" sx={{ fontSize: 'clamp(0.5rem, 19cqi, 0.8rem)', fontWeight: 600, lineHeight: 1.1 }}>
        {label}
      </Typography>
      {location.pallet && (
        <Typography
          component="span"
          noWrap
          sx={{
            // Only when the cell is roomy enough for a pallet number (container query).
            display: 'none',
            '@container (min-width: 64px)': { display: 'block' },
            fontSize: 'clamp(0.6rem, 14cqi, 0.75rem)',
            maxWidth: '100%',
            lineHeight: 1.1,
          }}
        >
          {location.pallet.pallet_number}
        </Typography>
      )}
    </ButtonBase>
  )
}
