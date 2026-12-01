# Warehouse Management — UI

React + TypeScript frontend for a small warehouse management system: a 5×5 floor (A1 is the
transfer point, the other 24 cells are storage), pallet load and unload, a shuttle status page,
an auditor dashboard with 7-day occupancy history, and admin user management. It talks to a
separate Django REST Framework API.

- **Design and decisions:** [DESIGN.md](DESIGN.md)
- **AI usage and verification:** [AI_USAGE.md](AI_USAGE.md)
- **API setup instructions (submitted version):** [warehouse-api README at `ca8cb3b`](https://github.com/Tanmay2510/warehouse-api/blob/ca8cb3b414575cedaf4021340ae2162e79c0e780/README.md)
- **API contract used by the UI:** [docs/API.md](docs/API.md)
- **End-to-end test approach and results:** [e2e/README.md](e2e/README.md)

| | |
| --- | --- |
| UI repository | https://github.com/Tanmay2510/warehouse-ui |
| API repository | https://github.com/Tanmay2510/warehouse-api (setup: its [README at the submitted commit](https://github.com/Tanmay2510/warehouse-api/blob/ca8cb3b414575cedaf4021340ae2162e79c0e780/README.md)) |
| Hosted UI | https://warehouse-ui-ooz8.onrender.com (Render static site, from [render.yaml](render.yaml)) |
| Browser login | https://warehouse-ui-ooz8.onrender.com/login |
| Hosted API | https://warehouse-api-gfal.onrender.com (health: `/health/`) |

## Features by role

All roles sign in and can see the warehouse map, pallet details and shuttle status.

| | Admin | Auditor | Technician |
| --- | :-: | :-: | :-: |
| Warehouse map, pallet details, shuttle | ✓ | ✓ | ✓ |
| Load / unload pallets | ✓ | – | ✓ |
| Dashboard (counts, 7-day history, inspection) | ✓ | ✓ | – |
| User administration | ✓ | – | – |

The API enforces every permission; the UI only hides what a role can't do (see DESIGN.md).

## Demo accounts

| Role | Username |
| --- | --- |
| Admin | `demo_admin` |
| Auditor | `demo_auditor` |
| Technician | `demo_technician` |

Passwords are **not** in this repository. Locally they are whatever you set in
`EVAL_*_PASSWORD` when seeding the API. Hosted passwords are submitted separately.

## Runtimes

- **Node.js ≥ 20.19** (Vite 8's minimum; declared in `package.json` `engines`). Developed and
  tested on Node 26.14 on Windows 10. Not separately tested on Node 20.
- Chromium via Playwright 1.65 for the tests.
- API: Python 3.12 (see the API README).

## Run locally

### 1. API

From the API repository (full instructions in its README):

```bash
python3.12 -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
export SQLITE_PATH="$PWD/db.sqlite3" CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173
export EVAL_ADMIN_PASSWORD='<disposable>' EVAL_AUDITOR_PASSWORD='<disposable>' EVAL_TECHNICIAN_PASSWORD='<disposable>'
python manage.py migrate --noinput
python manage.py seed_demo          # demo accounts + sample stock and 7 days of history; safe to repeat
python manage.py runserver 127.0.0.1:8000 --noreload
```

Use passwords of 12–128 characters with no whitespace.

### 2. UI

```bash
npm install
API_BASE_URL=http://127.0.0.1:8000 HOST=127.0.0.1 PORT=5173 npm start
```

Open http://127.0.0.1:5173 and sign in with a demo account.

- `npm start` and `npm run dev` start the Vite dev server. `HOST` and `PORT` are honoured; when
  `PORT` is set and busy, the server fails rather than moving to another port.
- Vite 8 allows one dev server per project folder; stop the other one before starting a second.
- `npm run build` type-checks (app and tests) and builds to `dist/`. `npm run lint` runs ESLint.

### Environment variables (UI)

| Variable | Purpose | Default |
| --- | --- | --- |
| `API_BASE_URL`, `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL` | API origin. The **first non-empty** of these, in this order, is used; a trailing `/` is removed. It's fixed at build/start time. | `http://127.0.0.1:8000` |
| `HOST`, `PORT` | dev/preview server address | Vite's defaults (`localhost:5173`) |

For local overrides copy [.env.example](.env.example) to `.env.local` (git-ignored). Real
values never go in the repository.

## Tests

```bash
npx playwright install chromium      # once
export EVAL_ADMIN_PASSWORD='…' EVAL_AUDITOR_PASSWORD='…' EVAL_TECHNICIAN_PASSWORD='…'
UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000 npm test
```

- `npm test` runs `playwright test`: Chromium, no interactive input, exit code ≠ 0 on failure.
- Both servers must already be running; the config has no `webServer`.
- Reporters: `list` plus a **full JSON report** written to `PLAYWRIGHT_JSON_OUTPUT_FILE`
  (default `playwright-report/results.json`).
- The tests read credentials only from `EVAL_*` (usernames default to the demo names).

**Recorded results (2026-12-01):**
- 19/19 passed against a freshly migrated and seeded SQLite API, with the UI started by
  `npm start` on a custom `HOST`/`PORT`. The JSON report showed 19 expected, 0 unexpected, 0 flaky.
- 19/19 again on a re-used database.
- After the responsive pass, the full suite plus 2 new phone-layout tests passed (21 tests in total).

Details, coverage and known gaps: [e2e/README.md](e2e/README.md).

## Deployment

The UI is a Render **static site** defined in [render.yaml](render.yaml) (New → Blueprint):
- build: `npm ci && npm run build` on Node 20.19;
- `VITE_API_BASE_URL` set to the hosted API;
- a rewrite of every path to `index.html`, so deep links work;
- security headers, and long caching for hashed assets.

The API's `CORS_ALLOWED_ORIGINS` on Render is set to `https://warehouse-ui-ooz8.onrender.com`.

## Project layout

```
src/
  api/          fetch client (tokens, refresh, errors) and typed endpoint functions
  auth/         AuthProvider, RequireAuth / RequireRole, role helpers
  app/          query client, theme, navigation table
  layout/       AppShell (top bar, mobile drawer)
  features/     map, operations (load/unload), dashboard, users
  pages/        one component per route
e2e/            Playwright tests and helpers
docs/           BRIEF.md (assignment), API.md (API contract used by the UI)
```

## Known limitations

- **Free hosting:** both services are on Render's free tier.
  - The static UI is always up.
  - The API sleeps after ~15 min idle, so the first request can take about a minute; the login
    page says so if signing in is slow.
  - Render's free PostgreSQL expires 30 days after creation (see the API README).
- The hosted API only allows the origins in its `CORS_ALLOWED_ORIGINS`; a UI on localhost must
  use a local API.
- The refresh token is kept in `localStorage` so a reload stays signed in. Injected script
  could read it; the access token is kept in memory only (DESIGN.md).
- Light theme only.
- Polling, not push: the map refreshes every 3 s, other data every 10–15 s.
- Each test run leaves one deactivated `e2e_tech_*` user (the API never deletes users).
- Not tested on real devices: phone and tablet layouts were checked in Chromium's device
  emulation (320–1440 px, touch).
