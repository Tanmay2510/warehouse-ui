# context.md — warehouse-ui

Living status file. Update it in the same commit as each slice.

## Goal

Build the React + TypeScript frontend of a warehouse management system (brief:
[docs/BRIEF.md](docs/BRIEF.md)) that talks to a separate Django REST Framework API. It must let
admins, auditors and technicians log in and use the 5×5 warehouse map, load/unload pallets,
view shuttle status, view the auditor dashboard and (admin) manage users — on desktop and
mobile — with a reproducible Playwright suite and hosted demo.

**Deadline: 2026-12-01, 11:59 pm** (submission via the Google Form).

## Decisions

| # | Decision | Reason |
|---|----------|--------|
| 1 | React + TS + Vite, MUI, TanStack Query, React Router, Recharts, Node 20 | Given stack; already in `package.json` |
| 2 | API is the authority for permissions; UI only hides/disables actions by role | Brief requires backend enforcement; UI hiding is convenience only |
| 3 | Poll the map every 3 s (`refetchInterval: 3000`) + invalidate after own mutations | Meets the 5-second cross-session requirement with margin |
| 4 | Mobile-first responsive layout with MUI breakpoints | Brief requires desktop and mobile use |
| 5 | API base URL from `VITE_API_BASE_URL`, mapped from `API_BASE_URL` / `REACT_APP_API_BASE_URL` | Evaluator supplies these; no hard-coded hosts |
| 6 | No secrets in the repo; tests read `EVAL_*` env vars; `.env.example` has placeholders only | Brief forbids committed passwords |
| 7 | Commit after each working slice | Keeps history reviewable and always-runnable |
| 8 | Playwright: Chromium only, list + JSON reporter, no `webServer` | Evaluator conventions |

