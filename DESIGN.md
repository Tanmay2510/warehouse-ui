# DESIGN — Warehouse Management System

This covers both repositories. API-side detail, with code paths, is in the API's own
[DESIGN.md](https://github.com/Tanmay2510/warehouse-api/blob/master/DESIGN.md). The UI's full
decision log is in [context.md](context.md).

## 1. Interpretation of the brief

- **Floor:** a fixed 5×5 grid, columns A–E and rows 1–5. **A1 is the transfer point**, not
  storage; the other 24 cells each hold at most one pallet.
- **Load:** the pallet is made up (palletized) at A1 and the shuttle moves it to a chosen
  free storage location. One request, completed immediately.
- **Unload:** the shuttle brings a location's pallet back to A1 and it **leaves stock at once**.
  There is no "clear A1" step, so A1 never holds stock.
- **Roles:**
  - every signed-in user sees the map, pallet details and shuttle status;
  - auditors are read-only and also get the dashboard;
  - technicians load and unload;
  - admins can do everything plus user administration.
- **Shuttle:** a single database row (identifier, status, battery %), displayed read-only.
- **History:** a 7-day occupied/free chart computed from a log of every load and unload
  (section 7).
- **Persistence:** everything lives in the API's database. The UI holds no warehouse state of
  its own beyond a cache.

## 2. Architecture and data

```
Browser (React 19 + MUI + TanStack Query)
   │  JSON over HTTPS, Authorization: Bearer <access JWT>
   ▼
Django REST Framework API
   ├─ permission classes (role read from the DB on every request)
   ├─ serializers: input shape and normalization → 400 with field_errors
   ├─ services: workflow rules in transactions with row locks → 409 with a code
   └─ DB constraints as the last line of defence
   ▼
SQLite (local evaluation) / PostgreSQL (hosted on Render)
```

**Data model (API):**

| Model | Holds | Relationships / rules |
| --- | --- | --- |
| `User` | username, names, `role` (ADMIN / AUDITOR / TECHNICIAN), `is_active` | usernames unique ignoring case; never deleted, only deactivated |
| `Location` | 25 fixed rows `A1`–`E5`, `is_transfer_point` | created by a migration; exactly one transfer point, A1 |
| `Pallet` | one *stay* in the warehouse: number, barcode, product, quantity, `location`, loaded/unloaded at/by | `location` is set while in stock and cleared on unload (the row is kept). At most one pallet per location; a pallet number or barcode can't be in stock twice; the same pallet can return later as a new row |
| `StockMovement` | append-only LOAD / UNLOAD events (pallet, location, user, time) | the source for history and the activity log |
| `Shuttle` | identifier, status, battery % | single row; loads/unloads are refused while CHARGING, ERROR or OFFLINE |

**UI structure:**

- `src/api/`: one fetch client and typed endpoint functions.
- `src/features/*`: map, operations, dashboard, users.
- `src/pages/*`: one component per route.
- **Server state** lives only in TanStack Query, with one query-key factory per area.
  Components never call `fetch` directly.
- **Routing:** one navigation table (`src/app/navigation.ts`) drives both the menu and each
  route's role check, so they can't drift apart.

## 3. Workflows

**Sign-in and session**
- `POST /api/auth/token/` returns an access token (15 min), a refresh token (12 h) and the user.
- Token storage: the access token is kept **in memory**; the refresh token in **localStorage**,
  so a reload or a new tab stays signed in.
- On a 401 the client refreshes once and retries the request.
  - Refresh tokens rotate (the old one is blacklisted), so a single shared refresh promise
    runs per tab, plus a Web Lock across tabs.
  - A rejected refresh ends the session with "Your session has ended".
  - A network error or 5xx never signs anyone out. A Render cold start shouldn't end a session.
- Sign-out revokes the refresh token on the server, and signs out every open tab (`storage`
  event).
- `/auth/me` is refetched on window focus, so a role change made by an admin reaches the UI.

**Map**
- `GET /api/warehouse/map/` returns all 25 cells and the counts. It's **polled every 3 s**
  (paused in background tabs, refetched on focus), so another session's change shows within
  the brief's 5 s. Measured: 2.2 s by hand, under 5 s in the automated test.
- Selecting a cell puts `?location=B2` in the URL.
- Details: a side panel from 720px, a bottom sheet below that.
- The details query is keyed by the pallet id seen on the map, so it refreshes by itself when
  the map shows a different pallet.

**Load** (technician, admin)
- Opened from the header button, or from "Load pallet here" on a free cell (destination
  pre-filled).
- The destination list comes from the live map: free storage cells only, never A1. If the chosen
  cell is filled by someone else while the dialog is open, it's flagged at once.
- On success:
  - a message names the pallet and location;
  - the map and dashboard queries refetch;
  - the new location is selected, so its details show the result.

**Unload** (technician, admin)
- "Unload pallet" in an occupied cell's details, then a confirmation naming the pallet, item
  and quantity.
- The request sends `{location, pallet_id}` with the pallet the user saw. If the location
  changed meanwhile, the API refuses (409) and the UI says "Nothing was unloaded" and refreshes.

**Dashboard** (auditor, admin)
- Tiles: occupied (with %), free, units in stock / distinct products, and loads/unloads today
  and over 7 days.
- The 7-day chart, with a table view.
- Inspection tables:
  - stock by product;
  - the 5 longest-stored pallets;
  - the last 10 movements;
  - a pallet search over in-stock, unloaded or all pallets.
- Refreshed every 15 s and after every load/unload.

**Shuttle** (all roles)
- Identifier, a status with a written description, a battery bar with "Low battery" at ≤ 20 %,
  and a warning when stock operations are unavailable.
- Polled every 10 s.

**Users** (admin)
- Create a technician or auditor; edit role and name; reset a password; remove or restore
  access (deactivation).
- Generated passwords are available.
- Changing your own password signs you out at once, because the API revokes all your sessions.

## 4. Permissions

| Capability | Admin | Auditor | Technician | Signed out |
| --- | :-: | :-: | :-: | :-: |
| Map, locations, pallets, shuttle, `me` | ✓ | ✓ | ✓ | 401 |
| Load / unload | ✓ | 403 | ✓ | 401 |
| Dashboard summary, history, movement log | ✓ | ✓ | 403 | 401 |
| User administration | ✓ | 403 | 403 | 401 |

- **The API is the authority.** It reads the role from the database on every request, so a
  demotion or deactivation takes effect on the user's next request.
- **The UI only hides what will fail:**
  - menu links and routes are filtered by role;
  - a role without access that opens a URL directly sees "Not available for your role";
  - stock buttons are shown only to technicians and admins;
  - auditors see "Your role can view stock but not load or unload".
- **Admin accounts are protected by the API** (role can't change, can't be deactivated; an admin
  can reset only their own password). So the UI offers only "Change my password" on your own row
  and shows "Protected" on other admins' rows.
- The Playwright suite calls the API directly as the auditor and the technician to prove the
  403s, not just the hidden buttons.

## 5. Assumptions

- A pallet number and a barcode each identify one physical pallet, so neither can be in stock
  twice. After an unload the same pallet may come back.
- Operations are instant and run one at a time through the single shuttle, so A1 is always free
  when an operation starts.
- "Remove user access" means deactivate, not delete, so history keeps the user's name.
  Admins are provisioned by seeding; the UI assigns only Technician or Auditor.
- History days are **UTC** calendar days. All API timestamps are UTC; the UI shows times in the
  browser's locale and labels history days as UTC.
- The shuttle's status and battery are stored values. Editing or simulating them isn't required.

## 6. Validation and failure handling

- **One error shape** from the API, `{code, detail, field_errors}`, parsed by the client into
  an `ApiError`.
  - Forms put `field_errors` on the matching field; everything else shows as an alert in the
    dialog.
  - The 409 codes `duplicate_pallet`, `duplicate_barcode` and `location_occupied` go on their
    fields.
- **Load input:**
  - all fields required, unknown fields rejected;
  - pallet number upper-cased, `[A-Z0-9._-]`, ≤ 32;
  - barcode `[A-Za-z0-9._-]`, ≤ 64;
  - product name whitespace-collapsed, no control characters, ≤ 120;
  - quantity a whole number from 1 to 100,000;
  - location B1–E5 or A2–A5.

  The UI checks the same rules first for fast feedback; the API stays the authority.
- **Workflow conflicts (409):** `location_occupied`, `duplicate_pallet`, `duplicate_barcode`,
  `location_empty`, `stale_state`, `shuttle_unavailable` and `concurrent_update`. Each leaves
  nothing half-written (one transaction).
- **Concurrency:**
  - both operations lock shuttle → location → pallet in that order;
  - SQLite serializes writers with `BEGIN IMMEDIATE`;
  - partial unique indexes are the backstop.

  The API's tests race two loads and two unloads in threads; exactly one wins each time.
- **Double submits:** buttons disable while a request is in flight, and mutations are never
  retried automatically. A repeated load gets a 409 duplicate, not a second pallet.
- **Network:**
  - queries retry network errors and 5xx twice, but never 4xx;
  - a failed refresh keeps the last data on screen with a warning banner;
  - the login form says the server may be waking up after 4 s.
- **Passwords:** 12–128 characters, no whitespace, plus Django's common, numeric and similarity
  checks, which the UI shows on the field.

## 7. The history chart

- **Occupied** for each UTC day D is the number of storage locations holding a pallet at the
  **end of D**: LOADs before the end of D minus UNLOADs before it. For **today**, "end" is now,
  so today's bar always equals the live map.
- **Free** is 24 minus occupied.
- **Loads / unloads** in the tooltip and table are the movements during D.
- **Display:** the API returns this definition as text and the UI shows it under the chart. The
  chart is a stacked bar per day (occupied on the baseline, free on top up to 24), with a
  tooltip and a table view.
- **Sample history:** `seed_demo` writes it through the same movement log. A fixed random
  seed (`20261201`) loads 10 pallets 8–20 days back, then a few loads and unloads each day
  between 07:00 and 19:00 UTC, aiming at fixed end-of-day totals.
  - It's reproducible: the same seeding time gives the same data.
  - Dates are relative to when seeding ran, so the chart always has a full week.
  - Real operations add to the same log, so the chart moves smoothly from sample to real activity.
  - On the hosted demo the sample ages out of the 7-day window after a week.
- **Colours:** the chart keeps the map's meaning (red occupied, green free) using a dark red /
  light green pair. That pair passed a colour-blind separation check; the map's mid-tones
  failed it (deutan ΔE 4.2). The light green is below 3:1 contrast, so the chart always has a
  legend, a tooltip and the table.

## 8. Responsive and accessible UI

- **Target widths:** 320px phones to 1440px desktops, plus phones held sideways.
- **Navigation:**
  - links sit in the top bar from 900px;
  - below that, a menu button opens a drawer.
- **Map:**
  - details in a side panel from 720px, a bottom sheet below;
  - cell text sizes itself to the cell (CSS container queries);
  - the grid's width is capped by the screen height for landscape phones.
- **Tap targets:** 44px minimum on touch screens, set in the theme.
- **Dialogs:** full-screen on phones.
- **Accessibility:**
  - colour is never the only cue: every cell carries a text state, A1 a dashed border, and each
    cell an `aria-label` like "B2, occupied by pallet PAL-0025";
  - forms have labels and field-level errors;
  - status messages use `role="alert"` and `role="status"`.

## 9. Trade-offs

| Choice | Benefit | Cost |
| --- | --- | --- |
| Polling (3 s map) instead of push | simple and reliable on free hosting | up to 3 s delay; ~20 small requests a minute per open map |
| Refresh token in localStorage | survives reloads and tabs with no cookie or CSRF setup across origins | readable by injected script. React escapes output and there's no `dangerouslySetInnerHTML`, but an httpOnly cookie would be safer |
| History computed from the movement log | one source of truth; today's bar always matches the map | an aggregate query per request (trivial at 24 locations) |
| One shuttle serializes all operations | easy to reason about; matches the physical setup; no deadlocks | one operation at a time |
| Keeping unloaded pallets | inspection history, searchable on the dashboard | uniqueness rules apply only while a pallet is in stock |
| Client-side validation mirroring the API | instant feedback | rules live in two places; the API still decides |
| Deactivate, never delete users | history keeps names | test runs leave deactivated `e2e_tech_*` users |

## 10. Deferred work

- Push updates (server-sent events) or ETags so polling is cheaper.
- Refresh token in an httpOnly cookie.
- Editing the shuttle's status and battery; maintenance windows.
- An audit log of user-administration actions.
- Idempotency keys for loads (a repeat currently gets a 409).
- A dark theme, with the chart colours re-validated against a dark background.
- Running the concurrency tests against PostgreSQL in CI (currently SQLite only).
- Pagination in the dashboard pallet search beyond the first 100 results.
