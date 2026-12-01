import { Box, Stack, Typography } from '@mui/material'
import { CELL_STYLES, LEGEND_LABELS, type CellState } from './cellState'

const ORDER: CellState[] = ['free', 'occupied', 'transfer']

export function MapLegend() {
  return (
    <Stack
      component="ul"
      aria-label="Legend"
      direction="row"
      sx={{ flexWrap: 'wrap', columnGap: 2, rowGap: 1, listStyle: 'none', p: 0, m: 0 }}
    >
      {ORDER.map((state) => {
        const style = CELL_STYLES[state]
        return (
          <Stack component="li" key={state} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box
              aria-hidden
              sx={{
                width: 18,
                height: 18,
                borderRadius: 0.75,
                bgcolor: style.bg,
                border: `2px ${style.borderStyle} ${style.border}`,
              }}
            />
            <Typography variant="body2">{LEGEND_LABELS[state]}</Typography>
          </Stack>
        )
      })}
    </Stack>
  )
}
