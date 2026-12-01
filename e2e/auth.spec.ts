import { expect, test } from '@playwright/test'
import { ApiSession } from './support/api'
import { credentials, type Role } from './support/env'
import { signIn } from './support/ui'

test.describe('sign-in and session', () => {
  test('a signed-out visit is sent to login and returns to the requested page', async ({ page }) => {
    await signIn(page, 'auditor', '/dashboard')
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  })

  test('a wrong password shows the API error and stays signed out', async ({ page }) => {
    const { username } = credentials('technician')
    await page.goto('/login')
    await page.getByLabel('Username').fill(username)
    await page.getByLabel('Password', { exact: true }).fill('definitely-not-the-password')
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByRole('alert')).toContainText(/no active account|credentials/i)
    await expect(page).toHaveURL(/\/login/)
    expect(await page.evaluate(() => localStorage.getItem('warehouse.refreshToken'))).toBeNull()
  })

  test('the session survives a reload, and sign-out ends it', async ({ page }) => {
    await signIn(page, 'technician')
    await page.reload()
    await expect(page.getByTestId('current-role')).toHaveText('Technician')

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login/)
    await page.goto('/map')
    await expect(page).toHaveURL(/\/login/)
  })
})

const NAV_BY_ROLE: Record<Role, { visible: string[]; hidden: string[]; label: string }> = {
  admin: { label: 'Admin', visible: ['Warehouse map', 'Shuttle', 'Dashboard', 'Users'], hidden: [] },
  auditor: { label: 'Auditor', visible: ['Warehouse map', 'Shuttle', 'Dashboard'], hidden: ['Users'] },
  technician: { label: 'Technician', visible: ['Warehouse map', 'Shuttle'], hidden: ['Dashboard', 'Users'] },
}

test.describe('role-based navigation', () => {
  for (const [role, expected] of Object.entries(NAV_BY_ROLE) as [Role, (typeof NAV_BY_ROLE)[Role]][]) {
    test(`${role} sees only the pages for their role`, async ({ page }) => {
      await signIn(page, role)
      await expect(page.getByTestId('current-role')).toHaveText(expected.label)
      const nav = page.getByRole('navigation', { name: 'Main' })
      for (const name of expected.visible) await expect(nav.getByRole('link', { name })).toBeVisible()
      for (const name of expected.hidden) await expect(nav.getByRole('link', { name })).toHaveCount(0)
    })
  }

  test('opening a page by URL without the role shows a clear message', async ({ page }) => {
    await signIn(page, 'technician')
    await page.goto('/dashboard')
    await expect(page.getByText('Not available for your role')).toBeVisible()
    await page.goto('/users')
    await expect(page.getByText('Not available for your role')).toBeVisible()
  })
})

test.describe('the API enforces permissions, not just the UI', () => {
  test('auditor and technician are refused outside their role', async () => {
    const auditor = await ApiSession.login('auditor')
    const technician = await ApiSession.login('technician')
    try {
      const load = await auditor.post('/api/operations/load/', {
        pallet_number: 'E2E-FORBIDDEN',
        barcode: 'E2E-FORBIDDEN',
        product_name: 'x',
        quantity: 1,
        location: 'B2',
      })
      expect(load.status()).toBe(403)
      expect((await load.json()).code).toBeTruthy()

      expect((await technician.get('/api/dashboard/summary/')).status()).toBe(403)
      expect((await technician.get('/api/users/')).status()).toBe(403)
      expect((await auditor.get('/api/users/')).status()).toBe(403)
    } finally {
      await auditor.dispose()
      await technician.dispose()
    }
  })
})
