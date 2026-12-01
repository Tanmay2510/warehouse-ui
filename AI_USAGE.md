# AI usage

## Tools

| Tool | Used for |
| --- | --- |
| **Claude Code** (Anthropic), desktop app, model Claude Opus 5.5 | the UI repository: planning, implementation, Playwright tests, documentation, browser verification |
| _API repository: to be completed by the author_ | the API has its own `CLAUDE.md` / `context.md`; describe the tools and workflow used there |

## Workflow (UI repository)

1. **Ground rules first.** Before any code, the agent read the brief and wrote
   [CLAUDE.md](CLAUDE.md) (rules) and [context.md](context.md) (goal, decisions,
   Done / In progress / Todo). The rules:
   - the API is the permission authority;
   - poll the map every 3 s;
   - mobile responsive;
   - no secrets in the repo;
   - API URL from the environment;
   - commit after each working slice.
2. **API contract from source.** The agent read the API repository's code (serializers, views,
   error handler) and recorded the exact contract in [docs/API.md](docs/API.md), rather than
   guessing response shapes.
3. **Thin vertical slices.** The author asked for one slice at a time:
   - config, auth and app shell;
   - map;
   - load / unload;
   - shuttle and dashboard;
   - user admin;
   - Playwright;
   - responsive pass;
   - docs.

   Each slice was built, verified, recorded in context.md and committed (see `git log`).
4. **Decisions written down.** Every non-obvious choice is a numbered row in context.md with its
   reason. DESIGN.md summarizes them.

## How outputs were checked

For every slice:
- **Static:** `npm run build` (TypeScript for the app and the tests) and `npm run lint`.
- **In a real browser, against a real API:**
  - the API repository was run locally (Python 3.12, SQLite, `seed_demo`) with throwaway
    passwords kept outside the repo;
  - each flow was clicked through in Chromium as the relevant role;
  - results were read back from the DOM, the network log and the console.
- **Second session:** separate API calls played "another user" to test concurrency:
  - a change made elsewhere appeared on the map within 5 s (measured 2.2 s);
  - an unload is refused when another session emptied the location first;
  - a destination filled while the load form was open is flagged.
- **Backend permissions checked directly**, not just hidden buttons: direct API calls as
  auditor and technician return 403.
- **Layouts:** emulated at 320, 360, 375, 768, 740×360 and 1440 px. A script reported page
  overflow, clipped text and tap targets under 40px.
- **Chart colours:** the chosen colours were run through a colour-blind palette validator
  instead of judged by eye.
- **Playwright:** the suite was run against a freshly migrated and seeded database (the
  evaluator's situation) and again on a re-used one, both 19/19. After the responsive pass:
  21/21. See [e2e/README.md](e2e/README.md).

## Concrete corrections found by verification

These were wrong in the first version and fixed after checking:

| Found by | Problem | Fix |
| --- | --- | --- |
| Width audit | at 360px the "Occupied" label overflowed map cells by 5px; at 320px every occupied cell clipped it | tighter padding, then text sized by CSS container query units |
| Width audit | a visually-hidden table header used `width: 1`, which MUI reads as **100%**: a 2000px-wide page | `'1px'` |
| Accessibility tree | the load dialog's destination select had no accessible name | an explicit `id` so MUI links the label |
| Console | a `<div>` chip nested inside a `<p>` on phone cards (invalid HTML) | `component="div"` |
| Palette validator | the map's red/green failed colour-blind separation (deutan ΔE 4.2) when reused in the chart | a darker red / lighter green pair (ΔE 19.4), plus legend, tooltip and table view |
| Manual test | error messages never auto-hid and lingered under unrelated dialogs | errors close after 10 s |
| Manual test | the reset-password message said "their *other* sessions" for someone else's account | wording fixed |
| Tablet screenshot | at 768px the details sheet covered half the grid | side panel from 720px |
| Playwright | 2 tests failed: an exact `Password` label didn't match the required field's name (`Password *`) | test locator fixed (the app was correct) |
| Build output | the evaluator's `API_BASE_URL` precedence and trailing-slash stripping | checked in built bundles with each variable set |

Things that looked like bugs but weren't (checked, not "fixed"):
- a submit click swallowed while an MUI menu was closing (a timing artifact of automated clicks);
- Vite 8 refusing a second dev server for the same folder (a documented lock).

## Remaining uncertainty

- **Hosted demo only partly checked by the agent.** It confirmed (2026-12-01):
  - the hosted UI loads and deep links work;
  - the security headers are present;
  - the API's CORS allows the UI origin and refuses others;
  - a sign-in attempt from the hosted UI reaches the hosted API and shows its error.

  Later the same day the author signed in as `demo_admin` in their own Chrome, and the agent
  tested the signed-in admin flows on the hosted demo:
  - **map:** 25 cells, states and labels consistent with the summary; polling every ~3.3 s;
    pallet details;
  - **load and unload:** a test pallet `QA-HOST-01` loaded into C1 through "Load pallet here",
    then unloaded with confirmation; the warehouse went back to 16/24;
  - **validation and conflicts:** empty-form field errors; the API's 409 duplicate shown on the
    pallet number field, with no state change;
  - **shuttle:** status and battery shown;
  - **dashboard:** today's history row equals the live map, and the test operations appear in
    recent activity;
  - **users:** the list; admin-row protection in the menus; the API's "too common" password error
    (no account created).

  The author then signed in as `demo_technician`, and the agent checked:
  - **nav:** only Warehouse map and Shuttle; `/dashboard` and `/users` show "Not available for
    your role";
  - **load and unload:** test pallet `QA-TECH-01` loaded into E1 ("Loaded by demo_technician")
    and unloaded again, back to 16/24;
  - **shuttle:** the page shows the shuttle's status and battery.

  Finally the author signed in as `demo_auditor`, and the agent checked:
  - **nav:** Warehouse map, Shuttle and Dashboard;
  - **map:** read-only. No Load or Unload buttons; occupied and free cells say "Your role can view
    stock but not load or unload";
  - **users:** `/users` shows "Not available for your role";
  - **shuttle:** visible;
  - **dashboard:** tiles match the map; today's history row counts the test operations
    (6 in · 4 out) and ends at the live 16/8; recent activity shows who did each operation; the
    pallet search with status "Unloaded" finds both test pallets as "Left (via A1)", with load and
    unload times and users.

  So all three roles were exercised on the hosted demo. The agent never signed in itself: the
  author signed in each time in their own Chrome.
  Hosted phone layout: not re-checked (the Chrome window wouldn't resize), but the hosted bundle
  is byte-identical to the build checked at 320–1440px locally.
- **Node 20** is the declared minimum (≥ 20.19, Vite 8's). Development and tests ran on Node 26.
- **Real devices:** phone and tablet behaviour was checked only in Chromium device emulation.
- **PostgreSQL:** the API's locking behaviour was tested on SQLite locally (API README).
- **Token storage:** the refresh token sits in `localStorage` (a deliberate trade-off, DESIGN.md §9).
- **Not covered by automated tests:** the token-refresh path (checked by hand in the browser),
  `shuttle_unavailable` in the UI (the API's 409 was checked directly), and user name edits.

## Ownership

The author directed the work slice by slice and reviewed the results. All code and
documentation in this repository were produced with AI assistance and are the author's
responsibility. _Author: add your own review notes here, e.g. which parts you read line by
line, changed by hand, or would explain differently in an interview._
