import { createTheme } from '@mui/material/styles'

/** Touch screens get 44px tap targets (WCAG 2.5.5); mouse layouts keep MUI's compact sizes. */
const TOUCH = '@media (pointer: coarse)'
const TAP = 44

export const theme = createTheme({
  palette: {
    primary: { main: '#1f4e79' },
    background: { default: '#f5f7fa' },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiButton: {
      styleOverrides: { root: { [TOUCH]: { minHeight: TAP } } },
    },
    MuiIconButton: {
      styleOverrides: { root: { [TOUCH]: { minWidth: TAP, minHeight: TAP } } },
    },
    MuiToggleButton: {
      styleOverrides: { root: { [TOUCH]: { minHeight: TAP, minWidth: TAP } } },
    },
    MuiMenuItem: {
      styleOverrides: { root: { [TOUCH]: { minHeight: TAP } } },
    },
  },
})
