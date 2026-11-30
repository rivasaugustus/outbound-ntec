# State: Plan 002 (new app)

- **Branch:** one `feat/<slice>` per slice off `dev`, PR into `dev`. (`dev` fast-forwarded to `main` on 2026-11-30 after PR #1 was merged.)
- **Updated:** 2026-11-30
- **Current step:** B0 done (PR `feat/b0-prototype` → `dev`); A1a next.
- **Last completed:** B0: prototype captured, tokens in `web/src/app/globals.css`, Inter + JetBrains Mono, component list frozen.
- **Next action (resume checklist):**
  1. User: approve the screen mapping in `docs/frontend/prototype/README.md` and answer its 4 open questions (Evolução, Retomadas as a tab, dark only, Modelos visible to all). B1+ waits for this.
  2. Agent: A1a (cycles, weeks + targets, holidays) on `feat/a1a-cycles-weeks`, then A1b…A1e, one PR each.
  3. (Optional, before real E2E flows) User: GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` of a TEST database.
  4. User: `docs/frontend/prototype-brief.md` has a stray `[]()` before the H1 (uncommitted local edit on the old branch); discard it if accidental.

## Blockers
- B1+ waits for prototype approval (item 1).

## Notes
- Prototype source: Claude artifact "Outbound NTec" (https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ, version 1796044127-1dba).
- Template pink palette and `button-md`/`login-button` utilities kept in globals.css until B1 rewrites the template pages.
- Old app screenshots: `docs/frontend/old-app-screenshots/` (local only, gitignored).

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | e8c38f9 |
| 2026-11-29 | — | Paused by the user; resume checklist written | faccd8a |
| 2026-11-29 | A0 | CI green on PR #1 (merged) | 252f370 |
| 2026-11-30 | B0 | Prototype captured, tokens, component list | (this commit) |
