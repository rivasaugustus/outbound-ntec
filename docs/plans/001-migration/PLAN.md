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
- **Frontend:** whole new UI. Port business logic (`src/lib/*.ts` + tests), data model and server functions; not the old components.

## Phase 3A: Postgres + auth on the template models (no DB needed)
- [ ] **P3A.1** `schema.prisma`: provider `postgresql`, `directUrl = env("DIRECT_URL")`, drop `@map("_id")`; regenerate Better Auth models (`npx @better-auth/cli generate`).
- [ ] **P3A.2** `auth.ts`: adapter provider `postgresql`; `advanced.database.generateId: "uuid"`; Google provider on; reject non-@polijunior.com.br emails (`databaseHooks.user.create.before`); turn off email+password signup.
- [ ] **P3A.3** Login/cadastro pages → Google button only; drop password routes (`/api/password/*`, `users/[id]/password`) and Resend reset email if unused.
- [ ] **P3A.4** `.env.example`: `DATABASE_URL` (Supabase pooled 6543 `?pgbouncer=true`), `DIRECT_URL` (5432), `GOOGLE_ID/SECRET`, `ALLOWED_EMAIL_DOMAIN=polijunior.com.br`.
- [ ] **P3A.5** `idSchema` uuid check stays valid with uuid ids; update tests/mocks.

## Phase 3B: Old schema into the new Supabase project (BLOCKED: user creates project + fills web/.env)
- [ ] **P3B.1** User: create Supabase project, put `DATABASE_URL`/`DIRECT_URL` in `web/.env`, set up Google OAuth client.
- [ ] **P3B.2** Build a baseline SQL from the 39 old migrations, adapted: FKs `auth.users` → `public."user"`; drop RLS policies and `auth.uid()`; drop `handle_new_user`/`grant_admin_on_confirm` (moved to Better Auth hooks + config); keep business triggers.
- [ ] **P3B.3** Apply it, `prisma db pull`, merge with Better Auth models, create baseline migration `0_init` (`prisma migrate diff` + `migrate resolve --applied`).
- [ ] **P3B.4** CI test DB decision (integration tests mock `@/auth`; services may need a real DB) + secrets.

## Phase 4: Minor/patch within current majors
- [ ] **P4.1** `pnpm up -r` (no `--latest`), checkpoint.

## Phase 5: Majors, one family per step (check neighbours' peerDependencies first)
- [ ] **P5.1** Next + React + eslint-config-next.
- [ ] **P5.2** (after P3A) Prisma 6 → 7.10.1 (stable `prev` tag; npm `latest` is 8.0.0-rc, skip). Pin CLI = client. Follow 7.x upgrade guide (generator, `prisma.config.ts`), update `onlyBuiltDependencies`.
- [ ] **P5.3** better-auth → 1.7; regenerate schema + migrate.
- [ ] **P5.4** ESLint 9 → 10 if eslint-config-next and typescript-eslint support it.
- [ ] **P5.5** Vitest 4 → 5 (+ `@vitest/coverage-v8` exact match), `@vitejs/plugin-react` 6, `vite-tsconfig-paths` 6, jsdom.
- [ ] **P5.6** lucide-react 0.x → 1.x; fix renamed icons.
- [ ] **P5.7** `@types/node` → Node 24 major.
- [ ] **P5.8** TypeScript 7: **held** (typescript-eslint peer `>=4.8.4 <6.1.0`). Latest 5.x; recheck later.

## Phase 6: Port the old repo (siteProspec-o) — after 3B
- [x] **P6.0** Clone + analyse → [old-repo-analysis.md](old-repo-analysis.md).
- [ ] **P6.1** Port pure business logic `src/lib/*.ts` + Vitest tests (cadencia, fila, enriquecimento, persona, resumoAt…) into `web/src/lib/outbound/`.
- [ ] **P6.2** Services + schemas + routes per feature (contacts, companies, templates, settings, sectors, holidays, ats/at_eventos), replacing RLS with session + `user_id` checks; admin checks for service-role-only tables.
- [ ] **P6.3** Admin: periods/groups/goals/ranking, dashboard queries (port the 59 server functions).
- [ ] **P6.4** Public contracts at the same paths: `/api/public/ats`, `/api/public/pipedrive/webhook`, `/api/public/pipedrive/sincronizar` (+ `vercel.json` cron), `/api/public/planilha/*.csv`, export-sheet. Pipedrive ids → config.
- [ ] **P6.5** New frontend (separate plan 002 once the backend is in).
- [ ] **P6.6** Cutover: ETL old project → new (users by email with same uuid, all tables), smoke test, switch webhook/skill URLs.
- [ ] **P6.7** Fork guide: `docs/FORKING.md` (what to change: env, Pipedrive config, branding, admin emails).

## Verification
- Full checkpoint green at each phase end, incl. e2e login/register against Supabase.
- `pnpm why react` shows one version; `pnpm ls -r --depth 0` matches targets in STATE.md.
- `grep -ri "expo\|mobile\|mongodb" --exclude-dir=node_modules` returns nothing unintended.
- Resume test: new `claude` session in `outbound-ntec/`, ask "where are we?" → names the right next step.

## Notes
- Repo is inside the Obsidian vault: exclude `node_modules/` and `.next/` in Obsidian (Settings → Files & Links → Excluded files).
