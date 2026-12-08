# Plano 003: ATs Diagnósticas registradas pelo próprio Pipedrive

## Resumo
A skill `criar-card` não alcança `/api/public/ats` a partir do sandbox do Claude. Por isso a plataforma passa a registrar sozinha cada AT Diagnóstica do **outbound** do NTec a partir do Pipedrive. Ela lê o card, a pessoa, a organização, as notas e as tasks, monta o mesmo registro que o `marcar` monta e detecta as remarcações.

Três entradas (webhook, cron diário e botão "Reprocessar card") chamam uma única função idempotente, `processDeal(dealId)`. Essa função grava pelo mesmo código do `marcar` e da sincronização de status que já existem. Nada é escrito no Pipedrive. Um card que ainda não tem dados suficientes fica **pendente**, com o motivo visível para a liderança.

Cards do **inbound** do NTec ficam de fora: só entra card com Canal de Entrada = Outbound (decisão do Augustus, 2026-12-08). O recurso começa **desligado** e só liga quando `PIPEDRIVE_AT_AUTO_SINCE` estiver definida (ver Decisões).

## Onde o prompt e o código divergem (o código vale)
| Prompt | Código |
|---|---|
| TanStack Start, Supabase RLS, `supabase/migrations`, `/nova-migracao`, AGENTS.md | Next.js 16 + Prisma 7. Migrações em `web/prisma/migrations` (diff revisado + `migrate deploy`). Não existe AGENTS.md; as regras estão no `CLAUDE.md`. |
| `docs/planos/ats-via-pipedrive.md` | Planos em `docs/plans/NNN-nome/` (PLAN + STATE + linha no INDEX). |
| Webhook "por exemplo /api/pipedrive/webhook" | Já existe `POST /api/public/pipedrive/webhook` (Basic auth). A extensão é feita nele. |
| Cron a cada 15 min | O projeto da Vercel está no plano **Hobby**, que só aceita cron diário. O webhook é o caminho principal; o cron diário (09:00 UTC) e o botão cobrem o que escapar. |
| Commits em português | O histórico do repositório está em inglês (Conventional Commits). Mantive o inglês nas mensagens; o plano e as docs estão em português. |
| Funil 6 "Vendas Coord." | No Pipedrive o funil 6 se chama "Vendas (CN)". O ID é o mesmo. |
| CN pela coluna H da aba Time da planilha | A plataforma já tem `member.pipedriveUserId`, editável em Pessoas e papéis. O CN é a pessoa com `pipedriveUserId = deal.owner_id`. |
| Teste no Preview | O Augustus dispensou (2026-12-08). Os testes são unitários e de integração, com fixtures. |

## O que já existia
- `POST /api/public/ats` (`services/ats/skill.ts`): `marcar` é idempotente pelo card (`at.pipedrive_deal_id` único) e `remarcar` também, pelo novo horário: a linha fica travada e um horário igual ao atual não gera evento.
- Webhook + cron (`services/pipedrive/index.ts`, `lib/outbound/pipedrive.ts`): numa AT **que já existe**, registram etapa, remarcação (a task "AT - " com outro horário), realizada, no-show, cancelada e reaberta. Cada evento tem um `pipedriveRef` único e é gravado com a mesma trava do `remarcar`. Esse é o "`ja_registrada: true` quando o Pipedrive já avisou".
- Espelho dos cards (`mirror.ts`, `lib/outbound/pipedrive-mirror.ts`): `isOutboundCard` (funil, etiqueta e Canal de Entrada = Outbound, lidos de `org_config`), `hunterMember` (opção do campo Hunter → pessoa), cliente v2 (`pd`, `pdAll`, `pdV1All`) e lotes de 4 chamadas.
- Faltava: **criar** a AT a partir do Pipedrive, o estado "pendente", o motivo da Ficha de Remarcação e uma tela de acompanhamento.