| 9 | Backend is [warehouse-api](https://github.com/Tanmay2510/warehouse-api), hosted at `https://warehouse-api-gfal.onrender.com`; full contract in [docs/API.md](docs/API.md) | Single reference for endpoints and shapes |
| 10 | JWT auth: keep access + refresh tokens; on 401 refresh once (single in-flight refresh, tokens rotate), else log out; logout calls `/api/auth/logout/` | Matches the API (15 min access, 12 h rotating refresh) |
| 11 | Show the API's `detail` and map `field_errors` onto form fields; on 409 `stale_state`, refetch the map | The API uses one error shape everywhere |
| 12 | Unload sends `{location, pallet_id}` for the pallet the user saw | The API rejects the unload if the location now holds a different pallet |
| 13 | Hide admin-row actions (role change, deactivate, others' password reset) in user admin | The API protects admin accounts. Hiding them avoids actions that are certain to fail. |
| 14 | Dashboard chart uses `/dashboard/history/?days=7` and shows its `definition` text (UTC days) | The API defines the daily values |
| 15 | API URL: `vite.config.ts` takes the first non-empty of `API_BASE_URL`, `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL` (trailing `/` stripped) and defines it as `import.meta.env.VITE_API_BASE_URL`; without one, the UI uses `http://127.0.0.1:8000` | Evaluator conventions. The value is fixed at build time, so the hosted build needs it set. |
| 16 | `npm start` = `vite`. `HOST`/`PORT` go to `server` and `preview` in `vite.config.ts`, with `strictPort` when `PORT` is set | The evaluator gives a port and expects the server on that exact port |
| 17 | Access token only in memory; refresh token in localStorage (`warehouse.refreshToken`). After a reload the first request refreshes. | The user asked for this. It survives reloads and keeps the short-lived token out of storage. Trade-off: a refresh token in localStorage can be read by XSS. |
| 18 | One refresh at a time: a shared promise per tab plus a Web Lock (`navigator.locks`) across tabs, and one retry if another tab rotated the token meanwhile | Refresh tokens rotate and the old one is blacklisted, so parallel refreshes would sign the user out |
| 19 | A rejected refresh clears the tokens and shows "Your session has ended" on the login page. Network errors and 5xx never sign the user out. | A cold start or a network blip must not end the session |
| 20 | Signing out in one tab signs out all tabs (`storage` event); signing in elsewhere picks up the session | One shared refresh token per browser |
| 21 | Auth state = TanStack Query `['auth','me']` (refetched on focus when older than 60 s) plus an `AuthProvider` context. Status: `loading`, `authenticated`, `anonymous` or `error` (server unreachable, with a retry button). | Role changes made by an admin show up without a reload |
| 22 | Nav items and route roles come from one table (`src/app/navigation.ts`). A role without access sees a "Not available for your role" page rather than a silent redirect. | The nav and the routes can't drift apart, and the reason is clear to the user |
| 23 | Nav: AppBar links at `md`+; below `md`, a hamburger opens a temporary Drawer. The role chip is always visible. | Mobile responsive |
| 24 | Queries don't retry on 4xx, retry network/5xx errors twice; mutations never retry | Retrying a 403 or 409 can't succeed, and a retried mutation could double-load |
| 25 | Icons are inline `createSvgIcon` paths, not `@mui/icons-material` | Only a few icons are needed, so there's no extra dependency |
| 26 | Map layout: columns A–E across, rows 1–5 down, so A1 is top-left; row and column headers are shown | Matches the location codes, and the transfer point sits in a corner |
| 27 | Cell state shown three ways: colour (green free / red occupied / blue-grey A1), a text label in every cell ("Free" / "Occupied" / "Transfer"), and border style (dashed for A1). Each cell's `aria-label` says it too ("B2, occupied by pallet PAL-0025"). | The brief says colour must not be the only cue |
| 28 | Every cell is a button. Occupied cells show pallet details; free cells and A1 show a short explanation. | Free cells will hold "Load here" in the load slice |
| 29 | The selected location is in the URL (`/map?location=B2`) | Survives reloads and can be linked to or deep-linked in tests |
| 30 | Details: a side panel at `md`+, a bottom sheet (Drawer) below it | Keeps the whole grid visible on desktop and works by thumb on phones |
| 31 | Map query polls every 3 s with `refetchIntervalInBackground: false` (refetch on focus catches up). The location-detail query key includes the pallet id from the map, so the detail refetches by itself when the map shows a different pallet. | Meets the 5 s rule, and an open panel can't show a pallet that has left |
| 32 | A refresh error with data already shown gives a warning banner and keeps the last map. Only a first-load failure shows the full error page. | Brief outages (e.g. a cold start) shouldn't blank the map |
| 33 | Test hooks: `data-testid="location-XX"` with `data-state="free|occupied|transfer"`, plus `location-details`, `map-summary`, `map-updated-at` and `notification` | Stable selectors for Playwright |
| 34 | Load entry points: a "Load pallet" button in the map header, and "Load pallet here" on a free cell's details (destination pre-selected). Unload: "Unload pallet" on an occupied cell's details, then a confirmation dialog naming the pallet, item and quantity. Only shown to technicians and admins; auditors see "Your role can view stock but not load or unload." | Brief workflows. Unload is irreversible from the UI, so it is confirmed. |
| 35 | The load form checks the same rules as the API before sending (`loadValidation.ts`: trim, pallet number upper-cased, charsets, lengths, quantity 1–100,000, destination must be free and not A1). Errors appear after the first submit attempt. The API's `field_errors` and the 409s `duplicate_pallet`, `duplicate_barcode` and `location_occupied` go on the matching field; anything else shows as an alert in the dialog. | Fast feedback, with the API still the authority |
| 36 | The destination list is built from the live (polled) map and offers only free storage locations. If the chosen one is filled by another session while the dialog is open, it shows "(occupied)" and an error at once. | Prevents a doomed submit and explains why |
| 37 | Mutations refetch the warehouse queries on settle, success or error | Shows the result, or the reason for a conflict, straight away |
| 38 | Unload sends the `pallet_id` the user saw. A 409 state conflict (`location_empty`, `stale_state`, …) closes the dialog with "Nothing was unloaded. <detail>". Other errors (network, 5xx) keep the dialog open with the message so the user can retry. | Never unload a pallet the user didn't choose, and say clearly that nothing happened |
| 39 | Feedback via one app-wide snackbar (`useNotify`): successes close after 6 s, errors after 10 s | The brief asks for clear success/failure messages. Errors closed only by hand lingered under unrelated dialogs during testing. |
| 40 | After a load, the new location is selected, so its details show the result. The load dialog goes full-screen below `sm`, and the form remounts (new `key`) on every opening. | Visible outcome, usable on phones, no leftover input |
| 41 | Shuttle page: identifier, status chip (label + description, not colour alone), battery bar with %, "Low battery" at ≤ 20 %, last-updated time. It warns that stock operations are refused while the shuttle is CHARGING, ERROR or OFFLINE. Polled every 10 s, read-only. | Brief: show the stored values for all roles; editing isn't required |
| 42 | Dashboard: four stat tiles (occupied with %, free, units in stock / distinct products, today's and the 7-day loads/unloads), the 7-day chart, stock by product, the 5 longest-stored pallets, the last 10 movements, and a pallet search (pallet number / barcode / item; in stock / unloaded / all; debounced 300 ms; first 100 rows). Polled every 15 s. | "Current statistics" plus useful inspection info. Unloaded pallets stay searchable. |
| 43 | History chart = a stacked bar per UTC day: occupied on the baseline, free stacked on top up to capacity 24. Today is labelled "Today" (it equals the live map). The API's `definition` text is shown under the chart. | Part-to-whole of a fixed capacity. The meaning of the daily values comes from the API. |
| 44 | Chart colours keep the map's meaning (red occupied, green free) but use a dark red `#b3261e` and a light green `#5fb865`. The map's mid-tones failed the dataviz colour-blind check (deutan ΔE 4.2); this pair passes (ΔE 19.4). The light green is under 3:1 contrast, so the chart always has a legend, a hover tooltip (occupied, free, loads, unloads) and a Chart/Table toggle. | Colour-blind safe, and colour is never the only way to read the values |
| 45 | Load/unload also refetch the dashboard queries (`['dashboard']`) | Admins can operate stock and view the dashboard |
| 46 | Light theme only | Time; MUI dark mode would need the chart colours re-validated against a dark surface |
| 47 | Users page (admin): table on `md`+, cards on phones; each user shows role, access (Active / No access) and last sign-in. List sorted active first, then admin → technician → auditor, then username. | Usable on both sizes |
| 48 | Row actions appear only where the API allows them. Admin rows can't be edited or deactivated, and an admin row offers only "Change my password", on your own row. Non-admins get "Edit role and name", "Reset password" and "Remove/Restore access". An admin row for someone else shows "Protected". | The API protects admins; offering certain-to-fail actions is confusing |
| 49 | Roles assignable in the UI: Technician and Auditor only | API rule: admins are provisioned by seeding |
| 50 | "Remove access" = deactivate, never delete, with a confirmation explaining it takes effect on their next request and can be undone | The brief's "remove user access", keeping history intact |
| 51 | Password forms: password + confirmation, show/hide, a "Generate a password" button (20 chars, `crypto.getRandomValues`), and client checks of 12–128 chars, no whitespace, match. The API's strength checks (common, numeric, similar to username) come back as field errors. | Fast feedback on the simple rules; the API stays the authority |
| 52 | Changing your own password signs you out at once, with a message | The API revokes all that user's refresh tokens, so the session would otherwise end silently within 15 min |
| 53 | One `splitApiError` helper puts API field errors on known fields; anything else (403, 409, network) becomes the dialog's general alert | Same error handling in every form |
| 54 | Playwright: Chromium only, `workers: 1`, no retries, no `webServer`; reporters `list` + full `json` (`PLAYWRIGHT_JSON_OUTPUT_FILE`, default `playwright-report/results.json`); `baseURL` from `UI_BASE_URL` / `BASE_URL`; traces and screenshots kept on failure | Evaluator conventions. The tests share one warehouse, so they run one at a time. |
| 55 | Tests work through the real UI and confirm outcomes through an independent API session; that session also plays "another user" for the 5 s and stale-unload checks, and calls the API directly to prove backend 403s | A green test means the database changed, and permissions are enforced by the API, not just hidden |
| 56 | Repeatable data: unique pallet numbers and usernames per run, pallets created by a test unloaded in `afterEach`, locations chosen from the live map. Credentials only from `EVAL_*`, failing fast with a clear message if unset. | Re-runnable on the same DB; no secrets in the repo |
| 57 | `tsconfig.e2e.json` (referenced from `tsconfig.json`) so `npm run build` also type-checks the tests | Catches test type errors before a run |
| 58 | Responsive targets: 320px phones up to 1440px desktop, plus phones held sideways. Map cell text uses container query units (`containerType: inline-size`, `clamp(…, cqi, …)`), so "Occupied" fits a 45px cell at 320px and grows on larger screens; the pallet number shows only in cells ≥ 64px wide (`@container`). | The cell-label overflow at 320px was the main breakage |
| 59 | Map details as a side panel from **720px** (300px panel, 340px from `md`), a bottom sheet below that (max 560px wide, with a bottom safe-area inset) | Tablets (768px) had a full-width sheet covering the grid |
| 60 | The grid's width is capped by viewport height: `clamp(280px, (100dvh − 150px) × 1.1, 640px)`. On screens ≤ 500px tall the AppBar is 48px. | A phone held sideways fits most of the floor |
| 61 | Touch screens (`@media (pointer: coarse)`) get 44px minimums for Button, IconButton, ToggleButton, MenuItem and the logo link, set in the theme; mouse layouts keep MUI's compact sizes | WCAG 2.5.5 tap targets without bloating desktop |

## Done

- Vite + React + TS scaffold with dependencies installed (MUI, TanStack Query, React Router,
  Recharts, Playwright)
- CLAUDE.md and context.md
- API contract recorded in docs/API.md (the hosted API's `/health/` returned ok on 2026-12-01)
- **Slice: config + auth + shell**
  - `vite.config.ts` env mapping (HOST/PORT, API URL precedence)
  - `npm start`, `engines.node >= 20.19` (Vite 8 needs it)
  - `.env.example`; `.gitignore` covers `.env*` and Playwright output
  - Template files removed
  - API client (`src/api/client.ts`): bearer token, refresh on 401, `ApiError` parsed from `{code, detail, field_errors}`
  - `AuthProvider` / `useAuth`
  - Login page: API messages, field errors, cold-start hint after 4 s, redirect back to the requested page
  - `RequireAuth` / `RequireRole`; `AppShell` with the responsive nav
  - Placeholder pages: map, shuttle, dashboard, users
  - Checked: `npm run build` and `npm run lint` are clean. The API URL precedence and trailing-slash stripping were checked in built bundles.
  - Checked in the browser against a local API (seeded with throwaway `EVAL_*` passwords):
    - a signed-out visit to `/dashboard` goes to `/login` and comes back after sign-in;
    - a wrong password shows the API's message;
    - an auditor's nav has no Users, and `/users` shows the role page;
    - a reload restores the session through one refresh;
    - an invalid refresh token gives "session ended";
    - two parallel 401s share one refresh and both retry successfully;
    - a 403 is parsed without signing out;
    - at 375px the drawer works with no horizontal scroll, and sign-out from it revokes the token.
  - Not yet checked: technician and admin sign-in in the browser (same code path), and anything against the hosted API.
    The hosted API sends no CORS header for localhost, so local development uses a local API.

- **Slice: warehouse map** (`src/features/map/*`, `src/api/warehouse.ts`, `src/pages/MapPage.tsx`)
  - 5×5 grid, legend, occupied/free summary and "updated" time
  - Details panel / bottom sheet; 3 s polling
  - Checked: build and lint clean. In the browser, against a local API, as the technician (whose nav
    correctly shows only Map + Shuttle):
    - the seeded map renders correctly;
    - B2's details include "Loaded by";
    - after an unload of B2 and a load into C1 from a separate admin API session, the UI showed both
      changes **2.2 s** after they finished, and the open B2 panel switched to "free" by itself;
    - the bottom sheet works at 375px;
    - at 360px no cell overflows and there's no horizontal scroll (padding and fonts were tightened
      after I found a 5px overflow there).

- **Slice: load & unload** (`src/features/operations/*`, `src/api/operations.ts`, `src/notifications/*`)
  - Checked: build and lint clean. In the browser, against a local API:
    - technician, load:
      - an empty submit shows an error on every field;
      - the destination list shows only the 8 free locations;
      - `pal-0024` is upper-cased, and the API's 409 duplicate shows on the pallet number field ("already stored at B1");
      - a valid load into B4 closes the dialog, shows a success message, turns B4 red, selects it, updates the count, and normalises the product name ("Steel bolts M8");
      - a destination filled by another session while the dialog is open is flagged at once;
    - technician, unload:
      - the confirmation names the pallet, item and quantity;
      - when another session emptied B4 before confirming, the API's 409 showed "Nothing was unloaded. B4 is already empty.";
      - a normal unload frees the cell and shows a success message;
    - phone: at 375px the load dialog is full-screen;
    - auditor: no Load/Unload buttons, plus the read-only note.
  - Fixed during testing:
    - the destination select had no accessible name (it needed an `id`);
    - errors no longer stay on screen until closed by hand.
  - Not tested by hand: `stale_state` (a *different* pallet now at the location; same code path as `location_empty`), `shuttle_unavailable` (the shuttle can't be changed from the API), and network failure during a mutation.

- **Slice: shuttle page + auditor dashboard** (`src/pages/ShuttlePage.tsx`, `src/pages/DashboardPage.tsx`, `src/features/dashboard/*`, `src/api/shuttle.ts`, `src/api/dashboard.ts`)
  - Checked: build and lint clean. In the browser as the auditor, against a local API:
    - shuttle shows SHUTTLE-01 / Idle / 87 %;
    - after setting the test DB to CHARGING / 15 %, the page showed Charging, the unavailable warning and "Low battery" within its 10 s refresh;
    - the API's matching 409 `shuttle_unavailable` has an empty `field_errors`, so the load dialog shows it as a general alert;
    - the dashboard tiles match the map (16/24);
    - today's bar equals the live map;
    - the tooltip shows the day's values;
    - the table view lists the 7 days;
    - recent activity lists this session's operations with the user who did each;
    - searching "race" with status Unloaded finds PAL-RACE-1 as "Left (via A1)" with both timestamps;
    - at 375px there's no page-level horizontal scroll (tables scroll inside their containers).
  - Fixed during testing: pallet-table cells wrapped short values; barcode and location now stay on one line.
  - Not tested by hand: a technician opening `/dashboard` (same `RequireRole` path as the auditor on `/users`, already tested).

- **Slice: user administration** (`src/pages/UsersPage.tsx`, `src/features/users/*`, `src/api/users.ts`)
  - Checked: build and lint clean. In the browser as the admin, against a local API:
    - the admin's nav shows all four pages;
    - creating `Demo_Auditor` gives the API's case-insensitive duplicate error on the username field;
    - `password1234` gives "This password is too common." on the password field;
    - a generated password (20 chars, no whitespace, confirmation filled) creates `sam.tech`;
    - menus: demo_admin (self) offers only "Change my password"; sam.tech offers edit/reset/remove;
    - changing the role to Auditor updates the row;
    - after Remove access the row shows "No access" and the API refuses sam.tech's sign-in (`no_active_account`);
    - Reset password catches a mismatched confirmation, then succeeds;
    - after Restore access, sam.tech signs in again as AUDITOR;
    - phone cards have no horizontal scroll;
    - changing my own password signed me out to /login with the message (demo passwords restored afterwards with `seed_demo`).
  - Fixed during testing:
    - a visually-hidden header used `width: 1`, which MUI reads as 100% and which caused a 2000px page scroll;
    - a Chip `<div>` was inside a `<p>` on the phone cards;
    - the reset-password message wrongly said "other sessions".
  - Not tested by hand: editing first/last name (same PATCH as role).

- **Slice: Playwright suite** (`playwright.config.ts`, `e2e/*`, `npm test`): 19 tests; approach, coverage and gaps in `e2e/README.md`
  - Results:
    - **19/19 passed** on a freshly migrated and seeded SQLite DB, with the UI started by `npm start` using `HOST`/`PORT`/`API_BASE_URL`. The JSON report showed expected 19, unexpected 0, flaky 0.
    - 19/19 again on a re-used DB.
    - The first draft had 2 failures from one wrong locator (the required field's name includes "*"); I fixed the test, not the app.
  - Learned: Vite 8 refuses a second dev server for the same project ("command lock"), so stop the preview server before `npm start` on another port.

- **Slice: responsive pass**
  - A script audited every page at 320, 768, 740×360 (landscape) and 1440px for page overflow, clipped text and small tap targets.
  - Found:
    - map labels clipped at 320px;
    - a cut-off dashboard search label;
    - 30px user-menu buttons and a 32px logo link;
    - a full-width bottom sheet on tablets covering the grid;
    - the "Load pallet" button wrapping onto two lines.
  - All fixed; the re-audit was clean at 320px (0 overflow, 0 clipped, 0 small targets on touch).
  - Added `e2e/responsive.spec.ts` (2 tests, 320px with touch). Full suite: 19 + 2 passed.

- **Slice: documentation**
  - `README.md`: overview, links, runtimes, run/seed/test commands, environment variables, demo usernames, recorded results, limitations.
  - `DESIGN.md`: interpretation, architecture and data model, workflows, permissions, assumptions, validation and failures, history-chart definition, responsive/accessibility, trade-offs, deferred work.
  - `AI_USAGE.md`: tools, workflow, verification, corrections, uncertainty.
  - Left as TODO for the author: the UI repo URL and the hosted UI URL (README); the API-side AI workflow and the author's own review notes (AI_USAGE).

- **Deployment**
  - UI on a Render static site from `render.yaml`: https://warehouse-ui-ooz8.onrender.com (author created the Blueprint and set the API's `CORS_ALLOWED_ORIGINS`).
  - Checked:
    - deep links are served;
    - the security headers are present;
    - assets are cached immutably;
    - the bundle contains the hosted API URL and matches the local build hash;
    - CORS allows the UI origin and refuses others;
    - a sign-in attempt from the hosted UI shows the API's own error.
  - Not checked by the agent: signed-in flows on the hosted demo (no hosted passwords).

## In progress

- Nothing

## Todo

- [ ] Fill in the UI repo link and hosted UI URL in the API's README (both are TODO there)
- [ ] Fill AI_USAGE author sections (API-side workflow, own review notes, hosted signed-in check)
- [ ] Record final commit SHAs for submission
