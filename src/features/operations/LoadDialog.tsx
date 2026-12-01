import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useMemo, useState, type FormEvent } from 'react'
import { errorMessage, isApiError } from '../../api/client'
import type { MapLocation } from '../../api/warehouse'
import { useNotify } from '../../notifications/NotifyContext'
import { CONFLICT_FIELD, EMPTY_LOAD_FORM, MAX_QUANTITY, validateLoad, type LoadErrors, type LoadField, type LoadForm } from './loadValidation'
import { useLoadPallet } from './useOperations'

interface Props {
  open: boolean
  /** Pre-selected destination, e.g. when opened from a free cell. */
  initialLocation: string | null
  /** Current (polled) map locations: the destination list always shows what's free now. */
  locations: MapLocation[]
  onClose: () => void
  onLoaded: (location: string) => void
}

/**
 * Load = palletize at A1, then the shuttle moves the pallet to the chosen free storage location.
 * Mount it with a `key` per opening so the form starts empty each time.
 */
export function LoadDialog({ open, initialLocation, locations, onClose, onLoaded }: Props) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const notify = useNotify()
  const mutation = useLoadPallet()

  const [form, setForm] = useState<LoadForm>({ ...EMPTY_LOAD_FORM, location: initialLocation ?? '' })
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<LoadErrors>({})
  const [generalError, setGeneralError] = useState<string | null>(null)

  const freeLocations = useMemo(
    () => locations.filter((l) => l.kind === 'STORAGE' && !l.is_occupied).map((l) => l.code),
    [locations],
  )
  const freeSet = useMemo(() => new Set(freeLocations), [freeLocations])

  const { errors: clientErrors, input } = validateLoad(form, freeSet)
  // Show client errors once the user has tried to submit. A destination that another session
  // just filled is shown at once, since the user couldn't otherwise know.
  const destinationTaken = form.location !== '' && !freeSet.has(form.location)
  const visibleError = (field: LoadField): string | undefined =>
    serverErrors[field] ??
    (submitted || (field === 'location' && destinationTaken) ? clientErrors[field] : undefined)

  const setField = (field: LoadField, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
    setServerErrors((current) => ({ ...current, [field]: undefined }))
  }

  const close = () => {
    if (!mutation.isPending) onClose()
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setGeneralError(null)
    if (!input || mutation.isPending) return

    mutation.mutate(input, {
      onSuccess: (result) => {
        const where = result.pallet.location ?? input.location
        notify(`Pallet ${result.pallet.pallet_number} loaded into ${where}.`, 'success')
        onLoaded(where)
      },
      onError: (error) => {
        if (!isApiError(error)) {
          setGeneralError(errorMessage(error))
          return
        }
        const fieldErrors: LoadErrors = {}
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if (field in EMPTY_LOAD_FORM) fieldErrors[field as LoadField] = messages.join(' ')
        }
        const conflictField = CONFLICT_FIELD[error.code]
        if (conflictField) fieldErrors[conflictField] = error.detail
        setServerErrors(fieldErrors)
        // Keep a general message when nothing landed on a field (e.g. shuttle unavailable, 403, network).
        if (Object.keys(fieldErrors).length === 0 || error.fieldErrors.non_field_errors) setGeneralError(error.detail)
      },
    })
  }

  const disabled = mutation.isPending

  return (
    <Dialog open={open} onClose={close} fullScreen={fullScreen} fullWidth maxWidth="sm" aria-labelledby="load-dialog-title">
      <form onSubmit={onSubmit} noValidate>
        <DialogTitle id="load-dialog-title">Load pallet</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            The pallet is made up at A1, then the shuttle moves it to the destination.
          </DialogContentText>

          {generalError && (
            <Alert severity="error" sx={{ mb: 2 }} role="alert">
              {generalError}
            </Alert>
          )}
          {freeLocations.length === 0 && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Every storage location is occupied. Unload a pallet first.
            </Alert>
          )}

          <Stack spacing={2}>
            <TextField
              label="Pallet number"
              name="pallet_number"
              value={form.pallet_number}
              onChange={(e) => setField('pallet_number', e.target.value.toUpperCase())}
              error={Boolean(visibleError('pallet_number'))}
              helperText={visibleError('pallet_number') ?? 'e.g. PAL-0100. Letters are stored in capitals.'}
              required
              disabled={disabled}
              autoFocus
              slotProps={{ htmlInput: { maxLength: 32, autoCapitalize: 'characters', spellCheck: false } }}
            />
            <TextField
              label="Barcode"
              name="barcode"
              value={form.barcode}
              onChange={(e) => setField('barcode', e.target.value)}
              error={Boolean(visibleError('barcode'))}
              helperText={visibleError('barcode')}
              required
              disabled={disabled}
              slotProps={{ htmlInput: { maxLength: 64, spellCheck: false, autoCapitalize: 'none' } }}
            />
            <TextField
              label="Item / product name"
              name="product_name"
              value={form.product_name}
              onChange={(e) => setField('product_name', e.target.value)}
              error={Boolean(visibleError('product_name'))}
              helperText={visibleError('product_name')}
              required
              disabled={disabled}
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
            <TextField
              label="Quantity"
              name="quantity"
              value={form.quantity}
              onChange={(e) => setField('quantity', e.target.value)}
              error={Boolean(visibleError('quantity'))}
              helperText={visibleError('quantity') ?? `1 to ${MAX_QUANTITY.toLocaleString()}`}
              required
              disabled={disabled}
              slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*' } }}
            />
            <TextField
              select
              id="load-location" // needed so the select's combobox is labelled
              label="Destination location"
              name="location"
              value={form.location}
              onChange={(e) => setField('location', e.target.value)}
              error={Boolean(visibleError('location'))}
              helperText={visibleError('location') ?? `${freeLocations.length} free storage locations`}
              required
              disabled={disabled}
            >
              {/* Keep a selection that has just been taken, so the error explains what happened. */}
              {destinationTaken && (
                <MenuItem value={form.location} disabled>
                  {form.location} (occupied)
                </MenuItem>
              )}
              {freeLocations.map((code) => (
                <MenuItem key={code} value={code}>
                  {code}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={close} disabled={disabled}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={disabled || freeLocations.length === 0}>
            {disabled ? 'Loading…' : 'Load pallet'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
