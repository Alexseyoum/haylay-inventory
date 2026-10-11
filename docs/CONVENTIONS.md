# Engineering conventions

This document describes how the Haylay Inventory & Sales codebase is organised and the rules every module follows. Read it before adding a feature. Requirements and decisions live in [REQUIREMENTS.md](REQUIREMENTS.md); the checkpoint log in [PROGRESS.md](PROGRESS.md).

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 App Router (`src/app`), TypeScript, React 19 |
| Styling | Tailwind CSS 4 with shadcn/ui ("base-nova" style on Base UI primitives) |
| Data | PostgreSQL 16 (Docker, host port 5434), Prisma 7 with `@prisma/adapter-pg`, generated client in `src/generated/prisma` (git-ignored, rebuilt by `prisma generate`) |
| Auth | better-auth (email + password, server-side sessions, httpOnly cookie prefixed `haylay`), public sign-up disabled |
| Authorization | CASL abilities derived from the user's role (`src/lib/abilities.ts`) |
| Validation | Zod 4 schemas at every input boundary (`src/domain/schemas.ts`) |
| Forms | React Hook Form where line-item editors need it, otherwise plain forms calling server actions |

## Layout

```
src/app/(auth)/login          public login page + server actions (sign in / sign out)
src/app/(app)/<route>         authenticated pages; the group layout verifies the session
src/app/api/auth/[...all]     better-auth handler
src/server/<module>/queries.ts   read functions (scoped by the current user)
src/server/<module>/actions.ts   "use server" mutations returning ActionResult
src/components/app            shared chrome: sidebar, page header, badges, empty state, simple select
src/components/<module>       module-specific client components
src/components/ui             shadcn/ui primitives
src/domain                    schemas, status transitions (pure, framework-free)
src/lib                       db, auth, session (DAL), abilities, money, format, numbering, activity
prisma                        schema, migrations, seed
tests/e2e                     Playwright tests (authentication, authorization, responsive layout)
```

## Roles

| Role | Access |
| --- | --- |
| OWNER | everything: items, columns, locations, stock, sales, customers, reports, users and settings; sees purchase prices and margins |
| SALES | their own shop only: its stock, sales from it, customers and payments; never purchase prices, other locations, reports or settings |

Abilities are defined once in `src/lib/abilities.ts`. Pages use `requirePageAbility(action, subject)` (redirects), server actions use `requireAbility(action, subject, record?)` (throws), and UI uses `canDo(...)` only to hide controls. Record-level scoping for salespeople (their `shopId`) is applied in Prisma `where` clauses, never only in the UI. Purchase prices are included in query results only when the ability allows `read` on the `Cost` subject.

## Request lifecycle

1. `src/proxy.ts` performs an optimistic redirect based on the presence of the session cookie.
2. The `(app)` layout calls `requireUser()` from `src/lib/session.ts`, which validates the session against the database and loads the trusted role and shop.
3. Pages read data through `src/server/<module>/queries.ts`, passing the current user.
4. Client components call server actions with plain objects. Every action is wrapped in `runAction(...)` and returns `{ ok: true, data } | { ok: false, error, fieldErrors? }`; the component shows field errors inline and a toast for the outcome.
5. Actions call `revalidatePath` so the page reflects the saved state.

## Money, quantities and dates

- Money columns are `Decimal(14,2)` in Birr (ETB). All arithmetic runs on the server through `src/lib/money.ts` (`computeTotals`). Client-supplied totals are ignored.
- Quantities are `Decimal(12,2)`; display them with `formatQuantity` (whole numbers without decimals).
- Decimal objects never cross into client components; convert with `.toString()` or `toPlain()`.
- Date-only columns use `@db.Date` and are handled as UTC-midnight dates via `parseDateOnly`, `formatDate` and `toDateInputValue` in `src/lib/format.ts`.
- Currency formatting is `ETB 45,000.00`.

## Stock

- `StockLevel` is a per-item, per-location cache. `StockMovement` is the append-only ledger and the source of truth; every change to a level is written as a movement in the same transaction, with `balanceAfter` recorded.
- Movements are signed: positive into the location, negative out. A transfer is one `TRANSFER_OUT` and one `TRANSFER_IN` sharing a `transferRef`.
- A location with history is deactivated, never deleted.

## Item columns

- `ItemColumn` rows describe the item table. Built-in columns (`partNumber`, `partName`, `itemCode`, `quantity`, `purchasePrice`, `sellingPrice`, `image`) map to Item fields; the owner may relabel, reorder and hide them but not delete or retype them.
- Custom columns keep their values in `Item.attributes[key]`. The server validates attributes against the column definitions on every write.

## Status changes

Allowed transitions live in `src/domain/transitions.ts`. Actions call `assertTransition(MAP, from, to, label)` before saving.

## Document numbers and idempotency

- Numbers (SAL-2026-0001) come from `src/lib/numbering.ts`, which increments a `Counter` row atomically inside the same transaction as the insert.
- Create actions accept an optional `idempotencyKey` generated once per form mount; the action returns the existing record if the key was already used, so a double submit never creates duplicates.

## UI rules

- Use `PageHeader`, `EmptyState`, `StatusBadge` and `SimpleSelect` from `src/components/app`.
- Base UI triggers take `render={<Button />}` instead of `asChild`; a Button rendering a `<Link>` needs `nativeButton={false}`.
- Every list page has a `loading.tsx` skeleton; every form shows validation messages and a pending state; every mutation reports success or failure with a toast.
- Tables sit inside `overflow-x-auto`; layouts must work at 400px width.
- Palette: neutral slate surfaces with a blue highlight (`brand-*` and `brand-accent-*` tokens in `globals.css`) until the client supplies branding. Amharic and Tigrinya text must render everywhere; never restrict input to Latin characters.

## Checks

```
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run test:e2e    # Playwright (uses the installed Chrome; dev server must be running)
```
