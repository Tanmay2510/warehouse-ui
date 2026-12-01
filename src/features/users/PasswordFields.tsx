import { Button, IconButton, InputAdornment, Stack, TextField } from '@mui/material'
import { useState } from 'react'
import { VisibilityIcon, VisibilityOffIcon } from '../../components/icons'
import { generatePassword, PASSWORD_MAX, PASSWORD_MIN } from './userValidation'

interface Props {
  password: string
  confirm: string
  onChange: (password: string, confirm: string) => void
  errors: { password?: string; confirm?: string }
  disabled?: boolean
  label?: string
}

/** Password + confirmation, with show/hide and a generator (the admin then passes it on). */
export function PasswordFields({ password, confirm, onChange, errors, disabled, label = 'Password' }: Props) {
  const [visible, setVisible] = useState(false)
  const type = visible ? 'text' : 'password'

  const toggle = (
    <InputAdornment position="end">
      <IconButton
        aria-label={visible ? 'Hide password' : 'Show password'}
        onClick={() => setVisible((v) => !v)}
        edge="end"
        size="small"
      >
        {visible ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
      </IconButton>
    </InputAdornment>
  )

  return (
    <Stack spacing={2}>
      <TextField
        label={label}
        name="new-password"
        type={type}
        autoComplete="new-password"
        value={password}
        onChange={(e) => onChange(e.target.value, confirm)}
        error={Boolean(errors.password)}
        helperText={errors.password ?? `${PASSWORD_MIN}–${PASSWORD_MAX} characters, no spaces`}
        required
        disabled={disabled}
        slotProps={{ input: { endAdornment: toggle }, htmlInput: { maxLength: PASSWORD_MAX, spellCheck: false, autoCapitalize: 'none' } }}
      />
      <TextField
        label={`Confirm ${label.toLowerCase()}`}
        name="confirm-password"
        type={type}
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => onChange(password, e.target.value)}
        error={Boolean(errors.confirm)}
        helperText={errors.confirm}
        required
        disabled={disabled}
        slotProps={{ htmlInput: { maxLength: PASSWORD_MAX, spellCheck: false, autoCapitalize: 'none' } }}
      />
      <Button
        size="small"
        sx={{ alignSelf: 'flex-start' }}
        disabled={disabled}
        onClick={() => {
          const generated = generatePassword()
          setVisible(true) // so it can be read and passed on
          onChange(generated, generated)
        }}
      >
        Generate a password
      </Button>
    </Stack>
  )
}
