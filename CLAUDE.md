# CLAUDE.md — warehouse-ui

Frontend for the warehouse management take-home. The full brief is in [docs/BRIEF.md](docs/BRIEF.md);
read it before making product decisions. Current state, decisions and the task list live in
[context.md](context.md) — read it at the start of every session and update it as work lands.

## Stack

- React 19 + TypeScript + Vite
- MUI (`@mui/material`, Emotion) for components and responsive layout
- TanStack Query for all server state (fetching, polling, mutations, cache invalidation)
- React Router for pages; Recharts for the auditor occupancy chart
- Playwright (Chromium) for end-to-end tests
- Node.js 20 (document it in README and `engines`)

The API is a separate Django REST Framework repository:
https://github.com/Tanmay2510/warehouse-api, hosted at `https://warehouse-api-gfal.onrender.com`
(it cold-starts in about a minute; locally it runs at `http://127.0.0.1:8000`). **Use
[docs/API.md](docs/API.md) for every endpoint, payload and error code.** Don't guess shapes. If
the API changes, update docs/API.md.

## Rules

1. **The API is the authority for permissions.** The UI only hides or disables actions the
   current role cannot perform. Never rely on the UI for access control, and always handle
   403/401 responses from the API gracefully (clear message, no crash, logout on 401).
2. **Poll the warehouse map every 3 seconds** (TanStack Query `refetchInterval: 3000`) so changes
   from other sessions appear within the brief's 5-second limit. Also invalidate the map query
   right after the user's own load/unload succeeds.
3. **Mobile responsive.** Every page must work at phone width (~360px) and desktop. Use MUI
   breakpoints / `Grid` / `Stack`; no horizontal page scroll; the 5×5 map must fit on a phone.
4. **No secrets or passwords in the repo.** Demo credentials come from `EVAL_*` env vars
   (tests read them at runtime). Only placeholders in `.env.example`. Never commit `.env*` files
   other than `.env.example`, and never log credentials or tokens.
5. **Read the API URL from env.** Use `import.meta.env.VITE_API_BASE_URL`; map the evaluator's
   `API_BASE_URL` / `REACT_APP_API_BASE_URL` into it in `vite.config.ts`. No hard-coded API hosts.
6. **Commit after each working slice.** A slice = one feature that builds, lints and works
   end to end. Small, descriptive commits; update context.md in the same commit.

## Domain essentials (from the brief)

- 5×5 grid, columns A–E, rows 1–5. **A1 is the transfer point**, not storage; 24 storage
  locations, one pallet each.
- Map: green = free, red = occupied, plus a text/icon indicator (not colour alone); A1 visually
  distinct; legend; clicking an occupied cell shows pallet details.
- Roles: **admin** (everything, user management), **auditor** (read-only + dashboard),
  **technician** (load/unload). All roles see map, pallet details and shuttle status.
- Load dialog: pallet number, barcode, item name, quantity, destination location.
- Unload: select an occupied location → pallet returns to A1 and leaves stock.
- Auditor dashboard: occupied/free counts + 7-day occupancy chart.

## Evaluation conventions (must keep working)

- `npm install`, `npm start` (honours `HOST` and `PORT`), `npm test` (noninteractive Playwright).
- Playwright: Chromium only; `baseURL` from `UI_BASE_URL` / `BASE_URL`; reporters
  `list` + full `json` respecting `PLAYWRIGHT_JSON_OUTPUT_FILE`; **no `webServer`** block
  (the evaluator starts both servers).
- Tests read `EVAL_ADMIN_USERNAME`/`_PASSWORD`, `EVAL_AUDITOR_*`, `EVAL_TECHNICIAN_*`.
- Root docs required: `README.md`, `DESIGN.md`, `AI_USAGE.md`, `.env.example`.

## Commands

- `npm start` / `npm run dev`: dev server (honours `HOST`, `PORT` and the API URL variables)
- Local development needs the API running locally on `127.0.0.1:8000` with
  `CORS_ALLOWED_ORIGINS` set to the UI origin. The hosted API doesn't allow localhost origins.
- `npm run build` — type-check + production build
- `npm run lint` — ESLint
- `npm test` — Playwright suite (to be added)

## Working style

- Keep API calls in one client module; components use query/mutation hooks, not raw `fetch`.
- Show clear success/failure feedback for every mutation (e.g. MUI Snackbar), surfacing the
  API's error message.
- Before saying a slice is done: `npm run build` and `npm run lint` pass, and the flow was
  checked in the browser (desktop and mobile width).
