# ETL do app antigo (C2)

Carrega os dados do app antigo (`siteProspec-o`, Supabase) no esquema novo, seguindo
[`docs/data-model/mapping.md`](../../../docs/data-model/mapping.md).

O app antigo **continua em uso** enquanto isso. Por isso o ETL:
- **só lê** o banco antigo, e só por `pg_dump`. Ele lê a restauração local `outbound_old`, nunca o banco no ar;
- **pode ser rodado de novo**: cada rodada limpa as tabelas de domínio do destino e carrega tudo outra vez. Os logins (`user`, `account`, `session`, `verification`) ficam.

## Configuração: `web/.env.dev` (fora do git)

| Variável | Para quê |
|---|---|
| `OLD_DATABASE_URL` | Banco antigo, Session pooler. Usada só pelo `pg_dump`. |
| `DIRECT_URL` | Destino (o `outbound_dev` local). `ETL_TARGET_URL` tem precedência. |
| `ETL_SOURCE_URL` | Opcional. Restauração local. Padrão: o servidor do destino, banco `outbound_old`. |
| `ETL_ROLE_OVERRIDES` | Papéis no ciclo atual por e-mail: `a@x=LO+CN;b@x=GC`. Substituem os papéis que vieram do app antigo. |

O ETL lê só esse arquivo, nunca o `web/.env`, que aponta para o banco no ar. Ele não mostra URLs de conexão.

## Rodar (de `web/`)

```bash
pnpm exec tsx scripts/etl-from-old/backup.ts                     # pg_dump + restauração local
pnpm exec tsx scripts/etl-from-old/backup.ts --restore <arquivo>  # restaura um dump já feito
pnpm exec tsx scripts/etl-from-old/index.ts                      # carga no destino local
pnpm exec tsx scripts/etl-from-old/index.ts --cutover            # só na virada (C3): permite destino remoto
```

### Virada (C3)

1. `pg_dump` do banco novo no ar para `~/Documents/outbound-backups/` (antes da limpeza).
2. `backup.ts` (dump novo do app antigo + restauração local). O que entrar no app antigo depois desse dump não vem.
3. `ETL_TARGET_URL` = URL direta do banco no ar em `web/.env.dev` → `index.ts --cutover`. A origem continua sendo a restauração local.
4. **Apague `ETL_TARGET_URL` do `.env.dev` logo depois**, senão a próxima rodada aponta para o banco no ar.
5. Rodar de novo é seguro **só até** a skill e o webhook apontarem para o app novo e o time começar a usá-lo. Depois disso, uma nova rodada apaga dados reais.

O dump e o relatório têm dados pessoais. Os dois vão para `~/Documents/outbound-backups/` (modo 600), fora do repositório e do vault. O console mostra só as contagens.

## Fases

| Fase | Arquivo | O que carrega |
|---|---|---|
| 0 | `phases/wipe.ts`, `phases/seed.ts` | Limpa o destino e carrega os padrões NTec (personas, cadência, etapas, feriados). |
| 1 | `phases/people.ts` | `member`, com o mesmo id do app antigo. Pessoas do time sem conta recebem um e-mail provisório `@pendente.invalid`. |
| 2 | `phases/config.ts` | Setores (mesmos ids), portes, mensagens (uma ativa por passo/setor/persona), feriados e metas de tempo por etapa. |
| 3 | `phases/time.ts` | Ciclos (mesmo id do período), participações, semanas (mesmo id da safra), meta de ATs da equipe, alocações e testes A/B (só o registro). |
| 4 | `phases/prospection.ts` | Empresas (juntadas por `nameKey`), prospecções, contatos, abordagens (mesmo id do contato antigo), toques, respostas e retomadas. |
| 5 | `phases/ats.ts` | Espelho do Pipedrive (cards, etapas, tasks, webhooks dos últimos 90 dias); `ats` + `at_eventos` (mesmos ids) + tasks da AT; uma AT `IMPORT` por contato com `at_marcada_em` sem linha em `ats`, ligada ao card só quando o título tem exatamente a empresa e o prospect. |
| 6 | `phases/snapshots.ts` | `period_snapshots` → `cycle_snapshot` dos ciclos encerrados. As semanas do ciclo aberto não entram: o LO as fecha no app novo. |
| 7 | `phases/finish.ts` | Caches (cadência terminada em `em_cadencia` → DONE/CADENCE_FINISHED; `lastActivityAt` das prospecções pela última atividade), comparação antigo × novo por ciclo e hunter (contatos, envios, respostas, ATs), propostas/aprovações/vendas × espelho, e religa `member.userId` aos logins mantidos pela limpeza (por e-mail). |

As regras puras ficam em `lib/transforms.ts`, `lib/prospection.ts`, `lib/ats.ts` e `lib/finish.ts`, testadas em `tests/unit/lib/etl-*.test.ts`.
