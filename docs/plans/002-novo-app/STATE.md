# State: Plan 002 (new app)

- **Branch:** one `feat/<slice>` per slice off `dev`, PR into `dev`. (`dev` fast-forwarded to `main` on 2026-11-30 after PR #1 was merged.)
- **Updated:** 2026-11-30
- **Current step:** A1a done (PR `feat/a1a-cycles-weeks`, stacked on B0); A1b next.
- **Last completed:** A1a: cycles (create/edit/activate/close), weeks + targets, holidays; `handleRoute`/`ApiError`/DB-error→409 mapping (web/docs/API.md).
- **Next action (resume checklist):**
  1. User: approve the screen mapping in `docs/frontend/prototype/README.md` and answer its 4 open questions (Evolução, Retomadas as a tab, dark only, Modelos visible to all). B1+ waits for this.
  2. User: review/merge PR #2 (B0, CI green). Then retarget PR #3 (A1a) to `dev` by hand (repo doesn't auto-delete merged branches, so GitHub won't retarget it); CI only runs on PRs into `dev`/`main`, so #3 gets CI after the retarget.
  3. Agent: A1b (people + roles, allocations) on `feat/a1b-people-allocations`, then A1c…A1e, one PR each.
  4. (Optional, before real E2E flows) User: GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` of a TEST database.
  5. User: `docs/frontend/prototype-brief.md` has a stray `[]()` before the H1 (uncommitted local edit on the old branch); discard it if accidental.

## Blockers
- B1+ waits for prototype approval (item 1).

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
| 2026-11-30 | A1a | Cycles, weeks + targets, holidays API (+49 tests) | (this commit) |
