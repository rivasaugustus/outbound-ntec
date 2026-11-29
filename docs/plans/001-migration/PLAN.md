# Plan 001: Clean up and update outbound-ntec, then port the old repo

## Context
`outbound-ntec/` is a fresh copy of the NTec monorepo template (one "Initial commit"; `dev` == `main`): Next.js 16 web, Expo 55 mobile, Bruno, Prisma 6 on MongoDB, Better Auth. It becomes the new home (with a new frontend) for the old "Cadência Outbound" app. Decisions:
- **No mobile app**: remove `mobile/` and everything tied to it.
- **Database is Supabase Postgres**, not MongoDB. Keep Prisma and Better Auth.
- **Update deps to latest, in phases**, checkpoint after each. Hold back anything blocked and record why in STATE.md.
- **Old repo:** https://github.com/chgarcia0907-tech/siteProspec-o (see Decisions below).

Work on `chore/migration-001` (off `dev`). Never commit to `main`. One commit per step: `chore(plan-001): P1.3 ...`.

## Checkpoint rule
After every phase (and every step in Phase 5):
`pnpm install` → `pnpm --filter web lint:check` → `pnpm --filter web exec tsc --noEmit` → `pnpm --filter web test` → `pnpm --filter web build` → `pnpm --filter web test:e2e` (phase ends only).
On failure: fix or revert the step, and write the outcome in STATE.md before moving on.

## Step 0: Tracker
- [x] **S0.1** Create `docs/plans/` (INDEX, _TEMPLATE, 001-migration), "Plans" section in `CLAUDE.md`, vault pointer `03 Projetos/outbound-ntec.md`.

## Phase 0: Toolchain baseline
- [x] **P0.1** `corepack enable`; pin `"packageManager": "pnpm@12.23.0"`. Done: no corepack on Node 26, user installed pnpm 12; pnpm 12 reads settings only from `pnpm-workspace.yaml` (`allowBuilds`).
- [x] **P0.2** Add `engines.node: ">=24"` (local Node is 26; CI uses EOL Node 20).
- [x] **P0.3** Run checkpoint on the untouched template (lint, tsc, build). Record baseline in STATE.md.

## Phase 1: Remove mobile, clean repo
- [x] **P1.1** Delete `mobile/`; remove it from `pnpm-workspace.yaml`.
- [x] **P1.2** Delete `.github/workflows/eas.yml` and `mobile-release.yml`. Align `ci-web.yml` to pinned pnpm + Node 24.
- [x] **P1.3** Remove mobile branches from `.husky/pre-commit` and `.husky/pre-push`.
- [x] **P1.4** `web/src/auth.ts`: drop `expo()` plugin, `@better-auth/expo` import + dep, `deployteste://` trustedOrigins.
- [x] **P1.5** `.claude/`: delete `skills/new-screen`; remove mobile scope from `setup` and `check` skills.
- [x] **P1.6** Remove mobile from `CLAUDE.md` and `README.md`; rename root package `noctiluz-monorepo` → `outbound-ntec`.
- [x] **P1.7** Remove root `pnpm.overrides` (react, react-dom, @types/react, existed only for Expo sync).
- [x] **P1.8** Removed `.npmrc` in P0 (pnpm 12 ignored it; isolated layout works).
- [x] **P1.9** Demo code removed (user asked for recommendation → remove): `teste`, `materias` (+ bruno), `Embarcar`, `CarouselExample`, `carousel.tsx`, PostHog rewrites, AWS/PostHog env. `aprender` → `inicio` (hunter home placeholder).

## Phase 2: Dead dependencies (grep both quote styles first)
- [x] **P2.1** `@auth/prisma-adapter` (README forbids it).
- [x] **P2.2** `ts-node` (likely unused).
- [x] **P2.3** `bcryptjs` removed with `services/auth/password.ts` (`comparePassword` was never called; Better Auth hashes itself). `@react-email/render` kept (peer of resend).
- [x] **P2.4** `embla-carousel-react`, `vaul`: only if the demo code goes in P1.9.

