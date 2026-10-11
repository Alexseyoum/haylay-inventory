# Progress log

One entry per checkpoint: what was built, what changed, what to QA, what is next. Newest first. Keep entries short; this file exists so context survives session resets and automatic compaction. Requirements and decisions live in [REQUIREMENTS.md](REQUIREMENTS.md).

## Checkpoint 8 — 2026-10-11 — Ethiopic font, demo seed, production build

**Built:**
- Noto Sans Ethiopic (via next/font) added to the font stack after Geist, so Amharic and Tigrinya labels and values render everywhere without changing the Latin look. App title is now "Inventory & Sales System".
- Seed now includes 4 sales (cash and payment plans, one still partly paid), 6 payments, 3 expenses and matching ledger movements, so the dashboards and Reports are populated on a fresh database. `npm run db:seed -- --force` reloads it.
- Uploads path marked with the turbopackIgnore hint so `next build` no longer traces the project folder.
- README gains a screens-by-role table; REQUIREMENTS gains new unknowns (partial returns, receipts, petty cash by salespeople, low-stock alerts).
- Playwright assertion timeout raised to 20 s: dev mode compiles routes and actions on first use, which made one dialog exceed 10 s during a full run.

**Verified:** typecheck, lint, `next build` with no warnings, seed trial on a scratch database (4 sales, 6 payments, 3 expenses, 91 movements, ledger and paid amounts reconcile), 25 Playwright tests pass.

**Demo instructions:** `npm run db:seed -- --force` for clean data, then `npm run build && npm start` for a fast demo on http://localhost:3000. Accounts in the README.

**Next:** client feedback. Candidates already identified: inline editing of quantity and custom cells on the item table, per-person quotas inside a shop, receipts, partial returns, low-stock alerts, branding assets.

## Checkpoint 7 — 2026-10-11 — Dashboards, reports, expenses

**Built:**
- `/expenses` (owner): record money going out (date, category with quick-pick of earlier categories, description, amount, paid by, optional location), list, delete with confirmation. Idempotent create.
- `/reports` (owner): period presets (today, last 7 days, this month, last month) plus free from/to dates and a shop filter. Tiles: sales, gross margin (with % of sales), money received (refunds shown), to be collected (all time), expenses, net cash (received − refunds − expenses). Tables: sales by shop, top items with units and margin, money received by method, customers who owe, sales by day, expenses by category. Void sales are excluded from sales but their refunds count in cash.
- Owner dashboard: sales today, sales this month, to be collected, units in stock, items, locations, customers, "sold out at shops" (item/shop pairs at zero), recent sales, stock by location, recent activity.
- Sales dashboard: sales today and this month at the shop, to be collected from the shop's payment plans, units available, recent sales, stock at the shop, and a New sale button.

**Files:** `src/server/{expenses,reports}/*`, `src/server/dashboard/queries.ts`, `src/components/{expenses,reports}/*`, `src/components/dashboard/{owner-dashboard,sales-dashboard,recent-sales}.tsx`, pages under `src/app/(app)/{expenses,reports}`.

**Verified:** typecheck, lint, 25 Playwright tests (new: owner records an expense, sees it on Reports under its category, switches period, deletes it; salesperson is denied Reports and Expenses). Reports page fits a 400px screen (filters wrap, tables scroll).

**QA:** Reports as owner with "This month": figures should match the Sales and Expenses pages; try the shop filter. Dashboard tiles link to the right screens.

**Next:** done, see checkpoint 8.

## Checkpoint 6 — 2026-10-11 — Sales, customers, payment plans

**Built:**
- `/customers`: list with balance owed, search, add/edit; owner may delete a customer with no sales. `/customers/[id]`: balance owed, total bought, total paid, sales and payments. A salesperson sees the balance but only the sales of their own shop.
- `/sales/new`: shop (fixed for a salesperson), date, customer (walk-in or account, with a "New customer" shortcut), item lines from the shop stock with the selling price prefilled and editable, discount, amount paid now (defaults to the total), method, reference, note. Live totals. Server recomputes everything, writes SALE movements through the ledger, numbers the sale SAL-YYYY-NNNN, records the payment, and refuses a sale that is not fully paid without a customer.
- `/sales`: list with shop and status filters, totals and outstanding in the header. `/sales/[id]`: lines, totals, balance, payments; "Record payment" for open sales (idempotent); owner-only "Void sale" with a reason: stock returns as SALE_REVERSAL movements and any money received is written as a negative refund payment so the cash book stays honest. Owner also sees unit cost and margin.
- Status labels: Paid, Partly paid, Unpaid (PARTIALLY_PAID with nothing paid), Void.

**Fix on the way:** the shared `optionalId` schema now accepts `null` (walk-in customer); Playwright waits for network idle after navigation because dev-mode compilation made clicks race hydration; the other-shop test asserts on the Not-found page because streamed routes return 200.

**Files:** `src/server/{customers,sales}/*`, `src/components/{customers,sales}/*`, `src/domain/sales.ts`, pages under `src/app/(app)/{customers,sales}`.

