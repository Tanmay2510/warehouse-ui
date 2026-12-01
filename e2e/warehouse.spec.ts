import { expect, test } from '@playwright/test'
import { ApiSession } from './support/api'
import { runId } from './support/env'
import { cell, chooseOption, notification, signIn } from './support/ui'

/**
 * Map, load and unload. Every pallet created here has a unique number and is unloaded again in
 * afterEach (via the API) if a test stopped before doing it, so the suite can be re-run against
 * the same database.
 */

let admin: ApiSession
const created: string[] = []

test.beforeEach(async () => {
  admin = await ApiSession.login('admin')
})

test.afterEach(async () => {
  for (const palletNumber of created.splice(0)) await admin.unloadPallet(palletNumber)
  await admin.dispose()
})

test('the map shows all 25 locations, A1 as the transfer point, and matches the API', async ({ page }) => {
  await signIn(page, 'auditor')
  const map = await admin.map()

  await expect(page.locator('[data-testid^="location-"][data-state]')).toHaveCount(25)
  await expect(cell(page, 'A1')).toHaveAttribute('data-state', 'transfer')
  await expect(cell(page, 'A1')).toContainText('Transfer')
  await expect(page.getByTestId('map-summary')).toContainText(`${map.occupied} of ${map.storage_capacity}`)

  // Every storage cell's state and text label match the API (colour isn't the only cue).
  for (const location of map.locations.filter((l) => l.kind === 'STORAGE')) {
    const state = location.is_occupied ? 'occupied' : 'free'
    await expect(cell(page, location.code)).toHaveAttribute('data-state', state)
    await expect(cell(page, location.code)).toContainText(location.is_occupied ? 'Occupied' : 'Free')
  }

  // Selecting an occupied location shows its pallet.
  const occupied = map.locations.find((l) => l.is_occupied)!
  await cell(page, occupied.code).click()
  const details = page.getByTestId('location-details')
  await expect(details).toContainText(`Location ${occupied.code}`)
  await expect(details).toContainText(occupied.pallet!.pallet_number)
  await expect(details).toContainText(occupied.pallet!.barcode)
})

test('technician loads a pallet through the dialog, then unloads it', async ({ page }) => {
  const [destination] = await admin.freeLocations()
  const palletNumber = runId('E2E')
  created.push(palletNumber)

  await signIn(page, 'technician')
  await cell(page, destination).click()
  await page.getByTestId('location-details').getByRole('button', { name: 'Load pallet here' }).click()

  const dialog = page.getByRole('dialog', { name: 'Load pallet' })
  await dialog.getByLabel('Pallet number').fill(palletNumber.toLowerCase()) // stored upper-case
  await dialog.getByLabel('Barcode').fill(`${palletNumber}-BC`)
  await dialog.getByLabel('Item / product name').fill('  E2E   widgets  ')
  await dialog.getByLabel('Quantity').fill('42')
  await expect(dialog.getByRole('combobox', { name: /Destination location/ })).toHaveText(destination)
  await dialog.getByRole('button', { name: 'Load pallet' }).click()

  await expect(dialog).toBeHidden()
  await expect(notification(page)).toContainText(`Pallet ${palletNumber} loaded into ${destination}`)
  await expect(cell(page, destination)).toHaveAttribute('data-state', 'occupied')
  const details = page.getByTestId('location-details')
  await expect(details).toContainText(palletNumber)
  await expect(details).toContainText('E2E widgets') // whitespace collapsed by the API
  await expect(details).toContainText('42')

  // The API agrees.
  const afterLoad = (await admin.map()).locations.find((l) => l.code === destination)!
  expect(afterLoad.pallet?.pallet_number).toBe(palletNumber)

  // Unload with confirmation.
  await details.getByRole('button', { name: 'Unload pallet' }).click()
  const confirm = page.getByRole('dialog', { name: `Unload ${destination}?` })
  await expect(confirm).toContainText(palletNumber)
  await confirm.getByRole('button', { name: 'Unload pallet' }).click()

  await expect(notification(page)).toContainText(`Pallet ${palletNumber} unloaded from ${destination}`)
  await expect(cell(page, destination)).toHaveAttribute('data-state', 'free')
  expect((await admin.map()).locations.find((l) => l.code === destination)!.is_occupied).toBe(false)
})