## Decisions (2026-11-29)
- **DB:** new Supabase project. Rebuild the old schema there, `prisma db pull` to get the Prisma schema, keep triggers/SQL functions as raw SQL migrations. One-time data copy from the old project at cutover; old app stays live until then.
- **Auth:** Better Auth with **Google only, restricted to @polijunior.com.br**. Better Auth user ids = uuid, so old `auth.users` ids are kept at cutover (users matched by email) and every `user_id` FK still works.
- **Multi-tenant = each member forks the repo.** No `tenant_id`. Keep team-specific things (Pipedrive ids, admin emails, goals, branding/theme) in config/env/DB, never hardcoded, and document how to fork.
- **Data model: full redesign** before creating the Supabase project (see Phase D; findings in old-repo-analysis.md). Cheapest moment since the frontend is rewritten anyway.
- **Frontend:** whole new UI. Port business logic (`src/lib/*.ts` + tests), data model and server functions; not the old components.

**Order:** 3A → D → 4 → 5 → 3B → 6. (3A and D done.)

## Phase 3A: Postgres + auth on the template models (no DB needed)
- [x] **P3A.1** `schema.prisma`: provider `postgresql`, `directUrl = env("DIRECT_URL")`, drop `@map("_id")`; regenerate Better Auth models (`npx @better-auth/cli generate`).
- [x] **P3A.2** `auth.ts`: adapter provider `postgresql`; `advanced.database.generateId: "uuid"`; Google provider on; reject non-@polijunior.com.br emails (`databaseHooks.user.create.before`); turn off email+password signup.
- [x] **P3A.3** Login/cadastro pages → Google button only; drop password routes (`/api/password/*`, `users/[id]/password`) and Resend reset email if unused.
- [x] **P3A.4** `.env.example`: `DATABASE_URL` (Supabase pooled 6543 `?pgbouncer=true`), `DIRECT_URL` (5432), `GOOGLE_ID/SECRET`, `ALLOWED_EMAIL_DOMAIN=polijunior.com.br`.
- [x] **P3A.5** `idSchema` uuid check stays valid with uuid ids; update tests/mocks.

## Phase D: Data-model design (no DB; deliverables in `docs/data-model/`)
- [x] **D0** **Context gate.** Done 2026-11-29: `docs/data-model/context.md` closed (rules B1–B27, dashboard questions, non-blocking items P1–P4). Before any data engineering, the user explains the platform and how the team works (hunters, CNs, cadence, ATs, competitions, Pipedrive usage, what other teams will change in forks). Record it in `docs/data-model/context.md`, then start D1.

Output: `README.md` (Mermaid ERD + per-table specs), `mapping.md` (old→new per column, ETL rules), `decisions.md` (ADRs), draft `web/prisma/schema.prisma` + generated SQL.
- [x] **D1** Identity + config: Better Auth `user` (uuid) + one `member` table (replaces profiles/user_roles/time_comercial: role enum hunter|cn|admin, pipedrive_user_id, login, apelidos, message_name, gender, active). User FKs `Restrict`, deactivate instead of delete. `org_config` single row (timezone, Pipedrive pipeline/stage map/field keys/label, AT types). Admins from env `ADMIN_EMAILS`.
- [x] **D2** Lookups instead of CHECKs/hardcoding: personas (match rules as data), portes, sectors (2 levels), holidays, message_templates, sector_templates. Per-fork seeds in `web/prisma/seed/` (NTec default).
- [x] **D3** Core: `contacts` slimmed (company_id + company_name_raw, persona_id, status enum, member_id, period_id); `cadence_steps(step, channel, offset_business_days, active)`; `contact_touches(contact_id, step, channel, sent_at, template_id, unique(contact_id, step))`; `contact_stage_events(contact_id, stage, occurred_on, registered_at, source)`; `contact_responses`; `contact_followups`.
- [x] **D4** ATs: `ats` single source; `at_eventos` append-only; summary computed in TS service in the same transaction (port `resumoAt`); no copied contact fields.
- [x] **D5** Competition/dashboard: periods (absorb competition_settings), groups, subgroups, period_members, period_snapshots, goals, safras (`UNIQUE(inicio)`), alocacoes, ciclo_metas, ab_*. `ranking` as SQL query using `org_config.timezone` + `respondeu_em` (fixes UTC bug).
- [x] **D6** Pipedrive mirror: pd_cards, pd_card_etapas, pd_tasks (bigint PD ids), `hunter_login` → member FK; webhook log 90-day purge.
- [x] **D7** DB keeps PK/FK/UNIQUE/CHECK/enums + non-declarative integrity triggers (sector/subsector, ≤2 hunters per alocação) in a raw migration; logic → TS; `@updatedAt`. Drop templates, sync_log, sync_settings, admin_attempts, competition_settings.
- [x] **D8** timestamptz for events, `date` for business days via org timezone; indexes per planned queries.
- [x] **D9** `prisma validate` + `prisma migrate diff --from-empty --to-schema-datamodel`; `mapping.md` covers every old table/column (mapped | dropped | derived).
- [x] **D10** Review gate (closed 2026-11-29: hackathon and cycle never overlap; retomada restart = round 2 on the same approach): user approves `docs/data-model/README.md` (+ decisions.md, mapping.md). Draft is in `docs/data-model/schema.draft.prisma` (validated) + `integrity.sql`.

