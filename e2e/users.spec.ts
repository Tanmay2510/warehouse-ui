import { expect, request, test } from '@playwright/test'
import { API_BASE_URL, runId } from './support/env'
import { chooseOption, notification, signIn } from './support/ui'

/**
 * User administration. The API never deletes users, so each run creates one uniquely named
 * technician (e2e_tech_<id>), which then stays in the database without access.
 */

async function apiLoginStatus(username: string, password: string): Promise<number> {
  const context = await request.newContext({ baseURL: API_BASE_URL })
  try {
    return (await context.post('/api/auth/token/', { data: { username, password } })).status()
  } finally {
    await context.dispose()
  }
}

test('admin creates a technician, removes their access and restores it', async ({ page }) => {
  const username = runId('e2e_tech').toLowerCase().replace('-', '_')
  const password = `E2e-${runId('pw')}-Strong`

  await signIn(page, 'admin', '/users')

  // Create.
  await page.getByRole('button', { name: 'Add user' }).click()
  const form = page.getByRole('dialog', { name: 'Add user' })
  await form.getByLabel('Username').fill(username)
  await chooseOption(page, form, /Role/, 'Technician')
  await form.getByRole('textbox', { name: /^Password/ }).fill(password)
  await form.getByLabel('Confirm password').fill(password)
  await form.getByRole('button', { name: 'Create user' }).click()
  await expect(form).toBeHidden()
  await expect(notification(page)).toContainText(`Created ${username} as Technician`)

  const row = page.getByTestId(`user-row-${username}`)
  await expect(row).toContainText('Technician')
  await expect(row).toContainText('Active')
  expect(await apiLoginStatus(username, password)).toBe(200)

  // Remove access: the API then refuses their sign-in.
  await page.getByRole('button', { name: `Actions for ${username}` }).click()
  await page.getByRole('menuitem', { name: 'Remove access' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Remove access' }).click()
  await expect(row).toContainText('No access')
  expect(await apiLoginStatus(username, password)).toBe(401)

  // Restore (tidy) and confirm sign-in works again.
  await page.getByRole('button', { name: `Actions for ${username}` }).click()
  await page.getByRole('menuitem', { name: 'Restore access' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Restore access' }).click()
  await expect(row).toContainText('Active')
  expect(await apiLoginStatus(username, password)).toBe(200)

  // Leave the test account without access, so repeated runs don't add usable accounts.
  await page.getByRole('button', { name: `Actions for ${username}` }).click()
  await page.getByRole('menuitem', { name: 'Remove access' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Remove access' }).click()
  await expect(row).toContainText('No access')
})

test('admin form shows API validation on the right fields', async ({ page }) => {
  await signIn(page, 'admin', '/users')
  await page.getByRole('button', { name: 'Add user' }).click()
  const form = page.getByRole('dialog', { name: 'Add user' })

  // Client checks before anything is sent.
  await form.getByRole('button', { name: 'Create user' }).click()
  await expect(form.getByText('Enter a username.')).toBeVisible()
  await expect(form.getByText('Choose a role.')).toBeVisible()
  await form.getByRole('textbox', { name: /^Password/ }).fill('short')
  await expect(form.getByText('At least 12 characters.')).toBeVisible()

  // The API's password strength check comes back on the password field.
  await form.getByLabel('Username').fill(runId('e2e_weak').toLowerCase().replace('-', '_'))
  await chooseOption(page, form, /Role/, 'Auditor')
  await form.getByRole('textbox', { name: /^Password/ }).fill('password1234')
  await form.getByLabel('Confirm password').fill('password1234')
  await form.getByRole('button', { name: 'Create user' }).click()
  await expect(form.getByText(/too common/i)).toBeVisible()
  await expect(form).toBeVisible()
})

test('admin accounts are protected in the UI as they are in the API', async ({ page }) => {
  await signIn(page, 'admin', '/users')
  const adminRow = page.locator('[data-testid^="user-row-"]', { hasText: 'You' })
  await adminRow.getByRole('button', { name: /^Actions for / }).click()
  const items = page.getByRole('menuitem')
  await expect(items).toHaveCount(1)
  await expect(items).toHaveText('Change my password')
})
