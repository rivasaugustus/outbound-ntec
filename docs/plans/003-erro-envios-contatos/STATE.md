# State: Plan 003

- **Branch:** `claude/ecstatic-carson-eo73qr` (slices: `fix/<slice>` → `dev`)
- **Updated:** 2026-12-15
- **Current step:** P1.5
- **Last completed:** P1.1–P1.4, P2.4, P2.5, P2.3 (1ª causa: `RangeError: Invalid time value`)
- **Next action:** Deploy do fix `fix/resume-dialog-today-vazio`. Seguir coletando `client_error` nos logs da Vercel (P1.5) para ver se sobra algum erro de H1/H2/H3 além deste.

## Blockers
- Os Runtime Logs da Vercel não estão acessíveis daqui. Se alguém tiver o erro do console (F12) de uma ocorrência, colar no log abaixo, porque isso acelera a Phase 2.

## Held back (package → reason)
- none

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-12-14 | diagnóstico | erro client-side (sem digest), sem error boundary nem report; hipóteses H1–H3 | — |
| 2026-12-14 | P1.1–P1.4, P2.4, P2.5 | 2º relato: `/envios` quebra mesmo depois do reload (persistente). Boundaries por card/fila/tabela/ficha, `error.tsx` + `global-error.tsx` mostrando a mensagem, `/api/client-errors` + listener, `try/catch` na sugestão da agenda. lint, tsc, 836 testes e build ok | (este commit) |
| 2026-12-15 | P2.3 | Erro capturado na tela: `RangeError: Invalid time value` em `/envios` (H3, bug nosso). `ResumeDialog` fica montado e calculava `addDays(today, 7)` com `today = ""` enquanto a fila carrega, então quebra a cada load sem cache. O mesmo bug estava em `RescheduleDialog` (Retomadas) e `FollowUpDialog` (Conversas). Fix: `addDaysOrEmpty` + `useState` lazy, teste unitário dos 3 diálogos. lint, tsc, 847 testes ok | (este commit) |