test('the load form rejects bad input and a pallet that is already in stock', async ({ page }) => {
  const existing = await admin.occupiedLocation()
  const before = await admin.map()

  await signIn(page, 'technician')
  await page.getByRole('button', { name: 'Load pallet', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Load pallet' })

  // Client-side checks: nothing is sent.
  await dialog.getByRole('button', { name: 'Load pallet' }).click()
  await expect(dialog.getByText('Enter the pallet number.')).toBeVisible()
  await expect(dialog.getByText('Choose a destination.')).toBeVisible()
  await dialog.getByLabel('Quantity').fill('0')
  await expect(dialog.getByText(/Enter a number from 1 to/)).toBeVisible()

  // The API's 409 for a duplicate pallet lands on the pallet number field.
  const [free] = await admin.freeLocations()
  await dialog.getByLabel('Pallet number').fill(existing.pallet!.pallet_number)
  await dialog.getByLabel('Barcode').fill(runId('E2E-BC'))
  await dialog.getByLabel('Item / product name').fill('Duplicate test')
  await dialog.getByLabel('Quantity').fill('1')
  await chooseOption(page, dialog, /Destination location/, free)
  await dialog.getByRole('button', { name: 'Load pallet' }).click()
  await expect(dialog.getByText(new RegExp(`already .*${existing.code}`, 'i'))).toBeVisible()
  await expect(dialog).toBeVisible()

  // Nothing changed.
  expect((await admin.map()).occupied).toBe(before.occupied)
  await expect(cell(page, free)).toHaveAttribute('data-state', 'free')
})

test('changes made in another session appear on the map within 5 seconds', async ({ page }) => {
  const [destination] = await admin.freeLocations()
  const palletNumber = runId('E2E-X')
  created.push(palletNumber)

  await signIn(page, 'auditor')
  await expect(cell(page, destination)).toHaveAttribute('data-state', 'free')

  await admin.load(destination, palletNumber) // "another user"
  await expect(cell(page, destination)).toHaveAttribute('data-state', 'occupied', { timeout: 5_000 })

  await admin.unloadPallet(palletNumber)
  await expect(cell(page, destination)).toHaveAttribute('data-state', 'free', { timeout: 5_000 })
})

test('an unload is refused if the location changed after the user chose it', async ({ page }) => {
  const [destination] = await admin.freeLocations()
  const palletNumber = runId('E2E-S')
  created.push(palletNumber)
  await admin.load(destination, palletNumber)

  await signIn(page, 'technician', `/map?location=${destination}`)
  await page.getByTestId('location-details').getByRole('button', { name: 'Unload pallet' }).click()
  const confirm = page.getByRole('dialog', { name: `Unload ${destination}?` })
  await expect(confirm).toBeVisible()

  await admin.unloadPallet(palletNumber) // someone else gets there first
  await confirm.getByRole('button', { name: 'Unload pallet' }).click()

  await expect(notification(page)).toContainText('Nothing was unloaded')
  await expect(cell(page, destination)).toHaveAttribute('data-state', 'free')
})

test('an auditor sees pallet details but no load or unload actions', async ({ page }) => {
  const occupied = await admin.occupiedLocation()
  await signIn(page, 'auditor', `/map?location=${occupied.code}`)

  await expect(page.getByTestId('location-details')).toContainText(occupied.pallet!.pallet_number)
  await expect(page.getByText('Your role can view stock but not load or unload.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Load pallet|Unload pallet/ })).toHaveCount(0)
})