## Mapa de campos (conferido com `getAccountContext` em 2026-12-08)
| Campo do `marcar` | Origem | Conferência |
|---|---|---|
| card | `deal.id` | |
| hunter | campo Hunter `2e9e1eda…` (opção → rótulo `nome.sobrenome`, lido de `/dealFields`); pessoa pelo `pipedriveHunterOptionId`, depois pelo rótulo como login, apelido ou e-mail (igual à cópia dos cards) | ok (106 opções; 424 = augustus.rivas) |
| cn | `deal.owner_id` → `member.pipedriveUserId` | regra do código |
| canal | Suborigem `4fd6987b…`: 191 linkedin, 39 email, 37 whatsapp, 610 coldcall, 36 instagram | ok. 36 e 37 também são usadas pelo inbound, por isso o filtro abaixo |
| (filtro) | Canal de Entrada `97d0502c…` = 28 (Outbound). 27 = Inbound fica de fora | ok |
| empresa | `organization.name` (`/organizations/{id}`) | |
| prospect | `person.name` (`/persons/{id}`) | |
| cargo | campo Cargo da pessoa `54dfa4cb…`; senão a linha "Cargo:" da ficha | ok |
| setor | linha "Setor:" da ficha; senão o rótulo de Setor da Empresa `6ea1ea74…` | ok (35 opções) |
| linkedin, mensagem, motivo, ficha | nota com "Ficha de AT -" (HTML → texto) | |
| agendada | `due_date` da task "AT - " + hora do assunto; senão uma reunião aberta com `due_time` (UTC → Brasília) | |
| pessoa, organizacao | `person_id`, `org_id` | |
| tasks | prefixos "E-mail/LinkedIn/WhatsApp - TP1/TP3/TP4" e "AT - " | |
| Funil 6 · etapa 108 · etiqueta 34 | | ok (etapa 108 "AT Diag. Agendada"; etiqueta 34 "NTec") |

As chaves da Suborigem e do Setor da Empresa entram em `org_config.pipedriveFieldKeys` por uma migração de dados (e no seed, para forks), junto com o mapa de opção da Suborigem para o canal.

## Fluxo
```
Pipedrive ──webhook (deal/activity/note)──▶ /api/public/pipedrive/webhook ─┐ 200 na hora; trabalho em after()
Vercel cron 09:00 UTC ────────────────────▶ /api/public/pipedrive/sincronizar ┼─▶ processDeal(dealId, origem)
Liderança: "Reprocessar card" / "Rodar agora" ▶ /api/pipedrive/ats-sync ───────┘          │
                                                                                          ├─ AT existe → syncAt (status/remarcação, já existia)
                                                                                          │             + tasks que faltam + campos da ficha vazios
                                                                                          └─ AT não existe → card elegível?
                                                                                                 não → ignora (só registra se já estava pendente)
                                                                                                 sim → lib: montarMarcar(deal, pessoa, org, notas, tasks, opções)
                                                                                                        ├─ sem horário → pipedrive_at_sync PENDING (motivo)
                                                                                                        └─ ok → gravarMarcacao (o mesmo código do marcar da skill)
skill → /api/public/ats (marcar/remarcar) ───────────────────────────────────────────▶ gravarMarcacao / remarcar (mesma trava)
```
Card elegível para virar AT: funil 6, etiqueta 34, Canal de Entrada Outbound, status open, etapa 108 e `add_time` a partir de `PIPEDRIVE_AT_AUTO_SINCE`. Depois de criada, a AT segue o card mesmo que ele saia da etapa 108; uma mudança de etapa nunca apaga nem altera a AT.