## Phase 3B: Create Supabase project + apply schema (needs user)
- [x] **P3B.1** User: create Supabase project, fill `web/.env` (`DATABASE_URL` pooled 6543, `DIRECT_URL` 5432), Google OAuth client.
- [x] **P3B.2** (schema + 3 migrations + NTec seed applied 2026-11-29) Replace `web/prisma/schema.prisma` with the approved draft (rewritten for Prisma 7 if Phase 5 is done). `prisma migrate dev --name init` + `integrity.sql` as a raw migration + NTec seed.
- [x] **P3B.2a** (done: `lib/auth/access.ts` groups + `hasAnyRole`, `services/auth/access.ts` getAccess/linkOrCreateMember, session.access, guards/proxy/routes; fixed 2 template bugs: GET /api/users/[id] was public, getUserFromRequest always 500) **Authorization moves to `member` + `cycle_member`** (the build breaks until this is done: `User.role` and the old `Role` enum disappear). Rewrite `getUserRole`/`customSession` (roles in the active cycle + `isAdmin`), `blockForbiddenRequests`, `proxy.ts`, `AllowedRoutes` and the route role lists. Add the hook `databaseHooks.user.create.after`: link `member.userId` by e-mail, or create a `member` without roles; `ADMIN_EMAILS` → `isAdmin`.
- [ ] **P3B.3** CI test DB + secrets.
- [ ] **P3B.4** Vercel deploy: branch pushed to GitHub; Prisma pool tuned for serverless (`DATABASE_POOL_MAX`, default 1 on Vercel). User: import repo (Root Directory `web`, Node 24, `ENABLE_EXPERIMENTAL_COREPACK=1`), set env vars (DATABASE_URL, BETTER_AUTH_SECRET new, BETTER_AUTH_URL prod domain, GOOGLE_*, ALLOWED_EMAIL_DOMAIN, ADMIN_EMAILS), add prod redirect URI in Google. Separate Supabase project for local dev before the real data ETL.

## Phase 4: Minor/patch within current majors
- [x] **P4.1** `pnpm up -r` + exact pins bumped within major (next/eslint-config-next 16.4.6, react 19.3.1, resend 6.41.0, vitest+coverage 4.1.12, better-auth 1.7.29, zod 4.6.7, tailwind 4.3.5, prisma 6.19.3). New react-hooks lint rules fixed; dead input components removed. Note: pnpm 12 keeps the installed version for `pkg@major`; pass exact versions.

