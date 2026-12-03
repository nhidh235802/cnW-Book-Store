# Admin API completion and missing features: progress tracker

**Two rounds.** Round 1 (admin API, M0–M11) is finished; its record is below and is not rewritten. **Current work is [Round 2: missing features](#round-2-missing-features)** at the end of this file.

Goal: every admin function in `frontend/bookstore/src/admin` is backed by a correct backend API that matches [dbV2.md](dbV2.md). **The DB does not change.** Source audits: FE inventory, BE audits, and [fe-types.md](fe-types.md).

How to use: work one module at a time; a module is done only when every ID in its row is ticked (`[x]`), moved to Deferred, or moved to Out of scope. Update this file before stopping at a checkpoint, so a fresh session can resume from here.

Legend: `B` backend bug/gap · `F` frontend gap · `M`/`I` = items from fe-types.md · `D` deferred · `O` out of scope.

## Decisions (from the user)

- New screens deferred (see Deferred): returns, complaints, stock imports/movements UI, customer lock/unlock + edit, publishers.
- Lists become fully server-side (pagination, search, filter, sort, tab counts; state in the URL).
- Add DELETE (row delete + confirm) for books, categories, authors, coupons. Bulk actions for **books only**.
- Topbar search uses `/admin/search`; the notification bell is removed.
- Book form edits multiple authors and categories (≤ 10 each, first = primary).
- Fix all backend data/correctness bugs (with tests). Infra/security items are logged under Out of scope.

## Module checklist

| # | Module | Status | IDs |
|---|---|---|---|
| M0 | Foundation (shared BE + FE) | [x] | B06 B08 B11 B12 F01 F02 F03 F04 |
| M1 | Auth & Settings | [x] | B19 F11 F20 |
| M2 | Taxonomy (categories, authors) | [x] | B03 B04 B09a B25a F08 F14a |
| M3 | Books (+ uploads, lookups) | [x] | B05 B09b B26 F13 F14b F15 F19 |
| M4 | Inventory | [x] | B01 B07 B09c B22 B24 F07 |
| M5 | Orders | [x] | B11b B32 F06 F16 F17 |
| M6 | Customers | [x] | B02 B10 B23 F05 |
| M7 | Reviews (+ complaints BE atomicity) | [x] | B13 B14 B15 B25b B33 B34 F12 |
| M8 | Promotions | [x] | B16 B17 B18 B25c B35 B36 F14c F21 |
| M9 | Dashboard & Reports | [x] | B21 B22b B31 |
| M10 | Topbar search | [x] | B20 B37 F09 F10 |
| M11 | Docs & final sweep | [x] | B27 + fe-types.md refresh and storefront M1–M14 + E2E acceptance |

## Findings log

### Backend

| ID | Finding | Module | Done |
|---|---|---|---|
| B01 | Stock `increase`/`decrease`/import crash: `UPDATE … RETURNING` via `em.query` returns `[rows, rowCount]`, code reads `rows[0].stock` → `stock_after` undefined → 500 (`admin-inventory.service.ts`) | M4 | [x] |
| B02 | `PUT /admin/customers/:id` phone regex `/^\\+?…/` rejects every real number | M6 | [x] |
| B03 | Category/author `bookCount` and delete guards count soft-deleted books | M2 | [x] |
| B04 | Category/author/publisher delete: count check + delete outside a transaction (CASCADE can drop links) | M2 | [x] |
| B05 | Bulk book status update can touch soft-deleted books | M3 | [x] |
| B06 | Unique violations (23505: slug, coupon code) return 500 instead of 409 | M0 | [x] |
| B07 | Import locks books in request order (dbV2 §3.2 needs ascending id); `quantity × unitCost` unbounded | M4 | [x] |
| B08 | Audit is written after commit and can throw → saved action returns 500 | M0 | [x] |
| B09 | Audit lacks `oldValues`/delete snapshot: (a) taxonomy ✔ (b) books ✔ (c) inventory ✔ | M2/M3/M4 | [x] |
| B10 | Customer status audit logs a guessed old status (`unverified` mislabelled) | M6 | [x] |
| B11 | Orders: a lone `from` or `to` silently narrows to 365 days — BE fixed in M0 (`parseOptionalRange`); FE use of from/to is in M5 | M0/M5 | [x] |
| B12 | `parseDateRange` accepts impossible dates (500 / silent rollover) | M0 | [x] |
| B13 | Review status change is read-then-update (not atomic) | M7 | [x] |
| B14 | Complaint status change is read-then-update (not atomic) | M7 | [x] |
| B15 | Review bulk: per-id reason is generic; `ids` may be empty | M7 | [x] |
| B16 | Coupon integer DTO fields have no `@Max` (DB overflow → 500) | M8 | [x] |
| B17 | Coupon update checks `usedCount`/`usageLimit` without a lock | M8 | [x] |
| B18 | Coupon `description` has no length cap | M8 | [x] |
| B19 | Settings PUT updates keys one by one (partial write) | M1 | [x] |
| B20 | Admin search validates `MinLength(2)` before trimming | M10 | [x] |
| B21 | `dashboard/top-selling` is fixed at 30 days and cannot match the KPI range | M9 | [x] |
| B22 | Low-stock rule differs between Dashboard (active only) and Inventory (all): (b) dashboard side — both done in M4 (`lowStockSql` in `admin.util.ts`) | M4/M9 | [x] |
| B23 | `GET /admin/customers` has no `orderCount/completedCount/totalSpent/lastOrderAt`, no `stats` endpoint | M6 | [x] |
| B24 | `GET /admin/inventory` rows lack authors, categories, price; no `categoryId` filter | M4 | [x] |
| B25 | List sorts missing: (a) categories/authors `updated`, `books` ✔ (b) reviews rating ✔ (c) coupons `updated`, `code` ✔ | M2/M7/M8 | [x] |
| B26 | Books `q` matches title only; FE searches title/slug/author | M3 | [x] |
| B27 | `/admin/customers*`, books, taxonomy undocumented in API.md (customers ✔ in M6, the rest ✔ in M11) | M11 | [x] |
| B31 | `newCustomers` counts every `role=user` row incl. unverified and soft-deleted | M9 | [x] |
| B32 | Order list `q` did not match the account holder's name shown in the table; audit old status was read outside the transaction | M5 | [x] |
| B33 | Joins skipped soft-deleted books: the whole admin review list returned 500 once a reviewed book was deleted; so did a stock-import detail containing a deleted book | M7 | [x] |
| B34 | Two reviews of one book approved at the same time left `rating_count`/`rating_avg` counting only one (trigger reads a snapshot taken before it waits for the book row) | M7 | [x] |
| B35 | Coupon `q` searched the code only; the screen also searched the description | M8 | [x] |
| B36 | Coupon dates: ISO week/ordinal forms passed validation and returned 500; `2027-02-31` was silently saved as 3 March | M8 | [x] |
| B37 | Quick search returned admin accounts among users (they have no customer page to open) | M10 | [x] |

### Frontend

| ID | Finding | Module | Done |
|---|---|---|---|
| F01 | `http` has no DELETE | M0 | [x] |
| F02 | Every list downloads all pages and filters/sorts/paginates in the browser — done: categories, authors, books, inventory, orders, customers, reviews, promotions | M0 + each | [x] |
| F03 | `use-action` handles a lost session by `navigate(absolute URL)` (likely lands on a 404) | M0 | [x] |
| F04 | No 403 handling (non-admin sees a generic error) | M0 | [x] |
| F05 | Customers list downloads every order to compute stats | M6 | [x] |
| F06 | Orders tabs cover 5 of 9 statuses; counts client-side | M5 | [x] |
| F07 | Inventory page built from `/admin/books`, bypasses `/admin/inventory` | M4 | [x] |
| F08 | Category name/slug `maxLength` (fe-types M13) and empty-slug send | M2 | [x] |
| F09 | Topbar search does not use `/admin/search` | M10 | [x] |
| F10 | Notification bell is a stub (remove) | M10 | [x] |
| F11 | Hard-coded "Administrator" label | M1 | [x] |
| F12 | Review images/reviewer not shown (fe-types M6) | M7 | [x] |
| F13 | Book form edits only first author/category (fe-types I4) | M3 | [x] |
| F14 | Delete UI: (a) categories+authors ✔ (b) books ✔ (c) coupons ✔ | M2/M3/M8 | [x] |
| F15 | Bulk actions on books | M3 | [x] |
| F16 | Guest orders show recipient as "Customer" (fe-types M10) | M5 | [x] |
| F17 | `payment` null fallbacks (fe-types M11) | M5 | [x] |
| F19 | Book form does not enforce BE limits (initialStock, pageCount) | M3 | [x] |
| F20 | `/admin/auth/me` called twice on Settings | M1 | [x] |
| F21 | Search box had no length limit: more than 100 characters turned the list into an error page | M8 | [x] |

### fe-types.md items

All of M1–M14 are closed (M11 of fe-types left as is, M7 needed no change). In M11 the user widened the work to the storefront mismatches too. Status per item: [fe-types.md](fe-types.md) Part 3.

## Deferred (come back after the mismatch fixes)

- ~~D01 Returns & refunds screen (`/admin/return-requests`, A07); order detail should show the return request.~~ Done in Round 2, Phase 3.
- ~~D02 Complaints screen (`/admin/complaints`, A06).~~ Done in Round 2, Phase 4.
- ~~D03 Stock import form + import history + per-book movement history; Adjust dialog `increase`/`decrease`; map "Restock from supplier" to a real import.~~ Done in Round 2, Phase 7.
- ~~D04 Customer lock/unlock (with reason) and edit (`PATCH/PUT /admin/customers/:id`).~~ Done in Round 2, Phase 8.
- ~~D05 Publishers page (CRUD exists in BE).~~ Done in Round 2, Phase 6.
- ~~D06 Book gallery images; author avatar upload.~~ Done in Round 2, Phase 6.
- D07 Order detail extras: payment amount/QR/expiry, `*_at` timestamps, history `fromStatus` (done in Round 2, Phase 3); extra order tabs/filters beyond the 9 statuses (still open).
- ~~D08 Reports: date-range picker, `groupBy` week/month, CSV export, orders-by-status chart, coupon report, summary extras.~~ Done in Round 2, Phase 10.
- ~~D09 Coupon quick enable/disable toggle; bulk review approve/reject; category reorder (`sortOrder`); bulk delete for categories/authors.~~ Done in Round 2, Phases 5, 6 and 10.
- ~~D10 Admin account tab: phone/avatar edit.~~ Done in Round 2, Phase 8.
- ~~D11 Dashboard period selector.~~ Done in Round 2, Phase 10.

## Out of scope (logged, not fixed)

- O01 Sepay webhook and S07/S08/S09 workers (team decision, dbV2 §8.3). Consequence: banking orders cannot leave `pending_payment` from the admin. **Round 2 update:** the workers are done (Phase 2) and the simulator stands in for payment (Phase 1); only the SePay webhook is still missing.
- O02 Audit-log UI (done, Phase 10), blog/pages/contact/newsletter admin UIs, role management UI. Related BE content bugs: ~~contact reply on a closed message returns 403, no status/reply consistency~~; static-page slug has no format rule (still open); ~~`updatePost` can overwrite `view_count`~~. **Round 2 update:** blog and contact screens and the struck bugs are done (Phase 9).
- O03 Infra/security: login lock keyed by email only; no `trust proxy` (shared throttle bucket, `req.ip` in audit rows); status/role re-check only via Redis (up to 15 min); newsletter re-subscribe hijack; ~~CSV formula injection and `best-sellers` export ignoring `limit`~~ (fixed in Round 2, Phase 10); mail queue failures swallowed; uploaded-image cleanup; unrestricted image URL hosts.
- O04 Coupon "exhausted" state (`used_count >= usage_limit` still shows `active`); ~~`movements()` 404 for soft-deleted books~~ (fixed in Round 2, Phase 7); dashboard KPI vs 180 s cached charts; best-sellers revenue (`line_total`) vs total revenue (`total_amount`) wording.
- ~~O05 Storefront `POST /books/:slug/reviews` (content module) neither checks image ownership nor locks the book row.~~ Route removed in Round 2, Phase 5. The admin dialog only renders `http(s)` image URLs.
- O06 Next dev warns "uncached data during prerendering or a navigation" on `/account/settings`, `/account/bank-accounts` and `/account/orders` (the pages await per-user data at the top level; unchanged by this work). `next build` succeeds.
- O07 ~~Storefront has no "has photos" review filter (G04) and no screen to write a review~~ (done in Round 2, Phase 5); the cart and wishlist do not show favorite counts (still open).

## Progress notes

(Append a line per checkpoint: what was changed, how it was verified, anything surprising.)

- **M0 + M1 (code complete).** BE: Postgres 23505/23503→409 and 22003→422 in `AllExceptionsFilter`; `AuditService.log` never throws; `parseDateRange` rejects impossible dates; new `parseOptionalRange` (orders list uses it); `SettingsService.updateMany` (one transactional save). 19 new vitest cases (`common.spec`, `admin.util.spec`, `audit.service.spec`, `settings.service.spec`) pass; `tsc` + oxlint clean. FE: `http.delete`, `http.getPage`, empty-body tolerant `send`, 403 → login redirect, `use-action` hard-navigates on lost session; new `components/list/{server-list.ts,server-list-panel.tsx}` (URL-driven state, `readListState`, `pagingQuery`, `useListControls`, `pageRedirect`), `DataTable` row selection, `Pagination` ellipsis. Real names instead of "Administrator"; Settings reads the profile from the layout loader (`ADMIN_ROUTE_ID`) so `/admin/auth/me` is called once. `ConfirmDialog` and `MultiSelect` are created in the module that first needs them (M2 / M3). Old `use-list-view` + `list-panel` stay until every list page is migrated (deleted in M11). F02 stays open until each list module is done. Browser verification of the new list primitives happens with M2.

- **M2 Taxonomy (done, verified).** BE: `bookCount` and delete guards exclude soft-deleted books (one `BOOK_COUNT_SQL` per kind); list sorts `name|created|updated|books`; categories `level=top|sub`; delete runs in a transaction after `SELECT … FOR UPDATE` on the row; update/delete return a before-snapshot and the controller writes `old_values`/`new_values` (also bulk delete); DTOs trim names and treat an empty slug as "auto". FE: categories + authors pages on the server-list primitives, per-row Delete with `ConfirmDialog` + `useDeleteConfirm` (backend 409 text shown in the dialog), parent dropdown from `/admin/lookups` (works with pagination), name/slug `maxLength`, empty slug omitted. Tests: 8 mocked unit tests + 12 integration tests on a real local Postgres (including a concurrent-lock test), all passing; browser E2E (puppeteer, 28 checks) passing against the real backend + local DB.
- **Test infrastructure (for every later module).** The shared Supabase DB is never used. A disposable Postgres container `bookstore-test-pg` (postgres:16-alpine, port 54329, password `test`) has the migrations applied. Integration specs are opt-in: set `ADMIN_TEST_DATABASE_URL=postgres://postgres:test@localhost:54329/bookstore_test` (helper `src/admin/testing/test-db.ts` refuses any non-localhost host). For browser tests the backend runs against that DB with mail pointed at a dead port. **Run backend tests from PowerShell** — in this environment the Bash tool breaks vitest ("Cannot read properties of undefined (reading 'config')"); PowerShell is fine. Remove the container at the end: `docker rm -f bookstore-test-pg`.
- **M3 Books (done, verified).** BE: `q` matches title (no accents), slug and author name; `price` sort uses the sale price; update/delete/bulk lock the live row, so soft-deleted books give 404 / a `failed` entry; audit has before/after snapshots, one row per book for bulk; numeric and length caps; bulk `ids` non-empty. FE: server list with status/category/author/stock filters, row delete, bulk bar, `MultiSelect` for authors and categories, form limits. Verified: `tsc`, lint, full vitest run with the local DB (108 passed, 13 skipped; the 13 books integration tests ran), browser E2E for books, M2 E2E re-run. Cover upload was **not** exercised (it writes to the real Supabase Storage).
- Found and fixed during M3 E2E: the shared search box (`server-list-panel.tsx`) reverted to the old `q` while the list was loading, losing typed text (affected M2 pages too).
- Browser test tips: puppeteer `click({ clickCount: 3 })` does not select the field text here, use `el.select()`. The E2E scripts live in a session scratchpad, not in the repo.
- **M4 Inventory (done, verified).** BE: stock increase/decrease/import no longer crash (CTE in `addStock`); import locks books in ascending id order, rejects soft-deleted books, caps `unitCost` and the total; `/admin/inventory` rows add authors, categories, price, salePrice, threshold; `categoryId` filter; `q` also matches author; audit `inventory.adjust` has old/new stock. **One low-stock rule** for Inventory and Dashboard: not deleted, not discontinued, `stock <= threshold` — so the Low stock tab/count now **includes out-of-stock** books, and the dashboard list now includes hidden books. FE: server list with All/Low/Out tabs and counts, category filter, `features/inventory/{api,types,list}.ts`; `booksApi.list`/`adjustStock` removed. Verified: `tsc`, lint, full vitest with the local DB, 11 new inventory integration tests, browser E2E for inventory (20 checks), M3 E2E re-run.
- **M5 Orders (done, verified).** BE: `q` also matches account name; `updateStatus` returns `{previousStatus, order}` so the audit old status comes from the transition itself (the DB trigger already blocks completing an order with an open return request). FE: server list with 10 tabs (All + 9 statuses, counts from `status-counts`), payment-method filter, last 7/30/90 days sent as `from`, guest orders show "Guest"; `payment` was already null-safe (F17). `ordersApi.list` is kept only for the Customers page until M6. `seed.user`/`seed.order` added to `test-db.ts`. Verified: `tsc`, lint, full vitest with the local DB (128 passed, 13 skipped), browser E2E for orders (17 checks).
- **M6 Customers (done, verified).** BE: new `AdminCustomersService` — list rows carry `orderCount`, `completedCount`, `totalSpent` (completed only), `lastOrderAt`; sorts add `name|spent|orders`; `keyword` matches name (no accents), email and phone; `GET /admin/customers/stats`. Phone regex fixed and capped at 15 (column size); blank names rejected; status audit records the real old status. DTOs moved to `users/dto/admin-customers.dto.ts`; `/admin/customers*` documented in `API.md`. FE: server list with status tabs and counts (no more `/admin/orders` download); detail page pages the order history on the server; `ordersApi.list`/`ofCustomer` removed. Verified: `tsc`, lint, full vitest with the local DB (135 passed, 13 skipped; one earlier run had a single `beforeEach` timeout in the inventory spec that did not repeat in two reruns), browser E2E for customers (17 checks), phone update over HTTP.
- **M7 Reviews (done, verified).** BE: review and complaint status changes are conditional on the old status (loser gets 409) and return `previousStatus` for the audit; moderation locks the book row first (B34); review and complaint queries use `withDeleted` and stock-import detail too (B33); sort `rating`; `q` also matches review title and writer name; bulk failures give the specific reason, `ids` non-empty. FE: server list with status tabs/counts and rating filter; dialog shows images (http(s) only) and reviewer. B33/B34 were reproduced with a temporary probe before fixing. Verified: `tsc`, lint, full vitest with the local DB (143 passed, 13 skipped), browser E2E for reviews (17 checks). Follow-up: a refused approve/reject now also refreshes the list (`useAction(..., { refreshOnError: true })`).
- **M8 Promotions (done, verified).** BE: `q` matches code or description; sorts add `updated`, `code`; caps on numbers (1e9), description (500) and date format; update and toggle run on a locked row (B17: on the old code a used coupon could be renamed during a checkout, and lowering `usageLimit` then hit a DB check → 500); audit has before values for update/toggle/delete. FE: server list with state tabs/counts and type filter, row Delete with confirm, form limits; refused delete/save refreshes the list (also applies to the other delete dialogs). All list screens are now server-side (F02). Verified: `tsc`, lint, 6 new integration tests (5 failed before the change), browser E2E for promotions (23 checks), books and reviews E2E re-run, full vitest with the local DB (149 passed, 13 skipped, twice; one earlier run had a ~10 s timeout in the customers spec that did not repeat).
- **M9 Dashboard & Reports (done, verified).** BE: `dashboard/top-selling` accepts `from/to`; one `NEW_CUSTOMERS_SQL` (verified, undeleted `user` accounts) for the dashboard KPI and report summary; best-sellers ties have a fixed order. FE: dashboard sends the KPI range to top-selling; the restocking card states it lists at most 20 (the Inventory Low stock tab holds the full count). Verified: `tsc`, lint, 3 new integration tests, full vitest with the local DB (152 passed, 13 skipped), browser E2E for dashboard/reports (9 checks).
- **M10 Topbar search (done, verified).** BE: `/admin/search` trims before the 2-character minimum; books by title/slug/author (hits carry `authors`); orders by code/recipient/phone/guest email and, matching the Orders list, account name/email (hits carry `recipientName`); users are customers only (B37), by name/email/phone. FE: `layouts/admin-layout/global-search.tsx` + `features/search` (debounced Books/Orders/Customers dropdown, arrow keys, Enter, Esc; Enter with nothing selected still filters the current list); notification bell removed; book edit page is keyed by id so jumping between books resets form and error. Verified: `tsc`, lint, 4 new integration tests (all failed before), browser E2E for search (24 checks).
- **M11 Docs & final sweep (done).** `API.md`: books, categories, authors, publishers, lookups (B27). `fe-types.md` rewritten from the current types. Storefront: removed `isbn`/`format`/`subtitle`/`Author.meta`/rating breakdown/`Order.id`, `Category.description` → `childNames`, favorite counts, review photos, birth date, account-number and password limits (the backend already served all of it). Deleted `use-list-view.ts`, `list-panel.tsx`, `http.all`; admin README updated. Final run: `nest build`, oxlint, vitest with the local DB (156 passed, 13 skipped), `next typegen` + `tsc` + eslint (one old `<img>` warning), `next build` (output removed afterwards), browser E2E for every admin screen (198 checks) and the storefront changes (17 checks; its console check trips only on O06). Cover upload was never exercised (it writes to the real Supabase Storage). Restart `next dev` after changing storefront mappers: a long-running server kept serving old `"use cache"` code.

## Recreating the test database

Never run tests or a development check against the shared Supabase: the integration specs `TRUNCATE` every table. From `backend/` in Git Bash:

```bash
docker run -d --name bookstore-test-pg -e POSTGRES_PASSWORD=test -e POSTGRES_DB=bookstore_test \
  -p 127.0.0.1:54329:5432 postgres:17-alpine
P="docker exec -i bookstore-test-pg psql -q -v ON_ERROR_STOP=1 -U postgres"
# wait for pg_isready, then:
$P -d postgres -c "create database bookstore_dev"        # for running the app by hand
for db in bookstore_test bookstore_dev; do
  $P -d $db -c "create schema if not exists extensions" -c "alter database $db set search_path = public, extensions"
  for f in supabase/migrations/*.sql; do $P -d $db < "$f"; done
done
$P -d bookstore_dev < supabase/data/seed_bookshop.sql     # sample books
```

**Tests** (PowerShell, from `backend/`). Set `DATABASE_URL` too: the checkout, member, cart and catalog specs read it, and without it they pick up the Supabase URL from `.env`.

```powershell
$env:ADMIN_TEST_DATABASE_URL = 'postgres://postgres:test@localhost:54329/bookstore_test'
$env:DATABASE_URL = $env:ADMIN_TEST_DATABASE_URL; $env:DATABASE_SSL = 'false'
$env:CHECKOUT_DB_TEST = '1'; $env:MEMBER_DB_TEST = '1'; $env:CART_DB_TEST = '1'; $env:CATALOG_DB_TEST = '1'
npx vitest run --no-file-parallelism
```

If every file fails with `Cannot read properties of undefined (reading 'config')`, the terminal path has the wrong letter case (for example `c:\` instead of `C:\`). `cd` again using the exact casing.

**Running the app against it:** a process environment variable wins over `.env`, so override everything that reaches a shared service before `npm run start:dev`:

```powershell
$env:DATABASE_URL = 'postgres://postgres:test@localhost:54329/bookstore_dev'; $env:DATABASE_SSL = 'false'
$env:REDIS_URL = 'redis://localhost:6379/5'
$env:MAIL_HOST = '127.0.0.1'; $env:MAIL_PORT = '1'                                   # no real email
$env:SUPABASE_URL = 'http://127.0.0.1:1'; $env:SUPABASE_SERVICE_ROLE_KEY = 'dummy'   # no uploads
$env:PAYMENTS_SIMULATOR = 'true'
```

The seed has books but no accounts: register on the storefront (the OTP email will not arrive with mail off), or insert users with an argon2 hash. For an admin, set `role = 'admin'`.

Remove it all at the end: `docker rm -f bookstore-test-pg`.

## Round 2: missing features

Started 03/12/2026. Goal: payment confirmation, order jobs, then every admin and storefront screen that was missing. One phase at a time (backend + tests → frontend → `tsc`, lint, vitest, browser check → this file → stop at a checkpoint). **No database schema changes.** The user commits; nothing is committed for them.

### Decisions (from the user)

| Topic | Decision |
|---|---|
| Fake payment | **Pay** and **Simulate fail** buttons, only when `PAYMENTS_SIMULATOR=true`. Failed shows **Try again** (same QR, same deadline) |
| No SePay config | With the simulator on, bank orders use a clearly marked placeholder QR |
| Jobs on existing data | Behind `ORDER_JOBS_ENABLED` (off by default). Already-overdue orders are processed **without emails**; orders that become overdue later get emails |
| 7-day jobs | Days stay real days. Tested by automated tests |
| Notification bell | **Admin only**, derived from pending work, no database change |
| Recommendations | Purchases + favorites for preference, last-30-day sales + favorites for popularity. No views |
| Blog editor | HTML text box + preview; content cleaned of scripts. No rich-text library |
| FAQ / Privacy / Terms | Front-end placeholder pages. No admin static-pages editor. About stays as is |
| Contact replies | Members get a Messages page; guests see a "sign in to see replies" note |
| UI | Follow existing screens and components |
| Newsletter unsubscribe | Ignored (not important). The box still promises one-click unsubscribe |

Planning choices accepted with the plan: expiry is a 30 s sweep, not a delayed job per order; guests pay from the confirmation link only; print slip is a browser print of the order; recommendation score is `2·(shares an author) + 1·(shares a category) + popularity`; the bell counts new return requests, complaints, contact messages, pending reviews and orders awaiting confirmation (refresh on navigation and every 60 s, no read state); `sanitize-html` is the one new backend dependency.

### Phases

| # | Phase | Scope | Status | Covers |
|---|---|---|---|---|
| 1 | Payment simulator and retry | `payments/` service, simulate and retry routes, card buttons | [x] | part of O01 |
| 2 | Order jobs | S07 expiry, S08 refused restock, S09 auto-complete | [x] | rest of O01 except the webhook |
| 3 | Returns, refunds, completion | Admin returns screen, order detail extras + print slip; member confirm received, request return, refund form, transaction history; "can't be cancelled" confirmation | [x] | D01 D07 O07 |
| 4 | Complaints | Admin screen; storefront submit, list, detail | [x] | D02 |
| 5 | Reviews | Remove duplicate `POST /books/:slug/reviews`; write review, my reviews, filters; public `GET /reviews` + `/reviews` page; admin bulk | [x] | D09 (bulk) O05 O07 |
| 6 | Catalog | Book gallery, author photo, Publishers page, category sort order, bulk delete; storefront author/publisher filters, search suggestions | [x] | D05 D06 D09 |
| 7 | Stock imports and movements | Import form and history, movement history, increase/decrease | [x] | D03 O04 (movements) |
| 8 | Customers and profiles | Lock/unlock, edit; admin phone/avatar; member avatar | [x] | D04 D10 |
| 9 | Content | Sanitize blog HTML, fix content bugs; admin blog + contact inbox; saved articles, popular posts, member messages, placeholder pages and footer links | [x] | O02 (except audit log, role screen, newsletter, static pages) |
| 10 | Reports, dashboard, audit log, coupons | Date range, grouping, charts, CSV (fix formula injection first); audit screen; coupon toggle | [x] | D08 D09 D11 O02 O03 (CSV) |
| 11 | Admin notification bell | `GET /admin/notifications` + topbar dropdown (after 3, 4, 5, 9) | [x] | |
| 12 | Recommendations | `GET /recommendations`; row on home and book page, loaded in the browser | [x] | M15 (except views) |
| 13 | Docs and final sweep | `API.md`, `fe-types.md`, README; full run with `next build`; browser pass; remove the test database | [x] | |

Not included: the SePay webhook, pay from Track Order, admin static-pages editor, guest reply lookup, save-for-later, 2FA/Google login, sample reading, book requests, role management screen, the login/proxy security items (O03 other than CSV), newsletter unsubscribe.

### Round 2 progress notes

- **Phase 1 Payment simulator and retry (done, verified).** BE: new `src/payments/`; `PaymentsService.applyBankTransaction()` holds the bank-transfer rules (dbV2 §3.2), so the real webhook only adds a route and a signature check; `POST /orders/{orderNumber}/simulate-payment` (404 unless `PAYMENTS_SIMULATOR=true`) and `/retry-payment`; placeholder QR when SePay is unset and the simulator is on; order responses carry `paymentSimulator`; `.env.example` lists `SEPAY_BANK`, `SEPAY_ACCOUNT`, `PAYMENTS_SIMULATOR`. FE: bank transfer card (confirmation page, member order detail) has Pay / Simulate fail / Try again. Choices: a real transfer arriving while the payment is `failed` still confirms; Pay on a paid order records nothing. Verified: vitest 187 passed, 1 skipped (all database specs on), `tsc`, oxlint, `nest build`; `next typegen`, `tsc`, eslint (one old `<img>` warning); Chrome run against the local DB (guest and member fail → retry → pay; deadline passing while the page is open). Not covered: `next build` (Phase 13), real email delivery, a real SePay QR.
- **Phase 2 Order jobs (done, verified).** BE: new `src/order-jobs/`; a 30 s BullMQ job scheduler on `order-jobs`, worker declared `autorun: false` and started only when `ORDER_JOBS_ENABLED=true` (`.env.example` has it as `false`). Each order runs in its own transaction: lock the row in the old status, re-check in a **separate** statement, then move (a single `UPDATE … WHERE NOT EXISTS` can miss a return request committed a moment earlier). `system_settings.order_jobs_enabled_at` is written once and filtered out of `SettingsService.all()`. For S09, an order whose return was rejected after the window falls due at the rejection time. FE: the confirmation page now says "Order cancelled" instead of "Your order is placed". Verified: vitest 206 passed, 1 skipped (all database specs on), `tsc`, oxlint, `nest build`; storefront `next typegen`, `tsc`, eslint; live run with QR lifetime set to 1 minute in admin Settings (cancelled after about 60 s, stock back, one email queued; the order already overdue at first enable was cancelled with none); live run with jobs off left an overdue order untouched. Not verified live: S08 and S09 (day-long waits; covered by integration tests with backdated rows).
- Note for operating it: the marker is set on the **first** enable only, so if the jobs are switched off later and on again, orders that fell due in between do get emails. Delivered orders with no `delivered_at`, or refused ones with no `refused_at`, are never picked up.
- **Phase 3 Returns, refunds, completion (done, verified).** BE: `GET /admin/return-requests/stats`; competing decisions and "order no longer delivered" give **409**; the list and decision include soft-deleted users (the old join dropped them and the row mapper would crash); return detail (admin and member) returns the photos that can still be signed instead of failing the whole call, so a lost file cannot block a decision; restock on approval locks books in id order. Admin FE: `features/returns/` at `/admin/return-requests` (tabs, detail, approve with confirm / reject with reason), order detail adds return card, payment amount/QR/expiry, key dates, history `from → to`, and **Print slip** (portal into `<body>` + `body:has(> .print-slip)` print CSS). Storefront: Confirm received, Request return (1–5 photos, seal tick), return status panel, refund form prefilled from saved accounts, "Refund details needed" badge (M08), `/account/transactions`, confirm popup before placing an order (M03, native `<dialog>`). Verified: vitest 212 passed, 1 skipped (all database specs on), `tsc`, oxlint, `nest build`; storefront `next typegen`, `tsc`, eslint (old warning only); Chrome acceptance run, 50 checks plus 8 for the rejected path and for the return form surviving the page's 10 s refresh; slip prints on one page. Photo uploads ran against an in-memory stand-in for Supabase Storage on localhost, **not** real Storage.
- Not built (in dbV2 M19 but not in the plan): the "Delivered goods" filter on the member order list (`delivered` still returnable / `returned` awaiting refund details). Known limit: photos uploaded for a return that is then not sent stay in Storage (see O03).
- **Phase 4 Complaints (done, verified).** BE fixes found while building (each reproduced by a test first): the note sent with `in_progress` was not validated at all (any type or length was saved); notes are now trimmed; one photo lost from Storage broke the complaint page for both member and admin (and so blocked the reply) — `evidenceUrls` is gone, both use `availableEvidenceUrls`; admin detail adds `missingImages`; member list/detail add `orderCode`. Admin FE: `features/complaints/` at `/admin/complaints` (tabs from `/stats`, type filter, search; detail with photos, related order, "Mark in progress", resolve/reject with a reply and a confirm). Shared `components/ui/evidence-photos.tsx` now serves returns and complaints. Storefront: `/account/complaints` (list, `new`, `[id]`), "Report a problem with this order" on the order page (preselects the order), shared `components/common/photo-picker.tsx` used by the return and complaint forms. Verified: vitest 218 passed, 1 skipped (all database specs on), `tsc`, oxlint, `nest build`; storefront `next typegen`, `tsc`, eslint (old warning only); Chrome run of 28 complaint checks, and the Phase 3 browser runs repeated after the photo-picker change. Photo uploads again ran against the local stand-in, **not** real Storage.
- **Phase 5 Reviews (done, verified).** BE: removed the content-module `POST /books/:slug/reviews`. It was worse than the plan said: `ContentModule` loads first, so it also captured the member route, and posting a review by book id answered **404** (reproduced on the local stack) — no member could write one. New `src/routes.spec.ts` fails when two controllers declare the same route. The member route is now `user` role only (as the removed one was). Public `GET /reviews` (approved, books on sale, same filters); `GET /users/me/reviews` takes `bookId` and returns `bookSlug`, and still names soft-deleted books. Admin FE: row selection with bulk approve / reject-with-reason on `/admin/reviews`. Storefront: write a review on the book page (stars, title, text, up to 5 photos of 5 MB), filters and pagination there, `/account/reviews`, `/reviews` page linked in the footer. Verified: vitest 222 passed, 1 skipped (all database specs on), `tsc`, oxlint, `nest build`; storefront `next typegen`, `tsc`, eslint (old warning only); Chrome run of 36 review checks, plus the return-form and complaint runs repeated. Review photos went to the local storage stand-in, **not** real Storage.
- **Open, needs the user's decision (found in Phase 5):** `supabase/data/seed_bookshop.sql` writes `books.rating_avg`/`rating_count` with no rows in `reviews`, and trigger `refresh_book_rating` recounts from approved reviews only. The first approval on such a book replaces its imported score (seen locally: 4.1 from 245 ratings became 5.0 from 1). Newly reachable because members can now write reviews. Nothing was changed.
- Approved reviews reach the public pages when the cached query expires (`cacheLife("minutes")`), not instantly.
- **Phase 6 Catalog (done, verified).** BE: category list sorts by `order`; category bulk delete removes subcategories first (a parent ticked before its child used to be refused). Admin FE: book Gallery card (up to 10 images, reorder, remove); author photo upload; `/books/publishers` page and tab; category "Shop order" field, column and sort; bulk delete for categories and authors (`components/list/use-bulk-delete.tsx`); `lib/upload.ts` + `components/ui/image-upload-button.tsx`. Storefront: photo thumbnails on the book page; publisher name links to its books; author photos; Authors and Publishers filters on the shop; header search suggestions with keyboard support (debounced, each term fetched once). Verified: vitest 226 passed (all database specs on), `tsc`, oxlint, `nest build`; storefront `next typegen`, `tsc`, eslint (old warning only), **`next build`** (112 pages); Chrome run of 37 catalog checks, and the Phase 3 and 5 browser runs repeated. Uploads went to the local storage stand-in, **not** real Storage.
- Known limits: suggestions share one 100-per-minute bucket for all visitors (O03, no `trust proxy`); past it they stop quietly and pressing Enter still searches. Images removed from a gallery or replaced stay in Storage (O03).
- **Phase 7 Stock imports and movements (done, verified).** BE fixes: a `null` line in an import passed validation (reproduced by a test first; by reading the code the service would then answer 500); and, found by reading the code and now covered by tests but not seen failing on their own: movement history answered 404 for a soft-deleted book although old imports link to it; a deleted admin's name disappeared from imports and movements. New `GET /admin/inventory/{bookId}`; import list takes `q` and `sort=created|cost`; movement rows carry `refLabel`; supplier and note are trimmed. Admin FE: `/inventory/imports` (list, `new` with book search and a confirm step, detail), `/inventory/books/:id` history with links to the order, return or import; Adjust dialog sets, adds or removes; choosing "Restock from supplier" opens a new import with the book on it instead of saving an adjustment. Verified: vitest 232 passed, 1 skipped (all database specs on; the skip is a catalog test that needs particular data in the database), `tsc`, oxlint, `nest build`; admin `tsc` + eslint (old warning only); Chrome run of 49 inventory checks. `next build` is left to Phase 13.
- **Phase 8 Customers and profiles (done, verified).** BE fixes (each reproduced by a test first): `PATCH /users/me` left every field that was not sent out of its reply (the stored data was safe) and accepted an empty body, because the validated DTO carries unsent fields as `undefined`; `PUT /admin/customers/{id}` saved the whole loaded row, so an edit overlapping a lock could undo the lock; a lock reason was not trimmed. `PATCH /users/me` and `/uploads/avatar` already accepted admins. Admin FE: customer detail shows the photo, edits name and phone, locks (reason required) and unlocks (reason optional); Settings edits own phone and photo, shown in the sidebar and top bar. Storefront: photo upload and removal in account settings (applied on Save), photo beside the name in the account menu; also fixed every account page scrolling sideways on narrow screens. Verified: vitest 235 passed, 1 skipped (all database specs on), `tsc`, oxlint, `nest build`; `next typegen`, `tsc`, eslint (old warning only); Chrome run of 52 customer and profile checks. Uploads went to the local storage stand-in, **not** real Storage. `next build` is left to Phase 13.
- Known limits: the lock reason is only in the audit log (it has a screen since Phase 10). Replaced or removed avatars stay in Storage (O03).
- **After Phase 8: account "uncached data" notice fixed.** Orders, Addresses, Bank accounts and Settings fetched at page level; `account/loading.tsx` does not cover navigation between sibling account pages. Each now fetches inside its own `<Suspense>`, so the heading shows before the data. Verified: all nine account pages clean in `next dev` (direct visit and in-app navigation); Chrome run of 26 form and slow-database checks, the 52 Phase 8 checks again; `tsc`, eslint, **`next build`** (112 pages, which also covers Phase 8).
- **Phase 9 Content (done, verified).** BE fixes (reproduced by tests against the old code first): a reply to a closed message answered 403 (now **409**); a message could be `replied` with no reply, or `new` after being answered; a blank reply, `null` for a post's title or status, and slugs `popular`/`featured` (unreachable behind those routes) passed validation; `updatePost` wrote `view_count` back to its old value. Blog HTML is now cleaned (`sanitize-html`) on save and on every public read. **Contract change:** `GET /blog/posts/{slug}` no longer counts a view; the storefront caches that call, so it counted cache refreshes, not readers. The browser now calls `POST /blog/posts/{slug}/view`. New: `GET /me/saved-articles/{postId}`, admin blog and contact `stats`, admin `sort`. Admin FE: `features/blog/` (`/blog`, HTML editor with sandboxed preview, cover upload) and `features/messages/` (`/messages` inbox, reply, close, reopen; warns that a guest never sees a reply). Storefront: save article, `/account/saved-articles`, "Most read" on `/blogs`, `/account/messages`, "Sign in to see replies" on the contact form, `/faq`, `/privacy`, `/terms` placeholders, footer and newsletter links. Verified: vitest 253 passed (all database specs on), `tsc`, oxlint, `nest build`; storefront `next typegen`, `tsc`, eslint (old warning only), `next build` (output removed afterwards); Chrome run of 57 content checks. The cover upload went to the local storage stand-in, **not** real Storage.
- Known limits: view counts can be inflated by anyone (public route, throttled only; O03). Approved or edited posts reach public pages when the cached query expires. Replaced covers stay in Storage (O03). Local test accounts `admin@test.local` / `member@test.local` in `bookstore_dev` were reset to password `Passw0rd1`; that database's blog posts and contact messages were replaced by the browser run's.
- **Phase 10 Reports, dashboard, audit log, coupons (done, verified).** BE fixes (reproduced by tests against the old code first): CSV export wrote text cells that a spreadsheet runs as formulas; the export refused `limit`; an empty period exported a file with no header; the audit list showed no name for a deleted admin, and a lone `to` silently added a 30-day window. New: export of `orders-over-time` and `coupons`; audit list `q`. Admin FE: `/reports` has preset and custom dates, day/week/month grouping (all in the URL), seven summary cards, orders-by-status bars, a Coupons tab and Export CSV per table; Dashboard period (7/30/90 days, 12 months); new `features/audit/` at `/audit-logs` (search, record type and date filters, before/after dialog); Enable/Disable button on each coupon row; `http.download` + `lib/download.ts`; the line chart no longer overlaps labels, dots or bars when there are many points. Verified: vitest 262 passed, 1 skipped (all database specs on), `tsc`, oxlint, `nest build`; `next typegen`, `tsc`, eslint on `src` (old warning only); Chrome run of 61 checks (the one miss is the 401 the login page gets before sign-in), then two phone-width header fixes checked by screenshot. `next build` is left to Phase 13.
- Known limits: the CSV downloads were checked as text, not opened in Excel. Report figures are cached for 180 s, so they can lag the live Dashboard cards. The revenue CSV holds only periods that had orders, and its `orderCount` counts completed orders (the screen's Orders column counts orders placed). Audit search has no index, which matters only once the log is large. The browser run added 45 backdated completed orders and coupons `P10SAVE` / `P10OLD` to `bookstore_dev`.
- **Phase 11 Admin notification bell (done, verified).** BE: new `src/admin/notifications/`; `GET /admin/notifications` counts orders `pending_confirmation`, return requests `requested`, complaints `new`, contact messages `new`, reviews `pending` (same conditions as each screen's tab), plus `total`; nothing is stored. Admin FE: bell in the top bar (`layouts/admin-layout/notification-bell.tsx`, `features/notifications/`) with the total (capped at 99+) and one row per kind linking to that list's tab. Refreshes on navigation, after any save on the current page, and every 60 s; paused while the browser tab is hidden. A failed background call keeps the last numbers and does not redirect to login. Verified: vitest 264 passed, 1 skipped (all database specs on), `tsc`, oxlint, `nest build`; `next typegen`, `tsc`, eslint on `src` (old warning only); Chrome run of 39 checks. `next build` is left to Phase 13.
- Known limit: a visible admin tab now calls the API every minute, which renews the sign-in each time the access token runs out, so an admin tab left open stays signed in. The browser run added a few pending orders, a return request, complaints and reviews to `bookstore_dev`.
- **Phase 12 Recommendations (done, verified).** BE: `GET /recommendations?limit=` (optional sign-in) in the catalog module, computed per request with one query; score `2·(shares an author) + 1·(shares a category) + popularity`, ties by `sold_count` then newest. "Bought" = orders `pending_confirmation`, `confirmed`, `shipping`, `delivered`, `completed` (not unpaid, cancelled, refused or returned); bought and saved books are left out. 30-day sales count by `delivered_at`. Out-of-stock books can appear. `list`, `related` and the new query now share one card loader. Storefront: "Recommended for you" (`components/features/book/recommended-books.tsx`) after New Arrivals on the home page and at the bottom of the book page, where it skips the current book and those under "You May Also Like"; loaded in the browser, hidden when empty or when the call fails. Verified: vitest 271 passed (all database specs on), `tsc`, oxlint, `nest build`; `next typegen`, `tsc`, eslint on `src` (old warning only); Chrome run of 23 checks (22 passed; the miss is the next line). `next build` is left to Phase 13.
- ~~**Open for Phase 13:** at 375px the home page scrolls sideways by 39px because of the "Add to cart" buttons in the New Arrivals cards.~~ Fixed in Phase 13.
- **Phase 13 Docs and final sweep (done, verified).** Docs: `API.md` corrected (order workers exist, the storefront and admin use the real API, endpoint counts), `fe-types.md` brought up to date with the current types, root `README.md` feature list rewritten with what is still missing. Fixed: book cards wrap the price and button row (home page at 375px); the last old `<img>` eslint warning (admin book cover now uses `next/image`); account Settings scrolled sideways by 20px at 320px; admin order and return detail scrolled sideways by 4px and 2px at 375px. Verified: vitest 271 passed (all database specs on), `tsc`, oxlint, `nest build`; `next typegen`, `tsc`, `eslint .` with no warnings, `next build` (119 pages). Chrome, production build against the local DB: the end-to-end acceptance run (bank order, pay, ship, deliver, return, approve, refund, transaction history; an unpaid order cancelled and restocked by the job; fail, retry, pay); a sweep of 24 guest and 20 member screens at 1280, 375 and 320px and 30 admin screens at 1280 and 375px. After the three layout fixes only those pages were checked again, not the whole sweep. Uploads went to a local storage stand-in, **not** real Storage. The test database was removed.
- Not verified: real Supabase Storage, real email delivery, a real SePay QR, the day-long S08/S09 jobs outside automated tests, admin screens at 320px.
- **After Phase 13: admin accounts could sign in on the customer tab (fixed).** `POST /auth/login` now refuses `role = admin` with **403 `CUSTOMER_ONLY`** (only after the password checks out), and `POST /auth/refresh` ends a customer session that belongs to an admin. The login form says to use the Admin tab. Staff need a separate customer account to try the storefront. Verified: 6 new unit tests in `auth.service.spec.ts` (2 failed before the change), vitest without a database (111 passed, 166 database tests skipped), `tsc`, oxlint, `nest build`, storefront `tsc` and eslint; Chrome run of both tabs against the **real** database at the user's request (order jobs off; mail, Redis and storage local).
