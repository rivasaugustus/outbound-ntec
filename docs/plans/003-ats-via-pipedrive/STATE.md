# State: Plan 003

- **Branch:** `feat/ats-via-pipedrive` (from origin/dev 9e5c7ee). No PR, no merge (user request).
- **Updated:** 2026-12-08
- **Current step:** P2
- **Last completed:** P1 (plan)
- **Next action:** write `web/src/lib/outbound/pipedrive-at.ts` + `web/tests/unit/lib/pipedrive-at.test.ts` (cases 1–10 + inbound card).

## Blockers
- none

## Decisions (user, 2026-12-08)
- New app (outbound-ntec), not the old siteProspec-o.
- Only outbound NTec cards (Canal de Entrada = Outbound); NTec inbound is ignored.
- Vercel Hobby: daily cron only; webhook is the main path.
- No Preview test.

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-12-08 | P1 | plan written; field keys and ids checked with getAccountContext | |
