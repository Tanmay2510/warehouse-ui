import { expect, test, type Page } from '@playwright/test'
import { cell, signIn } from './support/ui'

/** Phone layout at the narrowest common width, with touch input like a real phone. */
test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true })

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test('every page fits a 320px phone without sideways scrolling', async ({ page }) => {
  await signIn(page, 'admin')
  for (const path of ['/map', '/shuttle', '/dashboard', '/users']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await horizontalOverflow(page), `horizontal overflow on ${path}`).toBe(0)
  }

  // Map cell labels fit inside their cells (nothing clipped).
  await page.goto('/map')
  const clipped = await page.locator('[data-testid^="location-"][data-state]').evaluateAll((cells) =>
    cells.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.getAttribute('data-testid')),
  )
  expect(clipped).toEqual([])
})

test('on a phone the nav is a menu and details open as a bottom sheet', async ({ page }) => {
  await signIn(page, 'auditor')

  // Links are in the drawer, not the top bar.
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeHidden()
  await page.getByRole('button', { name: 'Open navigation menu' }).click()
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  await page.goto('/map')
  await cell(page, 'A1').click()
  const sheet = page.getByTestId('location-details')
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText('transfer point')
  await sheet.getByRole('button', { name: 'Close details' }).click()
  await expect(sheet).toBeHidden()

  // Tap targets are at least 44px on touch screens.
  const box = await page.getByRole('button', { name: 'Open navigation menu' }).boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)
})
