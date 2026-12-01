# API contract (from warehouse-api)

Source: https://github.com/Tanmay2510/warehouse-api (read at commit `fe9c7a0`).
Hosted: **https://warehouse-api-gfal.onrender.com** (health: `/health/`). Local: `http://127.0.0.1:8000`.
Free Render tier: it sleeps after ~15 min idle, so the first request can take ~1 min.

If the API changes, update this file first.

## Conventions

- JSON everywhere. All timestamps are ISO 8601 **UTC**.
- Auth: `Authorization: Bearer <access>`. No cookies, so `fetch` without `credentials`.
- **Every error** has the shape `{ "code": string, "detail": string, "field_errors": { [field]: string[] } }`.
  Show `detail` to the user and map `field_errors` onto form fields.
- Status codes: 400 `validation_error`, 401 (not logged in / token expired), 403 (wrong role),
  404, 409 (workflow conflict, see below), 429 (login rate limit), 500 `server_error`.
- Paginated lists (`/pallets/`, `/movements/`) use limit/offset:
  `{ count, next, previous, results: [...] }`.

## Auth

| Call | Body | Response |
| --- | --- | --- |
| `POST /api/auth/token/` | `{username, password}` | `{access, refresh, user}` |
| `POST /api/auth/refresh/` | `{refresh}` | `{access, refresh}`. The old refresh token stops working (rotation). |
| `POST /api/auth/logout/` | `{refresh}` | 200, refresh token revoked |
| `GET /api/auth/me/` | none | `User` |

- The access token lasts **15 min** and the refresh token **12 h**. On a 401, refresh once, then
  retry the request. If the refresh fails, log out. Because tokens rotate, only one refresh may
  run at a time (share one in-flight promise).
- `User`: `{id, username, first_name, last_name, role: "ADMIN"|"AUDITOR"|"TECHNICIAN", is_active, last_login, date_joined}`.
- The API reads the role from the database on every request, so the UI's copy is only a hint.

## Warehouse (all roles)

`GET /api/warehouse/map/` (poll every 3 s):
```
{ as_of, columns: ["A".."E"], rows: [1..5], transfer_point: "A1", storage_capacity: 24,
  occupied, free,
  locations: [ { code, column, row, kind: "TRANSFER"|"STORAGE", is_occupied,
                 pallet: null | { id, pallet_number, barcode, product_name, quantity, loaded_at } } ] }
```
A1 is the only `TRANSFER` cell, and it never holds a pallet.

`GET /api/locations/{code}/`: the same location shape, but `pallet` is a full `PalletDetail`.

`PalletDetail`: `{id, pallet_number, barcode, product_name, quantity, location: string|null,
status: "IN_STOCK"|"UNLOADED", loaded_at, loaded_by, unloaded_at, unloaded_by}`.

`GET /api/pallets/?status=in_stock|unloaded|all&q=&limit=&offset=`: paginated list of `PalletDetail`.
The default status is `in_stock`, and `q` searches the pallet number, barcode and product name.

`GET /api/pallets/{id}/`: `PalletDetail`.

`GET /api/shuttle/`: `{identifier, status: "IDLE"|"BUSY"|"CHARGING"|"ERROR"|"OFFLINE", battery_pct, updated_at}`.

## Operations (technician, admin; auditor gets 403)

`POST /api/operations/load/`, body `{pallet_number, barcode, product_name, quantity, location}`.
Unknown fields are rejected.
- `pallet_number`: max 32, `[A-Z0-9._-]`, starts with a letter or digit, upper-cased by the server.
- `barcode`: max 64, `[A-Za-z0-9._-]`, starts with a letter or digit, case kept.
- `product_name`: max 120, whitespace collapsed, no control characters.
- `quantity`: integer from 1 to 100000.
- `location`: B1–E5 or A2–A5 (case-insensitive). **A1 is rejected.**
- Returns 201 `{pallet: PalletDetail, movement: Movement, summary}`.

`POST /api/operations/unload/`, body `{location, pallet_id}`. `pallet_id` is the pallet the user
saw. Returns 200 with the same shape as load.

409 conflict codes, each with a readable `detail`:
`location_occupied`, `duplicate_pallet`, `duplicate_barcode`, `location_empty`,
`stale_state` (a different pallet is there now; refetch the map), `shuttle_unavailable`,
`concurrent_update`.

`Movement`: `{id, kind: "LOAD"|"UNLOAD", occurred_at, location, pallet_id, pallet_number, product_name, quantity, performed_by}`.

## Dashboard (auditor, admin; technician gets 403)

`GET /api/dashboard/summary/`:
```
{ as_of, storage_capacity, occupied, free, occupancy_pct, total_quantity, distinct_products,
  products: [{product_name, pallets, quantity}],
  longest_stored: [{pallet_id, pallet_number, product_name, location, loaded_at, days_in_stock}],  // top 5
  movements: { today: {loads, unloads}, last_7_days: {loads, unloads} } }
```

`GET /api/dashboard/history/?days=7` (1–31):
```
{ timezone: "UTC", as_of, days, storage_capacity, definition: string,
  points: [{date: "YYYY-MM-DD", occupied, free, loads, unloads, is_today}] }   // oldest first
```
- `occupied` is the count at the end of each UTC day.
- Today's point equals the live map.
- Show `definition` under the chart.

`GET /api/movements/?kind=LOAD|UNLOAD&location=&limit=&offset=`: paginated list of `Movement`.

## Users (admin only)

| Call | Body | Response |
| --- | --- | --- |
| `GET /api/users/` | none | `User[]` (not paginated) |
| `GET /api/users/{id}/` | none | `User` |
| `POST /api/users/` | `{username, password, role: "AUDITOR"\|"TECHNICIAN", first_name?, last_name?}` | 201 `User` |
| `PATCH /api/users/{id}/` | `{role?, first_name?, last_name?}` | `User` |
| `POST /api/users/{id}/set-password/` | `{password}` | 204 |
| `POST /api/users/{id}/deactivate/` | none | `User` |
| `POST /api/users/{id}/reactivate/` | none | `User` |

- Passwords must be 12–128 characters with no whitespace, and pass Django's similarity, common
  and numeric checks.
- Admin accounts are protected:
  - their role can't be changed and they can't be deactivated;
  - an admin can reset only their own password;
  - no user can deactivate themselves.

  The UI should hide these actions on admin rows. The API returns an error if they're attempted.

## Other

- `GET /health/` (public) → `{"status": "ok"}`.
- `GET /` → service index.
- CORS: the API allows only origins listed in its `CORS_ALLOWED_ORIGINS`. The hosted UI origin
  (and `http://localhost:5173` for local dev against a local API) must be added there.
- Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician`. Passwords come only from `EVAL_*`.