**Verified:** typecheck, lint, 23 Playwright tests (new: cash sale and stock leaves the shop; payment-plan sale refused without a customer, then recorded with a deposit and settled by a later payment; other-shop salesperson cannot see it; owner sees margin and voids both, stock returns, refund recorded). Ledger and payment sums reconcile.

**Note:** a few sales recorded by test runs that aborted before the void step remain in the dev database as ordinary paid sales by Kidus; `npm run db:seed -- --force` clears them.

**QA:** as sales.addis: New sale (cash), then one on a payment plan for Abebe Garage with a deposit; open the customer, record the rest. As owner: Sales list across shops, open a sale, see margin, void one.

**Next:** done, see checkpoint 7.

## Checkpoint 5 — 2026-10-11 — Stock: receive, adjust, transfer, ledger

**Built:** `/stock` for both roles. Owner: tiles with units per location, three dialogs (Receive into a location with unit cost and optional purchase-price update; Adjust to a counted quantity with a reason, the difference is recorded; Transfer between two locations as a paired out/in movement), and the full ledger with location and movement-type filters and unit costs. Salesperson: the ledger of their own shop only, read-only, no costs.

**Ledger core** (`src/server/stock/ledger.ts`): `applyMovement` locks the StockLevel row (`SELECT … FOR UPDATE` inside the transaction), refuses to go below zero with a clear message, updates the cached level and appends the movement with `balanceAfter`. Sales will reuse it in checkpoint 6.

**Files:** `src/server/stock/{ledger,queries,actions}.ts`, `src/components/stock/*`, `src/domain/stock.ts` (movement labels), `src/app/(app)/stock/`.

**Not done on purpose:** no idempotency key on stock movements yet (the dialogs disable submit while saving); no item search box inside the dialogs (plain select, fine for the demo catalogue).

**Verified:** typecheck, lint, 19 Playwright tests (new: receive 5, refused over-transfer, transfer 2, count both locations back; filter by type; salesperson sees only their shop ledger). Ledger reconciles with the cached levels after the test run.

**QA:** Stock as owner: receive into a warehouse, transfer to a shop, adjust after a count, check the Items page quantities follow. Try transferring more than available. As sales.addis: Stock shows the shop ledger only.

**Next:** done, see checkpoint 6.

## Checkpoint 4 — 2026-10-11 — Item column manager

**Built:** Settings > Item columns (`/settings/columns`): every column of the item table in display order. The owner can rename any column in any language (e.g. Quantity → ብዛት), add custom columns (text, number, date, money, optionally required), change the type of a custom column, reorder with up/down, hide/show, and delete custom columns (the values are removed from every item with one jsonb update). Built-in columns keep their type and cannot be deleted; Part name and Item code cannot be hidden.

**Keys:** custom columns get a stable key `c_<slug>` from the label, or a random `c_xxxxxxxx` for non-Latin labels; keys never collide with built-in or Item fields (`RESERVED_KEYS`).

**Files:** `src/server/columns/actions.ts`, `src/components/settings/column-dialog.tsx`, `columns-table.tsx`, `src/app/(app)/settings/columns/`.

**Verified:** typecheck, lint, 17 Playwright tests (new: rename Quantity to ብዛት and see it on the items screen and in the item form, add/reorder/delete a custom column with an Amharic name, built-ins have no delete button, salesperson denied).

**QA:** Settings > Item columns: rename a few columns to Amharic/Tigrinya, add a column, hide the picture column, reorder; then open Items and the Add item form.

**Next:** done, see checkpoint 5.

## Checkpoint 3 — 2026-10-11 — Items screen with pictures and custom columns

**Built:** `/items` for both roles, driven by the `ItemColumn` definitions (labels, order, visibility):
- Owner: every item with quantity per location (total plus a per-location breakdown), purchase and selling price, picture thumbnail, custom columns; search across every column including Amharic values; show/hide inactive; add, edit, deactivate/reactivate, delete (with confirmation; items that were ever sold can only be deactivated).
- Salesperson: active items with the quantity at their shop only; no purchase prices, no other locations, no editing.
- Add/edit dialog: built-in fields use the owner's column labels, custom columns render by type (text, number, date, money), description, picture upload (JPEG/PNG/WebP/GIF up to 5 MB).
- Pictures: resized to max 1200px plus a 240px thumbnail with sharp, stored as WebP under `uploads/items/` (git-ignored; `UPLOADS_DIR` overrides), served only to signed-in users by `/api/uploads/items/[file]`. Server action body limit raised to 6 MB in `next.config.ts`. `sharp` moved to dependencies.

**Key files:** `src/domain/item-columns.ts` (column types, attribute validation built from the definitions), `src/lib/uploads.ts`, `src/server/items/{queries,actions}.ts`, `src/components/items/*`.

**Verified:** typecheck, lint, 15 Playwright tests (new: add item with Amharic custom value, search it, upload a generated PNG and fetch it back, delete; unauthenticated picture request refused; salesperson view). Delete tests now wait for the success toast, because the confirm dialog hides the table and made the old row check pass early.