## Ordem de chegada e idempotência
- A skill grava nesta ordem: organização, pessoa, card, **nota** e depois as tasks. O evento do card chega antes da task "AT - ". Nessa hora o card vira PENDING ("sem task da AT"). Quando chega o evento da task, `processDeal` roda de novo e registra.
- Uma AT é sempre uma por card (`at.pipedrive_deal_id` único). Duas entregas simultâneas: uma grava e a outra cai no unique e responde "já existia".
- As tasks que chegam depois (TP1, TP3, TP4) são completadas em `at_pipedrive_activity` só nos tipos que faltam. Os campos da ficha só são preenchidos se estiverem vazios; nada é sobrescrito.
- **Remarcação da skill:** as tasks mudam **antes** da nota "Ficha de Remarcação". Se a task da AT passou a `reuniao_remarcada` e ainda não há nota de remarcação nova, a remarcação espera até 10 minutos, com o motivo "aguardando Ficha de Remarcação". O evento da nota dispara `processDeal`, que grava o RESCHEDULED com o "Motivo:" da ficha. Passados os 10 minutos, o próximo processamento grava com "Remarcada no Pipedrive". Isso fecha a limitação descrita no API.md, em que o motivo da skill se perdia.
- Remarcação feita à mão, com o tipo ainda `meeting`, é gravada na hora, como já era.
- O horário novo é a chave: com a linha travada, um horário igual ao `scheduledCurrent` não gera evento. A mesma remarcação vinda do webhook, do cron ou da skill é gravada uma vez só.
- Na remarcação, os tipos de task apontam para as tasks mais novas da skill (a skill cria outra quando a anterior já estava concluída).

## Configurar o webhook no Pipedrive
1. Escolha o usuário dono do webhook. Ele precisa **ver todos os cards do funil 6 com etiqueta NTec**: o Pipedrive só envia o evento se esse usuário tiver acesso ao objeto (`user_id` do webhook). Recomendação: um admin da conta, ou o usuário que já é dono do webhook atual. Confira abrindo um card NTec de outro CN com esse login.
2. Em Configurações > Webhooks (ou `POST /v1/webhooks` com `version: "2.0"`), crie **um webhook por objeto**: `deal`, `activity` e `note`, com ação `*`.
3. URL `https://outbound-ntec.vercel.app/api/public/pipedrive/webhook`, usuário e senha HTTP iguais a `PIPEDRIVE_WEBHOOK_USER` / `PIPEDRIVE_WEBHOOK_PASSWORD`.
4. Depois de criar, mova um card de teste e confira em "Pipedrive · ATs" (tela de Conciliação) a hora do último webhook.

Conferido em 2026-12-08 com 10.750 webhooks reais (cópia local do app antigo): todos são v2, de `deal` e `activity`, e **só da ação `change`**. Se o webhook atual estiver configurado só para alterações, a criação do card e a da task "AT - " não chegam. Por isso: confira a ação dos webhooks atuais e deixe em `*` (ou crie os de `create`), e crie o de `note`. Sem isso o cron diário ainda registra, mas até um dia depois.

Rodando as regras sobre 3.000 desses payloads, 579 dos 603 eventos de card (outros núcleos, outro funil ou sem a etiqueta) são descartados sem chamar a API.

## Variáveis de ambiente (Production)
| Variável | Para quê |
|---|---|
| `PIPEDRIVE_API_TOKEN` | leitura na API (já existia) |
| `PIPEDRIVE_WEBHOOK_USER`, `PIPEDRIVE_WEBHOOK_PASSWORD` | Basic auth do webhook (já existiam) |
| `CRON_SECRET` | cron diário (já existia) |
| `PIPEDRIVE_AT_AUTO_SINCE` | **nova**: `AAAA-MM-DD`. Liga o registro automático para cards criados a partir dessa data. Sem ela, nada é criado; só a sincronização de status continua. |

