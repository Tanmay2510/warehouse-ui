import {
  Alert,
  Box,
  Chip,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { useState, type ReactNode } from 'react'
import { errorMessage } from '../../api/client'
import type { DashboardSummary, PalletStatusFilter } from '../../api/dashboard'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { formatDateTime, formatNumber } from '../../utils/format'
import { usePallets, useRecentMovements } from './useDashboard'

function Section({ id, title, subtitle, children, action }: { id: string; title: string; subtitle?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Paper variant="outlined" component="section" aria-labelledby={`${id}-title`} sx={{ p: { xs: 1.5, sm: 2.5 }, minWidth: 0 }} data-testid={id}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ justifyContent: 'space-between', mb: 1.5 }}>
        <Box>
          <Typography id={`${id}-title`} variant="h6" component="h2">
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Box>
        {action}
      </Stack>
      {children}
    </Paper>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
      {children}
    </Typography>
  )
}

export function ProductsTable({ summary }: { summary: DashboardSummary }) {
  return (
    <Section id="stock-by-product" title="Stock by product" subtitle="In-stock pallets grouped by item">
      {summary.products.length === 0 ? (
        <Empty>No stock.</Empty>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell align="right">Pallets</TableCell>
                <TableCell align="right">Units</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {summary.products.map((p) => (
                <TableRow key={p.product_name}>
                  <TableCell>{p.product_name}</TableCell>
                  <TableCell align="right">{p.pallets}</TableCell>
                  <TableCell align="right">{formatNumber(p.quantity)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Section>
  )
}

export function LongestStoredTable({ summary }: { summary: DashboardSummary }) {
  return (
    <Section id="longest-stored" title="Longest in stock" subtitle="The five pallets loaded earliest">
      {summary.longest_stored.length === 0 ? (
        <Empty>No stock.</Empty>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Pallet</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Item</TableCell>
                <TableCell align="right">Days</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {summary.longest_stored.map((p) => (
                <TableRow key={p.pallet_id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{p.pallet_number}</TableCell>
                  <TableCell>{p.location}</TableCell>
                  <TableCell>{p.product_name}</TableCell>
                  <TableCell align="right">{p.days_in_stock}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Section>
  )
}

export function RecentMovements() {
  const query = useRecentMovements(10)
  const rows = query.data?.results ?? []
  return (
    <Section id="recent-movements" title="Recent activity" subtitle="The last 10 loads and unloads">
      {query.isPending && <LinearProgress aria-label="Loading activity" />}
      {query.isError && !query.data && <Alert severity="error">{errorMessage(query.error)}</Alert>}
      {query.data && rows.length === 0 && <Empty>No activity yet.</Empty>}
      {rows.length > 0 && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>When</TableCell>
                <TableCell>Action</TableCell>
                <TableCell>Pallet</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>By</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((m) => (
                <TableRow key={m.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.occurred_at)}</TableCell>
                  <TableCell>
                    <Chip size="small" variant="outlined" label={m.kind === 'LOAD' ? 'Load' : 'Unload'} />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{m.pallet_number}</TableCell>
                  <TableCell>{m.location}</TableCell>
                  <TableCell>{m.performed_by ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Section>
  )
}

const STATUS_OPTIONS: { value: PalletStatusFilter; label: string }[] = [
  { value: 'in_stock', label: 'In stock' },
  { value: 'unloaded', label: 'Unloaded' },
  { value: 'all', label: 'All' },
]

/** Search every pallet, including ones that have left (kept for inspection). */
export function PalletSearch() {
  const [status, setStatus] = useState<PalletStatusFilter>('in_stock')
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search, 300)
  const query = usePallets(status, q)
  const rows = query.data?.results ?? []
  const total = query.data?.count ?? 0

  return (
    <Section
      id="pallet-search"
      title="Pallets"
      subtitle={query.data ? `${total} matching${total > rows.length ? `, showing the first ${rows.length}` : ''}` : undefined}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 1.5 }}>
        <TextField
          size="small"
          label="Search pallets"
          placeholder="Pallet number, barcode or item"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ flexGrow: 1 }}
          slotProps={{ htmlInput: { maxLength: 120 } }}
        />
        <TextField
          select
          id="pallet-status-filter"
          size="small"
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as PalletStatusFilter)}
          sx={{ minWidth: 140 }}
        >
          {STATUS_OPTIONS.map((o) => (
            <MenuItem key={o.value} value={o.value}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      {query.isFetching && <LinearProgress aria-label="Searching" sx={{ mb: 1 }} />}
      {query.isError && <Alert severity="error">{errorMessage(query.error)}</Alert>}
      {query.data && rows.length === 0 && <Empty>No pallets match.</Empty>}
      {rows.length > 0 && (
        <TableContainer sx={{ maxHeight: 420 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Pallet</TableCell>
                <TableCell>Barcode</TableCell>
                <TableCell>Item</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Loaded</TableCell>
                <TableCell>Unloaded</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{p.pallet_number}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{p.barcode}</TableCell>
                  <TableCell sx={{ minWidth: 140 }}>{p.product_name}</TableCell>
                  <TableCell align="right">{formatNumber(p.quantity)}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{p.location ?? 'Left (via A1)'}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    {formatDateTime(p.loaded_at)}
                    {p.loaded_by ? ` · ${p.loaded_by}` : ''}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    {p.unloaded_at ? `${formatDateTime(p.unloaded_at)}${p.unloaded_by ? ` · ${p.unloaded_by}` : ''}` : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Section>
  )
}
