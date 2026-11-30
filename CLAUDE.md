# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Plans (read first)

Multi-session work is tracked in `docs/plans/`.
- At session start, read `docs/plans/INDEX.md` and the `STATE.md` of any plan marked "in progress", then continue from its **Next action**.
- After every step: tick it in that plan's `PLAN.md`, update `STATE.md` (current step, last completed, next action, log row), and commit as `chore(plan-NNN): <step id> <summary>`.
- New plan: copy `docs/plans/_TEMPLATE/` to `docs/plans/NNN-name/` and add a row to `INDEX.md`.

## Repository Overview

outbound-ntec, built on the NTec (PoliJunior) monorepo template — a full-stack web framework using pnpm workspaces (pnpm 12, Node >= 24). It contains two packages:

- `web/` — Next.js 16 full-stack app (frontend + backend API)
- `bruno/` — Bruno API collection for documenting and testing endpoints

There is no mobile app. pnpm settings (allowBuilds, overrides) live in `pnpm-workspace.yaml`, not `package.json` or `.npmrc` — pnpm 12 ignores those.

## Common Commands

Run from `web/` (or from the root with `pnpm --filter web <script>`):

**Web:**
```bash
pnpm dev          # Next.js dev server (Turbopack)
pnpm build        # Production build
pnpm lint         # ESLint with auto-fix
pnpm lint:check   # ESLint check only
pnpm test         # Vitest integration tests (run once)
pnpm test:watch   # Vitest in watch mode
pnpm test:e2e     # Playwright e2e tests
pnpm coverage     # Vitest with coverage
```


**Root:**
```bash
pnpm install      # Install all workspace dependencies
```

## Environment Setup

**Web** — create `web/.env` from `web/.env.example`:
- `DATABASE_URL` — Supabase Postgres pooled URL (6543, `?pgbouncer=true`); `DIRECT_URL` — direct URL (5432) for migrations
- `BETTER_AUTH_SECRET` — generate with `openssl rand -base64 32`
- Google OAuth (the only login method): `GOOGLE_ID`, `GOOGLE_SECRET`, `ALLOWED_EMAIL_DOMAIN` (default `polijunior.com.br`)
- Email (optional): Resend API key
- AWS S3 credentials (optional)

`prisma generate` runs automatically on `postinstall` (works without env vars).

**Prisma 7:**
- The client is generated to `web/src/generated/prisma/`. Import `PrismaClient` from `@/generated/prisma/client` (only in `services/db`) and enums from `@/generated/prisma/enums`.
- At runtime the app connects through the `@prisma/adapter-pg` driver adapter with `DATABASE_URL` (Supabase pooled).
- The CLI (`migrate`, `db push`) reads `web/prisma.config.ts`, which uses `DIRECT_URL`, because migrations don't work through the pooler. `.env` is loaded there via `dotenv`; Prisma 7 does not load it by itself.
- `migrate dev`/`migrate deploy` don't run `generate`. Run `pnpm --filter web exec prisma generate` after schema changes.
- **New migration:** `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` → review → save as `prisma/migrations/<timestamp>_<name>/migration.sql` → `prisma migrate deploy`. Extra integrity (triggers, exclusions, partial unique indexes) lives in raw-SQL migrations; see `docs/data-model/integrity.sql`. Never let a diff drop those objects.
- **Seed:** `pnpm --filter web exec prisma db seed` (idempotent; NTec defaults in `web/prisma/seed/ntec.ts`).
- **Data model:** `docs/data-model/` (rules in `context.md`, spec in `README.md`, decisions, old→new mapping).


## Architecture

### Web: Route Groups and Code Organization

The Next.js `src/app/` is split into two route groups:

- `(backend)/` — API-only code. Contains:
  - `api/` — Route handlers (controllers)
  - `services/` — Business logic (never use Prisma in routes)
  - `schemas/` — Zod validation schemas
- `(frontend)/` — Page components, split by auth context:
  - `(auth)/` — Login/register pages
  - `(user-protected)/` — Authenticated user pages
  - `(landing-pages)/` — Public pages
  - `admin/` — Admin panel

Non-route source code lives in `src/`:
- `components/` — Shared reusable UI components
- `hooks/` — Shared React hooks
- `lib/` — Core utilities, email templates
- `utils/` — Utility functions (blockForbiddenRequests, toErrorMessage, etc.)
- `types/` — Shared TypeScript types
- `auth.ts` — Better Auth instance configuration

### Backend Patterns (Controller/Service/Schema)

Follow the MVC-like pattern for all new API routes:

1. **Route handler** (`api/{resource}/route.ts`) — HTTP layer only; no Prisma calls
2. **Service** (`services/{resource}/`) — Business logic with Prisma
3. **Schema** (`schemas/{resource}.schema.ts`) — Zod validation

Always use utility functions for common operations:
- `blockForbiddenRequests` — authorization guard
- `toErrorMessage` — error formatting
- `getUserFromRequest` — extract authenticated user
- `returnInvalidDataErrors(validationResult)` — Zod error response

Error responses must follow `{ error: { message: "..." } }`. Success responses return a plain object (no wrapping `message` field).

Resources must be plural (`/users`, `/materias`, `/lessons`).

### Authentication (Better Auth)

Authorization: roles are per cycle (`member` + `cycle_member`), exposed as `session.access`; guard routes with `blockForbiddenRequests(req, LEADERSHIP | CONFIGURATORS | PEOPLE_ADMINS)` from `@/lib/auth/access` (see `web/docs/BETTER-AUTH.md`). Better Auth manages most user operations automatically — use its built-in functions instead of custom implementations. Do **not** allow direct updates to user passwords or emails via generic update routes; use dedicated auth endpoints for those. Refer to `web/docs/BETTER-AUTH.md` for the custom routes added beyond the library defaults.

### Frontend Patterns

- Components must be < 200 lines; follow SOLID principles
- Reusable components → `src/components/`
- Page-specific components → `{domain}/_components/` (with `index.ts`)
- Page-specific utilities/actions → `{domain}/_utils/`, `{domain}/actions/`
- API call functions live in an `actions/` folder (use SWR for fetching, plain fetch for mutations)

Import order:
1. Hooks → helper functions → types
2. Icons/CSS → general components → domain-specific components

UI conventions:
- Icons: `lucide-react`
- Fonts: `next/font`
- Alerts: `toast.success` / `toast.error` (react-hot-toast)
- shadcn/ui for component primitives

### TypeScript Path Aliases

**Web:**
- `@/*` → `src/`
- `@/backend/*` → `src/app/(backend)/*`
- `@/frontend/*` → `src/app/(frontend)/*`

### Testing

Integration tests (Vitest) live in `web/tests/integration/`. All new API routes must have integration tests.

E2E tests (Playwright) live in `web/tests/e2e/`.

## Key Docs

- `web/docs/API.md` — REST API specs and patterns
- `web/docs/BETTER-AUTH.md` — Auth library usage and constraints
- `web/docs/FRONTEND.md` — Frontend component and import patterns
- `bruno/` — API request collections for manual testing
