import { Box, Paper, Typography } from '@mui/material'
import type { DashboardSummary } from '../../api/dashboard'
import { formatNumber } from '../../utils/format'

interface Tile {
  id: string
  label: string
  value: string
  detail?: string
}

/** Headline numbers. Plain tiles rather than charts: each is a single value. */
export function StatTiles({ summary }: { summary: DashboardSummary }) {
  const tiles: Tile[] = [
    {
      id: 'occupied',
      label: 'Occupied',
      value: `${summary.occupied}`,
      detail: `of ${summary.storage_capacity} storage locations (${summary.occupancy_pct}%)`,
    },
    { id: 'free', label: 'Free', value: `${summary.free}`, detail: 'storage locations available' },
    {
      id: 'stock',
      label: 'Units in stock',
      value: formatNumber(summary.total_quantity),
      detail: `${summary.distinct_products} distinct product${summary.distinct_products === 1 ? '' : 's'}`,
    },
    {
      id: 'today',
      label: 'Today (UTC)',
      value: `${summary.movements.today.loads} in · ${summary.movements.today.unloads} out`,
      detail: `Last 7 days: ${summary.movements.last_7_days.loads} in · ${summary.movements.last_7_days.unloads} out`,
    },
  ]

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
        gap: { xs: 1.5, sm: 2 },
      }}
    >
      {tiles.map((tile) => (
        <Paper key={tile.id} variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }} data-testid={`stat-${tile.id}`}>
          <Typography variant="body2" color="text.secondary">
            {tile.label}
          </Typography>
          <Typography
            component="p"
            sx={{ fontSize: { xs: '1.35rem', sm: '1.75rem' }, fontWeight: 600, lineHeight: 1.2, my: 0.5 }}
          >
            {tile.value}
          </Typography>
          {tile.detail && (
            <Typography variant="caption" color="text.secondary">
              {tile.detail}
            </Typography>
          )}
        </Paper>
      ))}
    </Box>
  )
}
