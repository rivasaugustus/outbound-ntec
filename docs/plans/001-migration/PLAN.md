# Plan 001: Clean up and update outbound-ntec, then port the old repo

## Context
`outbound-ntec/` is a fresh copy of the NTec monorepo template (one "Initial commit"; `dev` == `main`): Next.js 16 web, Expo 55 mobile, Bruno, Prisma 6 on MongoDB, Better Auth. It becomes the new home for an old project. Decisions:
- **No mobile app**: remove `mobile/` and everything tied to it.
- **Database is Supabase Postgres**, not MongoDB. Keep Prisma and Better Auth.
- **Update deps to latest, in phases**, checkpoint after each. Hold back anything blocked and record why in STATE.md.
- **Old repo GitHub URL not provided yet**: Phase 6 is blocked until it is.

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
- [ ] **P1.9** List demo code for the user to confirm (not auto-delete): `materias`, `aprender`, `teste`, `Embarcar`, `CarouselExample`, PostHog rewrites in `next.config.ts`, AWS/PostHog in `.env.example`.

## Phase 2: Dead dependencies (grep both quote styles first)
- [ ] **P2.1** `@auth/prisma-adapter` (README forbids it).
- [ ] **P2.2** `ts-node` (likely unused).
- [ ] **P2.3** `bcryptjs` (used in `services/auth/password.ts`; keep unless Better Auth hashing replaces it).
- [ ] **P2.4** `embla-carousel-react`, `vaul`: only if the demo code goes in P1.9.

## Phase 3: MongoDB → Supabase Postgres (Prisma 6, no version changes)
- [ ] **P3.1** `schema.prisma`: provider `postgresql`, `directUrl = env("DIRECT_URL")`, drop `@map("_id")`; regenerate Better Auth models with `npx @better-auth/cli generate`.
- [ ] **P3.2** `auth.ts`: `prismaAdapter(..., { provider: "postgresql" })`.
- [ ] **P3.3** `.env.example`: `DATABASE_URL` = Supabase pooled (6543, `?pgbouncer=true`), `DIRECT_URL` = direct (5432).
- [ ] **P3.4** `prisma migrate dev --name init`; commit `prisma/migrations/`.
- [ ] **P3.5** Check `idSchema` (`z.string().uuid()`) vs Better Auth ID format.
- [ ] **P3.6** CI: decide test DB (integration tests mock `@/auth`; check if services need real DB); add `DIRECT_URL` secret.

## Phase 4: Minor/patch within current majors
- [ ] **P4.1** `pnpm up -r` (no `--latest`), checkpoint.

## Phase 5: Majors, one family per step (check neighbours' peerDependencies first)
- [ ] **P5.1** Next + React + eslint-config-next.
- [ ] **P5.2** Prisma 6 → 7.10.1 (stable `prev` tag; npm `latest` is 8.0.0-rc, skip). Pin CLI = client. Follow 7.x upgrade guide (generator, `prisma.config.ts`), update `onlyBuiltDependencies`.
- [ ] **P5.3** better-auth → 1.7; regenerate schema + migrate.
- [ ] **P5.4** ESLint 9 → 10 if eslint-config-next and typescript-eslint support it.
- [ ] **P5.5** Vitest 4 → 5 (+ `@vitest/coverage-v8` exact match), `@vitejs/plugin-react` 6, `vite-tsconfig-paths` 6, jsdom.
- [ ] **P5.6** lucide-react 0.x → 1.x; fix renamed icons.
- [ ] **P5.7** `@types/node` → Node 24 major.
- [ ] **P5.8** TypeScript 7: **held** (typescript-eslint peer `>=4.8.4 <6.1.0`). Latest 5.x; recheck later.

## Phase 6: Port the old repo (siteProspec-o)
- [x] **P6.0** Clone + analyse → [old-repo-analysis.md](old-repo-analysis.md).
- [ ] **P6.1** Decisions pending (DB strategy, auth migration, tenancy model) → then split into steps here.

## Design constraint: multi-tenant later
Only the owner's usage is built now, but avoid choices that block tenants later: no hardcoded team/Pipedrive config in code (put it in DB/config), tenant-scoped settings and theming, authz in services not in the DB.

## Verification
- Full checkpoint green at each phase end, incl. e2e login/register against Supabase.
- `pnpm why react` shows one version; `pnpm ls -r --depth 0` matches targets in STATE.md.
- `grep -ri "expo\|mobile\|mongodb" --exclude-dir=node_modules` returns nothing unintended.
- Resume test: new `claude` session in `outbound-ntec/`, ask "where are we?" → names the right next step.

## Notes
- Repo is inside the Obsidian vault: exclude `node_modules/` and `.next/` in Obsidian (Settings → Files & Links → Excluded files).
