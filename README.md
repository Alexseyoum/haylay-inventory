# Haylay Inventory & Sales

Inventory and sales system for Haylay: items with owner-defined columns, stock across warehouses and shops, sales with cash or payment-plan customers, and reports. Built on an internal Next.js business-application platform (authentication, roles and permissions, server actions with validation, exact money handling, document numbering, activity log, UI kit, PostgreSQL via Prisma, Docker Compose, Playwright tests).

This is a demo in progress. What exists, what was decided and what is next is tracked in [docs/PROGRESS.md](docs/PROGRESS.md) and [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

## Stack

Next.js 16 (App Router, TypeScript), Tailwind CSS 4 with shadcn/ui, PostgreSQL 16 via Docker, Prisma 7, better-auth (email and password), CASL (permissions), Zod (validation). See [docs/CONVENTIONS.md](docs/CONVENTIONS.md) for how the code is organised.

## Requirements

- Node.js 22 and npm
- Docker Desktop (for PostgreSQL only)

## Local setup

```bash
# 1. Environment
cp .env.example .env
#    then edit .env: set POSTGRES_PASSWORD, DATABASE_URL (same password),
#    BETTER_AUTH_SECRET (openssl rand -base64 32) and DEMO_SEED_PASSWORD

# 2. Database (isolated PostgreSQL on host port 5434)
npm install
npm run db:up
npm run db:migrate

# 3. Demo data
npm run db:seed          # refuses to run twice; `npm run db:seed -- --force` wipes and reloads

# 4. Run
npm run dev              # http://localhost:3000
```

Stop the database with `npm run db:down` (data is kept in the Docker volume). Delete the volume with `docker compose down -v` to start over.

## Demo accounts

The seed creates these accounts; all use the `DEMO_SEED_PASSWORD` value from `.env` (never committed).

| Email | Role | Sees |
| --- | --- | --- |
| owner@haylay.demo | Owner | everything, all locations, settings and users |
| sales.addis@haylay.demo | Sales | Addis Ababa Shop only |
| sales.mekele@haylay.demo | Sales | Mekele Shop only |

Public sign-up is disabled; the owner creates users under Settings.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run db:up` / `db:down` | start / stop PostgreSQL |
| `npm run db:migrate` | apply migrations (`db:migrate:dev` creates new ones) |
| `npm run db:seed` | load demo data (`-- --force` wipes first) |
| `npm run db:studio` | Prisma Studio |
| `npm run test:e2e` | Playwright tests against a running dev server, using the installed Chrome |

## Where things are

- `prisma/schema.prisma` – data model
- `src/lib/abilities.ts` – role permissions (CASL); `src/lib/session.ts` – session and page guards
- `src/domain/` – validation schemas, status transitions
- `src/server/<module>/` – queries and server actions per module
- `src/app/(app)/` – authenticated screens; `src/app/(auth)/login` – login
- `docs/` – conventions, requirements and decisions (`REQUIREMENTS.md`), checkpoint log (`PROGRESS.md`)

The state of the codebase before the inventory reshape (with the inherited agency modules) is tagged `platform-bootstrap`.
