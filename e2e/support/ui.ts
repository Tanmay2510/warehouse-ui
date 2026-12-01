import { expect, type Locator, type Page } from '@playwright/test'
import { credentials, type Role } from './env'

/** Sign in through the real login form, then wait until the app shell shows the role. */
export async function signIn(page: Page, role: Role, path = '/map') {
  const { username, password } = credentials(role)
  await page.goto(path)
  await expect(page).toHaveURL(/\/login/)
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByTestId('current-role')).toBeVisible()
  await expect(page).not.toHaveURL(/\/login/)
}

export function cell(page: Page, code: string): Locator {
  return page.getByTestId(`location-${code}`)
}

export function notification(page: Page): Locator {
  return page.getByTestId('notification')
}

/** Pick an option from an MUI select, found by its label, inside `scope`. */
export async function chooseOption(page: Page, scope: Locator, label: string | RegExp, option: string) {
  await scope.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}
