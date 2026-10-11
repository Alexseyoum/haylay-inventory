# Engineering conventions

This document describes how the Haylay Inventory codebase is organised and the rules every module follows. Read it before adding a feature.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 App Router (`src/app`), TypeScript, React 19 |
| Styling | Tailwind CSS 4 with shadcn/ui ("base-nova" style on Base UI primitives) |
| Data | PostgreSQL 16 (Docker, port 5433), Prisma 7 with `@prisma/adapter-pg`, generated client in `src/generated/prisma` (git-ignored, rebuilt by `prisma generate`) |
| Auth | better-auth (email + password, server-side sessions, httpOnly cookie prefixed `Haylay.`), public sign-up disabled |
| Authorization | CASL abilities derived from the user's role (`src/lib/abilities.ts`) |
| Validation | Zod 4 schemas at every input boundary (`src/domain/schemas.ts`) |
| Forms | React Hook Form where line-item editors need it, otherwise `useActionState` |

## Layout

```
src/app/(auth)/login          public login page + server actions (sign in / sign out)
src/app/(app)/<route>         authenticated pages; the group layout verifies the session
src/app/api/auth/[...all]     better-auth handler
src/server/<module>/queries.ts   read functions (scoped by the current user)
src/server/<module>/actions.ts   "use server" mutations returning ActionResult
src/components/app            shared chrome: sidebar, page header, badges, empty state
src/components/<module>       module-specific client components
src/components/ui             shadcn/ui primitives
src/domain                    schemas, status transitions, leave policy (pure, framework-free)
src/lib                       db, auth, session (DAL), abilities, money, format, numbering, activity
prisma                        schema, migrations, seed
tests/e2e                     Playwright tests (authorization and core workflow)
```

## Roles

| Role | Access |
| --- | --- |
| OWNER | everything, including user and role administration |
| MANAGER | all operational modules and money; no user or role administration |
| HR | employees, departments, job titles, attendance, leave, leave policy |
| CREATIVE | deliverables assigned to them (status moves only), own profile, own attendance and leave |

Abilities are defined once in `src/lib/abilities.ts`. Pages use `requirePageAbility(action, subject)` (redirects), server actions use `requireAbility(action, subject, record?)` (throws), and UI uses `canDo(...)` only to hide controls. Record-level scoping for creatives is applied in Prisma `where` clauses, never only in the UI.

## Request lifecycle

1. `src/proxy.ts` performs an optimistic redirect based on the presence of the session cookie.
2. The `(app)` layout calls `requireUser()` from `src/lib/session.ts`, which validates the session against the database and loads the trusted role.
3. Pages read data through `src/server/<module>/queries.ts`, passing the current user.
4. Client components call server actions with plain objects. Every action is wrapped in `runAction(...)` and returns `{ ok: true, data } | { ok: false, error, fieldErrors? }`; the component shows field errors inline and a toast for the outcome.
5. Actions call `revalidatePath` so the page reflects the saved state.

## Money and dates

- Money columns are `Decimal(14,2)`. All arithmetic runs on the server through `src/lib/money.ts` (`computeTotals`). Client-supplied totals are ignored.
- Decimal objects never cross into client components; convert with `.toString()` or `toPlain()`.
- Date-only columns use `@db.Date` and are handled as UTC-midnight dates via `parseDateOnly`, `formatDate` and `toDateInputValue` in `src/lib/format.ts`.
- Currency is ETB; formatting is `ETB 45,000.00`.

## Status changes

Allowed transitions live in `src/domain/transitions.ts`. Actions call `assertTransition(MAP, from, to, label)` before saving. Creatives use the narrower `CREATIVE_DELIVERABLE_MOVES` map.

## Document numbers and idempotency

- Numbers (QTN-2026-0001, INV-2026-0001, PRJ-0001, EMP-001) come from `src/lib/numbering.ts`, which increments a `Counter` row atomically inside the same transaction as the insert.
- Create actions accept an optional `idempotencyKey` generated once per form mount; the action returns the existing record if the key was already used, so a double submit never creates duplicates.

## UI rules

- Use `PageHeader`, `EmptyState` and `StatusBadge` from `src/components/app`.
- Base UI triggers take `render={<Button />}` instead of `asChild`.
- Every list page has a `loading.tsx` skeleton; every form shows validation messages and a pending state; every mutation reports success or failure with a toast.
- Tables sit inside `overflow-x-auto`; layouts must work at 400px width.
- Keep the palette restrained: teal for primary surfaces and actions, gold for highlights only.

## Checks

```
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run test:e2e    # Playwright (uses the installed Chrome; dev server must be running)
```
