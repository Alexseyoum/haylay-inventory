# Progress log

One entry per checkpoint: what was built, what changed, what to QA, what is next. Newest first. Keep entries short; this file exists so context survives session resets and automatic compaction. Requirements and decisions live in [REQUIREMENTS.md](REQUIREMENTS.md).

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

**Next:** checkpoint 1.
