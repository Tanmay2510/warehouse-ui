import { expect, test } from '@playwright/test'
import { ApiSession } from './support/api'
import { signIn } from './support/ui'

test('the auditor dashboard shows current counts and a 7-day history that ends at the live state', async ({ page }) => {
  const admin = await ApiSession.login('admin')
  const map = await admin.map()
  await admin.dispose()

  await signIn(page, 'auditor', '/dashboard')

  await expect(page.getByTestId('stat-occupied')).toContainText(String(map.occupied))
  await expect(page.getByTestId('stat-occupied')).toContainText(`of ${map.storage_capacity}`)
  await expect(page.getByTestId('stat-free')).toContainText(String(map.free))

  await expect(page.getByTestId('history-chart')).toBeVisible()
  await expect(page.getByTestId('history-definition')).toContainText(/UTC day/i)

  // Table view: seven days, oldest first; today's row equals the live map.
  await page.getByRole('button', { name: 'Table' }).click()
  const rows = page.getByTestId('history-table').locator('tbody tr')
  await expect(rows).toHaveCount(7)
  const today = rows.last()
  await expect(today).toContainText('(today)')
  await expect(today.locator('td').nth(1)).toHaveText(String(map.occupied))
  await expect(today.locator('td').nth(2)).toHaveText(String(map.free))

  // Inspection sections are present.
  for (const id of ['stock-by-product', 'longest-stored', 'recent-movements', 'pallet-search']) {
    await expect(page.getByTestId(id)).toBeVisible()
  }
})

test('every role can see the shuttle status stored in the database', async ({ page }) => {
  const auditor = await ApiSession.login('auditor')
  const shuttle = (await (await auditor.get('/api/shuttle/')).json()) as { identifier: string; battery_pct: number }
  await auditor.dispose()

  await signIn(page, 'technician', '/shuttle')
  await expect(page.getByTestId('shuttle-identifier')).toHaveText(shuttle.identifier)
  await expect(page.getByTestId('shuttle-battery')).toHaveText(`${shuttle.battery_pct}%`)
  await expect(page.getByTestId('shuttle-status')).toBeVisible()
})