## Riscos
| Risco | Impacto | Mitigação |
|---|---|---|
| Criar ATs de cards antigos ao ligar | ATs fantasmas no ciclo | `PIPEDRIVE_AT_AUTO_SINCE` + etapa 108 + status open |
| App antigo e novo registrando ao mesmo tempo antes do cutover | AT dobrada entre os bancos | o recurso fica desligado até o cutover; o ETL reimporta as ATs do antigo antes de ligar |
| Usuário do webhook não vê todos os cards NTec | AT perdida até o cron | escolher um admin; o cron diário pega o que faltar |
| Pipedrive bane o webhook (10 falhas seguidas → 30 min) ou apaga (3 dias sem sucesso) | eventos perdidos | 200 em < 1 s (trabalho em `after()`); o cron recupera |
| Limite de tokens da API | 429 | eventos de outros núcleos são descartados pelo payload, sem chamar a API; ~5 a 6 chamadas por card; cron com no máximo 60 cards por execução |
| Ficha fora do padrão | campo vazio | parser tolerante (caixa, acento, emoji, espaços); campo vazio fica vazio e aparece como aviso |
| Hunter ou CN sem mapeamento | AT sem hunter/CN | a AT entra mesmo assim (sem hunter ela cai na fila de Conciliação), com aviso na tela |
| Remarcação da skill sem nota | motivo genérico | espera de 10 min e depois o motivo genérico |
| As mudanças no `syncAt` valem para **toda AT existente** assim que o deploy sair, com ou sem a variável: espera da Ficha de Remarcação, tasks apontando para as mais novas, campos da ficha preenchidos | comportamento novo nas ATs atuais | impacto quase nulo hoje (o app antigo é o que está em uso e as ATs são reimportadas no cutover); testado |
| Depois de uma remarcação da skill, a task da AT fica `reuniao_remarcada`; uma nova remarcação **feita à mão** também espera a ficha | essa remarcação pode só entrar no cron do dia seguinte | aceitável por ora; se incomodar, limitar a espera a tasks cujo `update_time` é mais novo que a última nota de remarcação |

## Decisões em aberto (com recomendação)
1. **Quando ligar** (`PIPEDRIVE_AT_AUTO_SINCE`): no dia do cutover, depois de reimportar as ATs do app antigo. Recomendo a própria data do cutover.
2. **Usuário dono dos webhooks**: recomendo um admin da conta, para ver todos os cards NTec.
3. **Quem vê e reprocessa**: implementei para a liderança (CN, LO, GC), igual à Conciliação. Reprocessar não escreve no Pipedrive e é idempotente.
4. **Espera da remarcação manual depois de uma remarcação da skill** (risco acima): recomendo aceitar por ora.
5. **Cron mais frequente**: só com o plano Pro da Vercel, ou com um agendador externo chamando o mesmo endpoint. Não recomendo agora: o webhook cobre.

## Fontes consultadas (2026-12-08)
- Webhooks v2: https://pipedrive.readme.io/docs/guide-for-webhooks-v2 (payload `meta`/`data`/`previous`, ações create/change/delete, objeto `note`, `user_id` e permissões, retries após 3, 30 e 150 s, timeout de 10 s, ban após 10 falhas, remoção após 3 dias sem sucesso)
- Webhooks v1 e API: https://pipedrive.readme.io/docs/guide-for-webhooks · https://developers.pipedrive.com/docs/api/v1/Webhooks (`http_auth_user`, `http_auth_password`)
- Limites: https://pipedrive.readme.io/docs/core-api-concepts-rate-limiting (orçamento diário de tokens; rajada por 2 s; GET v2 de um item custa 1, listas v2 custam 10, notas v1 custam 20)
- Notas (só v1, conteúdo em HTML): https://developers.pipedrive.com/docs/api/v1/Notes
- Activities e Deals v2 (filtros `deal_id`, `pipeline_id`, `stage_id`, `status`, `updated_since`): https://developers.pipedrive.com/docs/api/v1/Activities · https://developers.pipedrive.com/docs/api/v1/Deals
- Campos, funil e etiqueta: `getAccountContext` do conector Pipedrive (somente leitura)

## Passos
- [x] **P1** plano (este arquivo, STATE, INDEX)
- [x] **P2** `lib/outbound/pipedrive-at.ts`: Pipedrive → `marcar`/`remarcar`, com testes (casos 1 a 10 + card inbound)
- [x] **P3** cliente: leituras de card, pessoa, organização, notas e campos (somente leitura) + migração (`pipedrive_at_sync`, `pipedrive_sync_run`, chaves de campos)
- [x] **P4** `processDeal` + webhook (`after()`, deal/activity/note)
- [x] **P5** reconciliação no cron diário + rotas "Reprocessar card" e "Rodar agora"
- [x] **P6** tela "Pipedrive · ATs" na Conciliação (último webhook, última execução, pendentes, erros, sem ficha)
- [x] **P7** docs (API.md, FORKING.md) e push da branch

## Verificação
`pnpm lint:check`, `pnpm exec tsc --noEmit`, `pnpm test` verdes em cada passo; a migração aplicada no banco local (`outbound_dev`).
