# State: Plan 002 (new app)

- **Branch:** one `feat/<slice>` per slice off `dev`, PR into `dev`. (`dev` fast-forwarded to `main` on 2026-11-30 after PR #1 was merged.)
- **Updated:** 2026-11-30 (PR #2, #4, #5, #6 merged)
- **Current step:** B1 done (B1b PR `feat/b1b-components` → `dev`); A1c next, then B2.
- **Last completed:** B1b: base components (buttons, badges, cadence track, meters/signal, stats/KPIs, tabs, dialog/confirm, drawer, empty/error/loading, timeline, form fields, undo toast, panel/card) + gallery at `/componentes` (not in production).
- **Next action (resume checklist):**
  1. User: review/merge the B1b PR; open `/componentes` on its Vercel preview (no login needed outside production).
  2. Agent: A1c (sectors/sizes, personas read + test matcher), A1d (cadence steps, versioned templates), A1e (company blocks), one PR each off `dev`.
  3. Agent: B2 config screens (Ciclos e semanas, Alocações, Pessoas e papéis first: their APIs exist) once A1c–A1e land, plus the DataTable component.
  4. (Optional, before real E2E flows) User: GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` of a TEST database.

## Blockers
- None.

## Notes
- Base components: `web/src/components/app/ui` (import from `@/components/app/ui`); gallery `/componentes` is open without login only when `VERCEL_ENV !== "production"`.
- Access between cycles (user decision 2026-11-30): with no ACTIVE cycle, roles come from the most recent cycle the person has a role in (`services/auth/access.ts`). With an active cycle, only its roles count.
- Sidebar = `src/lib/nav.ts` (`navFor`), page access = `src/lib/route-guard.ts`; screens not built yet render `[...slug]` "em construção"; each slice adds a real route folder.
- No stacked PRs: each slice branches off `dev` (PR #3 got merged into its stacked base and had to be redone as #4).
- A1a/A1b not yet exercised against a real DB (no dev Supabase until C1): the 409 mapping for exclusion/check violations (P2039 + SQLSTATE 23P01/23514) is unit-tested on the error shape read from the Prisma 7 runtime. Closing a cycle does not yet write `cycle_snapshot` (A5).
- Prototype source: Claude artifact "Outbound NTec" (https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ, version 1796044127-1dba).
- Old app screenshots: `docs/frontend/old-app-screenshots/` (local only, gitignored).

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | e8c38f9 |
| 2026-11-29 | — | Paused by the user; resume checklist written | faccd8a |
| 2026-11-29 | A0 | CI green on PR #1 (merged) | 252f370 |
| 2026-11-30 | B0 | Prototype captured, tokens, component list | 2be2b61 |
| 2026-11-30 | A1a | Cycles, weeks + targets, holidays API (+49 tests) | 9f0355d |
| 2026-11-30 | — | PR #2, #4 merged into `dev` | — |
| 2026-11-30 | B0 | Prototype approved (Evolução kept, Retomadas own page, dark only, Modelos visible to all); stray `[]()` removed from the brief | (this commit) |
| 2026-11-30 | A1b | People, roles, allocations API (+28 tests) | PR #5 |
| 2026-11-30 | B1a | Route guard, login, Aguardando, shell, template removed, between-cycles access | PR #6 |
| 2026-11-30 | B1b | Base components + gallery | (this commit) |