## Phase 5: Majors, one family per step (check neighbours' peerDependencies first)
- [x] **P5.1** Next + React + eslint-config-next: no major available (latest are 16.x / 19.x, done in P4).
- [x] **P5.2** (after P3A) Prisma 6 → 7.10.1. Done: `prisma-client` generator, `web/prisma.config.ts` (CLI → DIRECT_URL, dotenv), `@prisma/adapter-pg` at runtime (DATABASE_URL), enums from `@/generated/prisma/enums`. Smoke-tested db push + client read/write on PGlite. Draft schema ported (identical SQL). (stable `prev` tag; npm `latest` is 8.0.0-rc, skip). Pin CLI = client. Follow 7.x upgrade guide (generator, `prisma.config.ts`), update `onlyBuiltDependencies`.
- [x] **P5.3** better-auth → 1.7: already reached in P4 (minor inside ^1.5.5).
- [x] **P5.4** ESLint 9 → 10: **held** (eslint-config-next 16.4.6 pulls eslint-plugin-react ≤9.7, jsx-a11y ≤9, import ≤9 peers). Removed unused `@eslint/eslintrc`.
- [x] **P5.5** Vitest 5.1.2 + coverage-v8 5.1.2, Vite 8.4 (explicit), plugin-react 6.3, jsdom 31, jest-dom 8. `vite-tsconfig-paths` removed (Vite 8 native; aliases explicit), config renamed `vitest.config.mts`, coverage limited to `src/**/*.{ts,tsx}`.
- [x] **P5.9** `@react-email/render` 1 → 2.3.1 (resend peer is `*`). Note: `lib/email` is fully commented out, so resend + react-email are currently unused (email is optional; decide in Phase 6).
- [x] **P5.6** lucide-react 0.548 → 1.84.0; the 6 icons in use all still exist.
- [ ] **P5.7** `@types/node` → Node 24 major.
- [ ] **P5.8** TypeScript 7: **held** (typescript-eslint peer `>=4.8.4 <6.1.0`). Latest 5.x; recheck later.

## Phase 6: Port the old repo — **MOVED to [plan 002](../002-novo-app/PLAN.md)** (frontend redone from a Claude prototype). Items below are kept for history.
- [x] **P6.0** Clone + analyse → [old-repo-analysis.md](old-repo-analysis.md).
- [ ] **P6.1** Port pure business logic `src/lib/*.ts` + Vitest tests (cadencia, fila, enriquecimento, persona, resumoAt…) into `web/src/lib/outbound/`, adapted to touches/stage-events; no SQL twins.
- [ ] **P6.2** Services + schemas + routes per feature (contacts, companies, templates, settings, sectors, holidays, ats/at_eventos), replacing RLS with session + `user_id` checks; admin checks for service-role-only tables.
- [ ] **P6.3** Admin: periods/groups/goals/ranking, dashboard queries (port the 59 server functions).
- [ ] **P6.4** Public contracts at the same paths: `/api/public/ats`, `/api/public/pipedrive/webhook`, `/api/public/pipedrive/sincronizar` (+ `vercel.json` cron), `/api/public/planilha/*.csv`, export-sheet. Pipedrive ids → config.
- [ ] **P6.5** New frontend (separate plan 002 once the backend is in).
- [ ] **P6.6** ETL `scripts/etl-from-old/` implementing `mapping.md`; dry-run on a copy, compare counts + per-hunter ranking (list UTC-bug diffs); cut over, switch webhook/skill URLs.
- [ ] **P6.7** Fork guide: `docs/FORKING.md` (what to change: env, Pipedrive config, branding, admin emails).

## Verification
- Full checkpoint green at each phase end, incl. e2e login/register against Supabase.
- `pnpm why react` shows one version; `pnpm ls -r --depth 0` matches targets in STATE.md.
- `grep -ri "expo\|mobile\|mongodb" --exclude-dir=node_modules` returns nothing unintended.
- Resume test: new `claude` session in `outbound-ntec/`, ask "where are we?" → names the right next step.

## Notes
- Repo is inside the Obsidian vault: exclude `node_modules/` and `.next/` in Obsidian (Settings → Files & Links → Excluded files).
