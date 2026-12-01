import {
  Box,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import type { HistoryPoint, OccupancyHistory } from '../../api/dashboard'
import { formatUtcDay } from '../../utils/format'

/**
 * Same meaning as the map (red = occupied, green = free), but checked for colour-blind
 * separation with the dataviz palette validator: the map's mid-tones failed (deutan ΔE 4.2),
 * while this dark red / light green pair passes (ΔE 19.4). The light green is under 3:1 against
 * the surface, so the chart always comes with a legend, a tooltip and a table view.
 */
const SERIES = {
  occupied: { label: 'Occupied', color: '#b3261e' },
  free: { label: 'Free', color: '#5fb865' },
} as const

const SURFACE = '#ffffff'
const INK_SECONDARY = '#52514e'
const GRID = '#e6e6e3'

type Row = HistoryPoint & { label: string }

function toRows(history: OccupancyHistory): Row[] {
  return history.points.map((point) => ({
    ...point,
    label: point.is_today ? 'Today' : formatUtcDay(point.date),
  }))
}

export function OccupancyChart({ history }: { history: OccupancyHistory }) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const rows = toRows(history)

  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }} component="section" aria-labelledby="history-title">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 1.5 }}
      >
        <Box>
          <Typography id="history-title" variant="h6" component="h2">
            Occupancy, last {history.days} days
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Storage locations at the end of each UTC day; capacity {history.storage_capacity}
          </Typography>
        </Box>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={view}
          onChange={(_, next) => next && setView(next)}
          aria-label="Show history as"
        >
          <ToggleButton value="chart">Chart</ToggleButton>
          <ToggleButton value="table">Table</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      <Legend />

      {view === 'chart' ? (
        <Box sx={{ width: '100%', height: { xs: 240, sm: 280 } }} data-testid="history-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: GRID }}
                tick={{ fontSize: 12, fill: INK_SECONDARY }}
                interval={0}
                tickFormatter={(value: string) => (value === 'Today' ? value : value.split(',')[0])}
              />
              <YAxis
                domain={[0, history.storage_capacity]}
                ticks={[0, 6, 12, 18, 24].filter((t) => t <= history.storage_capacity)}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: INK_SECONDARY }}
              />
              <Tooltip content={HistoryTooltip} cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
              {/* Occupied sits on the baseline; free stacks on top up to capacity. */}
              <Bar dataKey="occupied" stackId="a" name={SERIES.occupied.label} fill={SERIES.occupied.color} stroke={SURFACE} strokeWidth={2} isAnimationActive={false} />
              <Bar dataKey="free" stackId="a" name={SERIES.free.label} fill={SERIES.free.color} stroke={SURFACE} strokeWidth={2} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      ) : (
        <HistoryTable rows={rows} />
      )}

      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }} data-testid="history-definition">
        {history.definition}
      </Typography>
    </Paper>
  )
}

function Legend() {
  return (
    <Stack direction="row" spacing={2} sx={{ mb: 1 }} component="ul" aria-label="Legend" style={{ listStyle: 'none', padding: 0, margin: '0 0 8px' }}>
      {(Object.keys(SERIES) as (keyof typeof SERIES)[]).map((key) => (
        <Stack key={key} direction="row" spacing={0.75} component="li" sx={{ alignItems: 'center' }}>
          <Box aria-hidden sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: SERIES[key].color }} />
          <Typography variant="body2">{SERIES[key].label}</Typography>
        </Stack>
      ))}
    </Stack>
  )
}

function HistoryTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload as Row
  return (
    <Paper elevation={3} sx={{ px: 1.5, py: 1, minWidth: 160 }}>
      <Typography variant="subtitle2">
        {formatUtcDay(row.date)}
        {row.is_today ? ' (today, live)' : ''}
      </Typography>
      {(Object.keys(SERIES) as (keyof typeof SERIES)[]).map((key) => (
        <Stack key={key} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: SERIES[key].color }} />
          <Typography variant="body2" sx={{ flexGrow: 1 }}>
            {SERIES[key].label}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {row[key]}
          </Typography>
        </Stack>
      ))}
      <Typography variant="caption" color="text.secondary">
        {row.loads} loaded · {row.unloads} unloaded that day
      </Typography>
    </Paper>
  )
}

function HistoryTable({ rows }: { rows: Row[] }) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Occupancy by day" data-testid="history-table">
        <TableHead>
          <TableRow>
            <TableCell>Day (UTC)</TableCell>
            <TableCell align="right">Occupied</TableCell>
            <TableCell align="right">Free</TableCell>
            <TableCell align="right">Loads</TableCell>
            <TableCell align="right">Unloads</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.date}>
              <TableCell>{row.is_today ? `${formatUtcDay(row.date)} (today)` : formatUtcDay(row.date)}</TableCell>
              <TableCell align="right">{row.occupied}</TableCell>
              <TableCell align="right">{row.free}</TableCell>
              <TableCell align="right">{row.loads}</TableCell>
              <TableCell align="right">{row.unloads}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
