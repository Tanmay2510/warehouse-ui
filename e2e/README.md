# End-to-end tests (Playwright)

The tests drive the real UI in Chromium against the real API and database. Nothing is mocked.

## Running

Start the API (seeded with `python manage.py seed_demo`) and the UI first. Playwright doesn't
start servers. Then:

```bash
export EVAL_ADMIN_PASSWORD='…' EVAL_AUDITOR_PASSWORD='…' EVAL_TECHNICIAN_PASSWORD='…'   # same values the API was seeded with
export UI_BASE_URL=http://127.0.0.1:5173      # or BASE_URL; this is the default
export API_BASE_URL=http://127.0.0.1:8000     # also the default
npx playwright install chromium               # once
npm test
```

| Variable | Used for | Default |
| --- | --- | --- |
| `UI_BASE_URL` / `BASE_URL` | the page under test | `http://127.0.0.1:5173` |
| `API_BASE_URL` (or `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL`) | API sessions used to arrange data, act as "another user", check backend permissions, and clean up | `http://127.0.0.1:8000` |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_USERNAME` | demo accounts | `demo_admin`, `demo_auditor`, `demo_technician` |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_PASSWORD` | demo passwords (**required**; never committed) | none: a test fails with a clear message if unset |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | full JSON report | `playwright-report/results.json` |

Reporters: `list` on the console plus a full JSON report. Traces and screenshots are kept for failed tests in `test-results/`.

## Approach

- **Through the UI, checked against the API.** Each workflow is done the way a user would do it
  (real login form, dialogs, menus). The outcome is asserted both on screen and, where it
  matters, through an independent API session, so a green test means the change really
  happened in the database.
- **Two sessions for concurrency.** The browser is one user; an API session is "another user".
  That's how the 5-second cross-session update and the stale-unload refusal are tested.
- **Backend permissions tested directly.** The UI only hides actions, so one test calls the API
  as the auditor and the technician and expects 403s.
- **Repeatable data.**
  - Pallet numbers and usernames are unique per run (`runId`).
  - Pallets a test loads are unloaded again in `afterEach` even if the test failed.
  - Tests pick free or occupied locations from the live map instead of assuming the seed layout.
  - The suite needs at least one free and one occupied storage location; the seed leaves 8 free.
- **Serial.** The tests share one warehouse, so `workers: 1`.

## Coverage (21 tests)

| File | What it checks |
| --- | --- |
| `auth.spec.ts` | redirect to login and back; wrong password shows the API message and stores no token; the session survives a reload; sign-out ends it; per-role navigation (3 roles); role-restricted URLs show "Not available for your role"; **the API returns 403** for auditor load, technician dashboard/users, auditor users |
| `warehouse.spec.ts` | 25 cells with A1 as the transfer point, every cell's state and text matching the API, pallet details on select; technician **load → unload** through the dialogs with API confirmation; client validation and the API's duplicate-pallet 409 on the right field with no state change; **cross-session change visible within 5 s**; an unload refused when another session changed the location first; the auditor sees details but no stock actions |
| `dashboard-shuttle.spec.ts` | dashboard tiles match the live map; the chart and its UTC definition are shown; the table view has 7 days with today equal to the live map; inspection sections present; shuttle identifier and battery match the API (as the technician) |
| `responsive.spec.ts` | at 320px with touch: no page scrolls sideways, no map label is clipped, the nav is a menu drawer, details open as a bottom sheet and close, tap targets ≥ 44px |
| `users.spec.ts` | admin creates a technician (API sign-in then works), removes access (API sign-in refused), restores it; client checks and the API's "too common" password error on the field; admin rows offer only "Change my password" |

## Recorded results

| Date (UTC) | Environment | Result |
| --- | --- | --- |
| 2026-12-01 | Windows 10, Node 26, Chromium (Playwright 1.65.1); API at warehouse-api `fe9c7a0`, local SQLite **freshly migrated + `seed_demo`**; UI via `npm start` with `HOST`/`PORT` | **19 passed**, 0 failed, 0 skipped, 0 flaky (1.5 min). JSON stats: `expected 19, unexpected 0` |
| 2026-12-01 | same API, a database already used by earlier runs (re-run) | **19 passed** (1.6 min) |
| 2026-12-01 | after the responsive fixes, same fresh-seeded API | 19 passed, then the 2 new responsive tests passed |

The first run while writing the suite had 2 failures, both from a test locator: an exact
`Password` label doesn't match the required field's accessible name. I fixed the locator, not the app.

## Known gaps

- Not covered: tablet and landscape layouts (checked by hand at 768px and 740×360), the token-refresh-on-401 path (checked by hand
  in the browser), `shuttle_unavailable` (the API has no endpoint to change the shuttle), user
  name editing, changing your own password (it would change the demo admin's password).
- Each run leaves one deactivated `e2e_tech_*` user behind, because the API never deletes users.
- Run against the hosted demo only with care: the tests load and unload real stock there too
  (and clean up after themselves).
