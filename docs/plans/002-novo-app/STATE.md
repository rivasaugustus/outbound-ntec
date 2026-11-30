# State: Plan 002 (new app)

- **Branch:** one `feat/<slice>` per slice off `dev`, PR into `dev`. (`dev` fast-forwarded to `main` on 2026-11-30 after PR #1 was merged.)
- **Updated:** 2026-11-30 (PR #2 merged)
- **Current step:** A1b done (PR `feat/a1b-people-allocations` → `dev`); B1 next, then A1c.
- **Last completed:** A1b: people (create before first login, edit, deactivate), roles per cycle (GC), allocations per week (LO) incl. copy from another week.
- **Next action (resume checklist):**
  1. User: review/merge the A1b PR.
  2. Agent: B1 (shell with sidebar by role + cycle/week header, login, Aguardando acesso, base components) on `feat/b1-shell` off `dev`.
  3. Agent: A1c (sectors/sizes, personas read + test matcher), A1d (cadence steps, versioned templates), A1e (company blocks), one PR each off `dev`.
  4. (Optional, before real E2E flows) User: GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` of a TEST database.

## Blockers
- None.

## Notes
- No stacked PRs: each slice branches off `dev` (PR #3 got merged into its stacked base and had to be redone as #4).
- A1a/A1b not yet exercised against a real DB (no dev Supabase until C1): the 409 mapping for exclusion/check violations (P2039 + SQLSTATE 23P01/23514) is unit-tested on the error shape read from the Prisma 7 runtime. Closing a cycle does not yet write `cycle_snapshot` (A5).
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
| 2026-11-30 | — | PR #2, #4 merged into `dev` | — |
| 2026-11-30 | B0 | Prototype approved (Evolução kept, Retomadas own page, dark only, Modelos visible to all); stray `[]()` removed from the brief | (this commit) |
| 2026-11-30 | A1b | People, roles, allocations API (+28 tests) | (this commit) |