**QA:** Items as owner: add an item, upload a real photo from your phone/laptop, edit it, search in Amharic, delete it. As sales.addis: see only Addis Ababa Shop quantities, no purchase price column.

**Next:** done, see checkpoint 4.

## Checkpoint 2 — 2026-10-11 — Locations screen

**Built:** Settings > Locations (`/settings/locations`): table of warehouses and shops with city, address, stock on hand (items/units), assigned staff and status; add and edit dialog (name, type, city, address); deactivate/reactivate; delete when a location has no history.

**Rules enforced on the server** (`src/server/locations/actions.ts`): a shop with salespeople assigned cannot change type or be deactivated; a location holding stock cannot be deactivated; a location with movements, sales, expenses or stock rows cannot be deleted (deactivate instead). Every change is written to the activity log.

**Shared pieces added:** `ConfirmDialog` (`src/components/app/confirm-dialog.tsx`) for irreversible actions; `listLocationRows` query; `locationIdSchema`, `setLocationActiveSchema`.

**Verified:** typecheck, lint, 12 Playwright tests (new: owner add/rename/delete a location, salesperson denied).

**QA:** Settings > Locations as owner: add a shop, edit it, try to deactivate a shop with stock (should refuse with a message), delete the test shop.

**Next:** done, see checkpoint 3.

## Checkpoint 1 — 2026-10-11 — reshape to inventory and sales

**Tag:** `platform-bootstrap` marks the last commit with the agency modules (recoverable any time).

**Removed from main:** enquiries, projects/deliverables, HR (employees, attendance, leave), quotations, services, the old invoices/payments screens, roles MANAGER/HR/CREATIVE, the teal/gold palette and the old init migration.

**Added / reshaped:**
- Schema (`prisma/schema.prisma`, fresh migration `20261011120000_init`): Role OWNER|SALES, User.shopId, Location, ItemColumn, Item (attributes Json), StockLevel, StockMovement, Customer, Sale, SaleItem, Payment, Expense, Counter, ActivityLog.
- Abilities: OWNER manages all; SALES reads Items, and only their own shop (Location, Stock, Sale) plus Customers and Payments; `Cost` subject gates purchase prices.
- Session carries `shopId`/`shopName`. Numbering: SAL-YYYY-NNNN. Transitions: Sale PAID/PARTIALLY_PAID -> VOID.
- Schemas: users (shop required for SALES), locations.
- Shell: neutral text mark "Inventory & Sales System", neutral slate/blue tokens (`brand-*`, `brand-accent-*`), nav groups Overview/Inventory/Sales/Admin (only Dashboard and Settings linked so far).
- Settings > Users: role + shop assignment (create and change), last-owner and self guards kept.
- Dashboard: owner overview (items, units, locations, customers, stock by location, activity) and sales overview (own shop stock only, notice when unassigned).
- Seed: 4 locations (warehouse + shop in Addis Ababa and Mekele, an assumption), owner + 2 salespeople, 9 item columns (7 built-in, 2 custom incl. an Amharic label), 14 items with Amharic names in a custom column, opening stock received into warehouses and transferred to shops, 3 customers, activity entries.
- Tests rewritten for OWNER vs SALES. Docs: CONVENTIONS.md and README rewritten; `.gitignore` ignores `/uploads/`.

**Verified:** typecheck, lint, migration and seed against PostgreSQL (ledger matches cached levels: 14 items, 84 movements, 56 levels, 2185 units), all 10 Playwright tests pass.

**QA when the database is up:** sign in as all three accounts; owner sees four locations and Settings > Users with shop assignment; salesperson sees only their shop and is bounced from /settings.

**Next:** done, see checkpoint 2.

## Checkpoint 0 — 2026-10-11 — bootstrap and brainstorm

**State:** repo bootstrapped from the internal platform (commit `6451213`), agency modules still present, database never started on this machine.

**Environment verified:** Node 22.14, npm 11.6, Docker 29.8 running, host port 5434 free, `.env` present with all keys.

**Decided:** see REQUIREMENTS.md → Decisions. Build order below.

**Known doc drift to fix in checkpoint 1:** CONVENTIONS.md and the compose.yaml comment say port 5433 (actual 5434); CONVENTIONS says cookie prefix `Haylay.` (actual `haylay`).

**Build order:**
1. Tag `platform-bootstrap`, strip agency modules, new schema and fresh init migration, roles OWNER/SALES, seed (4 locations, Ethiopic item names, 1 owner, 2 salespeople), neutral sign-in and brand.
2. Locations: owner adds, edits and deactivates warehouses and shops (name, type, city), assigns a salesperson to a shop.
3. Owner items table (per-location quantities, images, custom columns), add/edit/delete, image upload.
4. Column manager: rename built-ins, add/rename/reorder/retype/delete custom columns.
5. Stock: receive, adjust, transfer warehouse → shop.
6. Sales view: my shop's items, record a sale, customer accounts with deposit and balance, later payments.
7. Owner dashboard, reports, expenses.
8. Ethiopic font, polish, Playwright tests for the role split.

**Next:** done, see checkpoint 1.
