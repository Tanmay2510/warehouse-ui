import type { MapLocation } from '../../api/warehouse'

export type CellState = 'free' | 'occupied' | 'transfer'

export function cellState(location: MapLocation): CellState {
  if (location.kind === 'TRANSFER') return 'transfer'
  return location.is_occupied ? 'occupied' : 'free'
}

/**
 * Green = free, red = occupied (as the brief asks), with the text label and the border style as
 * a second cue, so colour isn't the only signal. Text colours are dark enough for WCAG AA on
 * their backgrounds.
 */
export const CELL_STYLES: Record<CellState, { label: string; bg: string; border: string; text: string; borderStyle: string }> = {
  free: { label: 'Free', bg: '#c8e6c9', border: '#2e7d32', text: '#1b5e20', borderStyle: 'solid' },
  occupied: { label: 'Occupied', bg: '#ffcdd2', border: '#c62828', text: '#8e1414', borderStyle: 'solid' },
  transfer: { label: 'Transfer point', bg: '#e3eaf3', border: '#1f4e79', text: '#1f4e79', borderStyle: 'dashed' },
}

export const LEGEND_LABELS: Record<CellState, string> = {
  free: 'Free storage',
  occupied: 'Occupied storage',
  transfer: 'A1 transfer point (not storage)',
}

export function describeLocation(location: MapLocation): string {
  const state = cellState(location)
  if (state === 'transfer') return `${location.code}, transfer point`
  if (state === 'free') return `${location.code}, free`
  return `${location.code}, occupied by pallet ${location.pallet?.pallet_number ?? ''}`.trim()
}
