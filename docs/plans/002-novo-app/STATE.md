# State: Plan 002 (new app)

- **Branch:** one `feat/<slice>` per slice off `dev`, PR into `dev`. (`dev` fast-forwarded to `main` on 2026-11-30 after PR #1 was merged.)
- **Updated:** 2026-11-30 (PR #2 merged)
- **Current step:** A1a done (PR `feat/a1a-cycles-weeks`, stacked on B0); A1b next.
- **Last completed:** A1a: cycles (create/edit/activate/close), weeks + targets, holidays; `handleRoute`/`ApiError`/DB-error→409 mapping (web/docs/API.md).
- **Next action (resume checklist):**
  1. User: review/merge PR #4 (A1a into `dev`; #3 was merged into the stacked base after #2, so it never reached `dev`). Avoid stacked PRs from now on: branch each slice off `dev`.
  2. Agent: A1b (people + roles, allocations) on `feat/a1b-people-allocations` off `dev` (after #3 merges, or stacked), then A1c…A1e, one PR each.
  3. Agent: B1 (shell, login, Aguardando acesso, base components) can start: prototype approved 2026-11-30 (decisions in `docs/frontend/prototype/README.md`).
  4. (Optional, before real E2E flows) User: GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` of a TEST database.

## Blockers
- None.

## Notes
- A1a not yet exercised against a real DB (no dev Supabase until C1): the 409 mapping for exclusion/check violations (P2039 + SQLSTATE 23P01/23514) is unit-tested on the error shape read from the Prisma 7 runtime. Closing a cycle does not yet write `cycle_snapshot` (A5).
- Prototype source: Claude artifact "Outbound NTec" (https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ, version 1796044127-1dba).
- Template pink palette and `button-md`/`login-button` utilities kept in globals.css until B1 rewrites the template pages.
- Old app screenshots: `docs/frontend/old-app-screenshots/` (local only, gitignored).

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | e8c38f9 |
| 2026-11-29 | — | Paused by the user; resume checklist written | faccd8a |
| 2026-11-29 | A0 | CI green on PR #1 (merged) | 252f370 |
| 2026-11-30 | B0 | Prototype captured, tokens, component list | 2be2b61 |
| 2026-11-30 | A1a | Cycles, weeks + targets, holidays API (+49 tests) | 9f0355d |
| 2026-11-30 | B0 | Prototype approved (Evolução kept, Retomadas own page, dark only, Modelos visible to all); stray `[]()` removed from the brief | (this commit) |
