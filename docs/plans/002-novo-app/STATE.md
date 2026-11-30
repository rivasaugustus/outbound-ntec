# State: Plan 002 (new app)

- **Branch:** `chore/migration-001` for now (PR #1); new slices on `feat/<slice>` off `dev` once PR #1 is merged
- **Updated:** 2026-11-30
- **Current step:** A0 (Track A) · prototype v2 delivered (redone from the ValidTech reference), waiting for the user's review (Track B waits for approval)
- **Last completed:** Prototype v2 (glass graphite, icon rail, per-role homes for Hunter/Ingressante/CN/LO/GC, NTec blue #1A6CF0; ui-ux-pro-max skill installed in `.claude/skills/`). Before that, v1: 22 screens in `docs/frontend/prototype/app/` (artifact https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ), captures per screen, tokens.md, components.md, decisions.md
- **Next action:** User reviews the prototype (artifact + `docs/frontend/prototype/decisions.md`) and approves or asks for changes per screen; once approved, B0 (tokens → Tailwind 4 `@theme` + shadcn, freeze components). Meanwhile the agent does A0 (CI: Playwright install via `--filter web`, GitHub secrets, E2E without the prod DB) and then A1.

## Blockers
- Track B waits for the prototype approval.
- A0 needs the user to add GitHub Actions secrets (`DATABASE_URL` of a test DB, `BETTER_AUTH_SECRET`).

## Notes
- PR #1 CI: lint ✓, typecheck ✓, integration ✓, Vercel ✓; E2E ✗ (playwright install runs at the root → `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL`; repo secrets are empty).
- Old app screenshots for the prototype: `docs/frontend/old-app-screenshots/` (local only, gitignored).

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | (this commit) |
| 2026-11-30 | B (prototype) | Prototype v1 (22 screens, states, tokens, components, decisions) | (this commit) |
| 2026-11-30 | B (prototype) | Prototype v2 from the ValidTech reference + per-role homes; ui-ux-pro-max skill in the project | (this commit) |
| 2026-11-30 | B (prototype) | v2 review: official mascot + darker background | (this commit) |
| 2026-11-30 | B (prototype) | v2.2: ValidTech warm palette, Evolução dashboard, non-funnel homes for CN/LO/GC | (this commit) |
