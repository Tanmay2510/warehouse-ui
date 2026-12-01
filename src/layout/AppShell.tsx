import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { HOME_PATH, NAV_ORDER } from '../app/navigation'
import { hasRole, ROLE_LABELS } from '../auth/roles'
import { useAuth, useCurrentUser } from '../auth/useAuth'
import { LogoutIcon, MenuIcon, WarehouseIcon } from '../components/icons'

const DRAWER_WIDTH = 264

/** Top bar with links on desktop (md and up). Below md the links move into a drawer opened from a menu button. */
export function AppShell() {
  const user = useCurrentUser()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const items = NAV_ORDER.filter((item) => hasRole(user.role, item.roles))
  const roleLabel = ROLE_LABELS[user.role]

  const signOut = () => {
    setDrawerOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="sticky" elevation={1}>
        <Toolbar sx={{ gap: 1, '@media (max-height: 500px)': { minHeight: 48 } }}>
          <IconButton
            color="inherit"
            edge="start"
            aria-label="Open navigation menu"
            aria-controls="mobile-nav"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            sx={{ display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>

          <Box
            component={NavLink}
            to={HOME_PATH}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              color: 'inherit',
              textDecoration: 'none',
              mr: 2,
              minWidth: 0,
              '@media (pointer: coarse)': { minHeight: 44 },
            }}
          >
            <WarehouseIcon aria-hidden />
            <Typography variant="h6" component="span" noWrap>
              Warehouse
            </Typography>
          </Box>

          <Box component="nav" aria-label="Main" sx={{ display: { xs: 'none', md: 'flex' }, gap: 0.5 }}>
            {items.map((item) => (
              <Button
                key={item.path}
                component={NavLink}
                to={item.path}
                color="inherit"
                sx={{ '&.active': { bgcolor: 'rgba(255, 255, 255, 0.18)' } }}
              >
                {item.label}
              </Button>
            ))}
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <Typography variant="body2" noWrap sx={{ display: { xs: 'none', sm: 'block' } }}>
            {user.username}
          </Typography>
          <Chip
            label={roleLabel}
            size="small"
            data-testid="current-role"
            sx={{ bgcolor: 'rgba(255, 255, 255, 0.18)', color: 'inherit' }}
          />
          <Button
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={signOut}
            sx={{ display: { xs: 'none', md: 'inline-flex' } }}
          >
            Sign out
          </Button>
        </Toolbar>
      </AppBar>

      <Drawer
        id="mobile-nav"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        sx={{ display: { md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}
      >
        <Box sx={{ px: 2, py: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }} noWrap>
            {user.username}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {roleLabel}
          </Typography>
        </Box>
        <Divider />
        <List component="nav" aria-label="Main">
          {items.map((item) => (
            <ListItemButton
              key={item.path}
              component={NavLink}
              to={item.path}
              onClick={() => setDrawerOpen(false)}
              sx={{ '&.active': { bgcolor: 'action.selected', fontWeight: 600 } }}
            >
              <ListItemText primary={item.label} />
            </ListItemButton>
          ))}
        </List>
        <Divider />
        <List>
          <ListItemButton onClick={signOut}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Sign out" />
          </ListItemButton>
        </List>
      </Drawer>

      <Container component="main" maxWidth="lg" sx={{ flexGrow: 1, py: { xs: 2, md: 3 }, px: { xs: 2, sm: 3 } }}>
        <Outlet />
      </Container>
    </Box>
  )
}
