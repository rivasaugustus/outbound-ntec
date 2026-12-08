# State: Plan 003

- **Branch:** `feat/ats-via-pipedrive` (from origin/dev 9e5c7ee). No PR, no merge (user request).
- **Updated:** 2026-12-08
- **Current step:** done (waiting for the user)
- **Last completed:** P7 (docs + push of feat/ats-via-pipedrive; no PR by request)
- **Next action:** user decides when to turn it on (PIPEDRIVE_AT_AUTO_SINCE at cutover), creates the `note` webhook and fills pipedriveUserId of each CN; then open the PR into dev. Migration 20261208000100 is applied only on local outbound_dev; apply on live only after the merge.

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
| 2026-12-08 | P2 | lib/outbound/pipedrive-at.ts: ficha parser, skill tasks, AT time, eligibility (outbound only), marcar from card, reschedule wait; 20 tests | |
| 2026-12-08 | P3 | migration pipedrive_at_sync + pipedrive_sync_run + field keys (Suborigem, Setor), applied on local only; services/pipedrive/card.ts (GETs only) | |
| 2026-12-08 | P4 | processDeal (services/pipedrive/at-sync.ts); skill marcar → gravarMarcacao (origin, bookedAt, cnId); syncAt waits for the Ficha de Remarcação and points tasks to the newest; webhook answers 200 and works in after(); 802 tests | |
| 2026-12-08 | P5 | reconcileAts (pending + fresh AT-stage outbound cards, 60/run, 2 at a time, run recorded) in the cron; leadership status / run now / reprocess routes with tests | |
| 2026-12-08 | P6 | Pipedrive · ATs panel (on/off, last webhook/run, pending/error/warning cards, Reprocessar, Rodar agora) + utils tests | |
| 2026-12-08 | P7 | API.md (plan 003 section, routes, webhook/cron rows), FORKING.md (webhook per object step by step, env var, reprocess), .env.example; branch pushed | |
| 2026-12-08 | review | real webhook log: v2, deal+activity, only `change` actions → docs say set action `*`; prefilter drops 579/603 deal events; current CNs all have pipedriveUserId; hunter resolved by option id first | |
