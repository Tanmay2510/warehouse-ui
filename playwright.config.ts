import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests against a running UI and API (see e2e/README.md).
 *
 * - The evaluator starts both servers, so there's deliberately no `webServer` block.
 * - The tests change shared warehouse state (load/unload, users), so they run in one worker.
 *   Each test makes its own data (unique ids per run) and cleans up stock it created.
 */
const baseURL = process.env.UI_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:5173'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    // Full report (not failures only). The evaluator sets PLAYWRIGHT_JSON_OUTPUT_FILE.
    ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'playwright-report/results.json' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
