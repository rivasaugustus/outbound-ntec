# API
Nossa API segue majoritariamente padrões REST e pode ser testada utilizando o Bruno.
Requisitos para novas routes:
- Seguir aos padrões RESTful
- Ter boa tipagem
- Priorizar funções utilitárias (como validBody, toErrorMessage, blockForbiddenRequests e outros)
- Criar testes de integração

Lembrar que recursos devem ser no plural (users, materias, lessons)

### Specs
### Modelo
Seguimos um modelo controller (mesclado com a route), service e schema para validação, bem similar a um MVC tradicional. Assim, devemos seguir algumas guidelines:
- Não usar prisma nas routes/controllers
- Sempre usar a validação com o zod (nos schemas)
É importante também uma separação de código boa entre esses arquivos

### Routes
#### Erros
- Retornar objeto error contendo propriedade message
#### Sucesso
- Retornar apenas objeto, sem message, em caso de sucesso

A Conexão com schema deve também utilizar de funções utilitárias de erro:
```typescript
const validationResult = idSchema.safeParse(materiaId);
if (!validationResult.success) {
  return returnInvalidDataErrors(validationResult);
}
```
### `handleRoute` + `ApiError` (padrão a partir do plano 002)
Para rotas novas, use `handleRoute(request, roles, handler, status?)` de `@/utils/api/server`: aplica `blockForbiddenRequests`, devolve o retorno do handler como JSON e trata os erros:
- `ZodError` (de `schema.parse` ou `parseBody`) → 400;
- `ApiError(status, message)` lançado pelo service (`notFound`, `conflict`) → aquele status;
- erros do Prisma/Postgres → `P2002`/`P2003` e violações de `integrity.sql` (sobreposição `23P01`, check `23514`) → 409, `P2025` → 404;
- o resto → 500 (com log).

```typescript
export async function POST(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => createCycle(await parseBody(request, createCycleSchema)), 201);
}
```

### Endpoints de tempo (A1a)
Leitura: qualquer pessoa logada. Escrita: só LO (`CONFIGURATORS`, B3). Datas no formato `AAAA-MM-DD`.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/cycles` | Lista ciclos (mais recente primeiro) com contagem de semanas |
| POST | `/api/cycles` | Cria ciclo/hackathon como `PLANNED` (`code`, `name`, `kind`, `startsOn`, `endsOn?`, `notes?`) |
| GET | `/api/cycles/:id` | Ciclo + semanas |
| PATCH | `/api/cycles/:id` | Edita (ciclo encerrado → 409) |
| POST | `/api/cycles/:id/activate` | `PLANNED` → `ACTIVE`; já existe um ativo → 409 |
| POST | `/api/cycles/:id/close` | `ACTIVE` → `CLOSED` (placar congelado vem no A5) |
| GET | `/api/cycles/:id/weeks` | Semanas do ciclo |
| POST | `/api/cycles/:id/weeks` | Cria semana (`number` opcional = próxima); dentro das datas do ciclo; sem sobreposição (409) |
| PATCH | `/api/weeks/:id` | Datas, reunião, `companyTarget` (N empresas, B21), `atTarget` (meta de ATs da equipe, B22). Semana passada: datas travadas, metas editáveis |
| DELETE | `/api/weeks/:id` | Só semana que ainda não começou; em uso → 409 |
| GET | `/api/holidays?year=` | Feriados (dias úteis da cadência) |
| POST | `/api/holidays` | `{ date, name }`; data repetida → 409 |
| DELETE | `/api/holidays/:date` | Remove |

### Pessoas, papéis e alocações (A1b)
Pessoas e papéis: leitura pela liderança (CN, LO, GC); escrita pelo GC e pelo LO (`PEOPLE_ADMINS`, B1). Alocações: leitura por qualquer pessoa logada; escrita só pelo LO (B3). Sem `cycleId`, vale o ciclo ativo.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/members?cycleId=` | Pessoas com `roles` no ciclo, `hasLoggedIn` e `lastSeenAt` |
| GET | `/api/members/avatars` | Qualquer pessoa logada. `{ [memberId]: url }`: foto da conta Google (`user.image`, atualizada a cada login) de quem já entrou e tem foto https; quem não aparece usa as iniciais |
| POST | `/api/members` | Cadastra antes do primeiro login (`email` do domínio permitido, `displayName`, `messageName?`, `gender?`, `login?`, `roles?`, `cycleId?`); e-mail/login repetido → 409 |
| PATCH | `/api/members/:id` | Nome, nome nas mensagens, gênero, login, apelidos, IDs do Pipedrive, `active`. Sem DELETE e sem trocar e-mail. Não dá para desativar a si mesmo |
| PUT | `/api/members/:id/roles` | `{ roles, cycleId? }` substitui os papéis no ciclo; lista vazia tira a pessoa do ciclo. Quem edita não pode tirar de si o último papel de GC/LO; ciclo encerrado → 409 |
| GET | `/api/weeks/:id/allocations` | Alocações da semana (pessoa, setor, subsetor) |
| PUT | `/api/weeks/:id/allocations/:memberId` | `{ sectorId, subsectorId? }`: só hunter/ingressante do ciclo; setor de 1º nível e ativo; subsetor do mesmo setor. Alocação nova numa semana coberta por um teste A/B recebe a variante do hunter nesse teste (`experiment_member`, A5e); uma existente mantém a sua. Copiar uma semana também tira a variante dos testes, nunca da semana de origem |
| DELETE | `/api/weeks/:id/allocations/:memberId` | Remove a alocação |
| POST | `/api/weeks/:id/allocations/copy` | `{ fromWeekId }` substitui as alocações da semana pelas de outra semana do mesmo ciclo; a variante A/B não é copiada, vem do teste que cobre a semana de destino (herança, A5d) |

### Setores, portes e personas (A1c)
Leitura: qualquer pessoa logada (os formulários de empresa e contato usam). Escrita: só LO.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/sectors` | Árvore setor › subsetor, com número de empresas |
| POST | `/api/sectors` | `{ name, parentId?, sort? }`; só dois níveis; nome repetido no mesmo pai → 409 |
| PATCH | `/api/sectors/:id` | `name`, `sort`, `active`, `pain` (texto de [DOR_DO_SETOR]; vazio limpa; até 500) |
| DELETE | `/api/sectors/:id` | Só setor sem subsetores e sem uso (empresas, alocações, modelos); senão 409 "desative" |
| GET/POST | `/api/company-sizes` | Portes (`code`, `label`, `sort`) com número de empresas |
| PATCH/DELETE | `/api/company-sizes/:id` | Edita / exclui se não estiver em uso |
| GET | `/api/personas` | Personas com as regras em ordem de prioridade |
| PATCH | `/api/personas/:id` | `label`, `sort`, `active`, `isDefault: true` (troca a padrão; a padrão não pode ser desativada) |
| PUT | `/api/personas/rules` | `{ rules: [{ personaId, pattern, priority }] }` substitui todas as regras; regex inválida ou prioridade repetida → 400 |
| POST | `/api/personas/suggest` | `{ jobTitle, headline? }` → `{ code, label, source: jobTitle \| headline \| default }` ("Testar a sugestão") |

### Cadência e modelos de mensagem (A1d)
Leitura: qualquer pessoa logada. Escrita: só LO. Uma estrutura de cadência para todos (B8); setor, persona e variante A/B mudam só o texto.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/cadence-steps` | `{ steps, inProgress }` (abordagens em cadência, para o aviso "vale para todos") |
| PUT | `/api/cadence-steps` | `{ steps: [{ step, label, channel, offsetBusinessDays, active }] }` numerados 1..n. Passos não são removidos nem renumerados (os toques guardam o número): desative ou acrescente no fim. Datas futuras não são gravadas, então a mudança já vale para todos |
| GET | `/api/message-templates?step=&sectorId=&personaId=&experimentVariantId=&all=` | Textos ativos (ou todas as versões com `all=true`); `null` = sem setor/persona/variante |
| POST | `/api/message-templates` | `{ step, sectorId?, personaId?, experimentVariantId?, body }` cria a **próxima versão** da combinação e desativa a anterior (mesmo código; a primeira ganha código novo, ex. `WT02-3f9a2c1b`). Texto igual ao ativo não cria versão |
| GET | `/api/message-templates/history?step=&sectorId=&personaId=&experimentVariantId=` | Versões de uma combinação, com quantos toques usaram cada uma |
| GET | `/api/message-templates/resolve?sectorId=&subsectorId=&personaId=&experimentVariantId=` | Para cada passo ativo: texto usado e de onde vem (`variant` › subsector+persona › `subsector` › sector+persona › `sector` › `persona` › `default`; ordem do app antigo, decidida em 2026-11-30) |
| DELETE | `/api/message-templates/:id` | Desativa o texto próprio de uma combinação (volta a herdar). O texto padrão do passo não pode (409) |

### Bloqueios de empresa (A1e)
Leitura: liderança. Escrita: só LO. B5: empresa trabalhada por um hunter fica bloqueada para os outros até `OrgConfig.companyBlockDays` (90) dias depois da última atividade; bloqueios manuais cobrem "já é cliente", "card aberto no Pipedrive" etc. (P1).

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/company-blocks` | `{ blockDays, manual, automatic }`: manuais ativos e, para consulta, empresas trabalhadas nos últimos N dias com `freesAt` |
| POST | `/api/company-blocks` | `{ companyName, reason, until?, sectorId? }`: acha a empresa pelo nome normalizado (B5a); empresa ainda não cadastrada precisa de `sectorId` e é criada |
| DELETE | `/api/company-blocks/:id` | Remove um bloqueio manual |

`getBlockStatus(companyId, memberId)` (service) é o que o cadastro de empresa (A2) usa para recusar uma empresa bloqueada. Normalização do nome: `lib/outbound/company-name.ts` (`companyNameKey`).

### Adições em ciclos (B2a)
| Método | Rota | O que faz |
|---|---|---|
| DELETE | `/api/cycles/:id` | Só ciclo planejado, sem semanas e sem pessoas (erros e dados de teste); senão 409 |
| GET | `/api/cycles/:id/members` | Quem tem papel no ciclo (liderança) |

`POST /api/cycles/:id/activate` agora recusa (409) um ciclo em que ninguém tem papel de GC ou LO: ao ativar, só os papéis dele valem, e sem eles ninguém conseguiria liberar acesso.

### Empresas (A2a)
B21: cumprir a prospecção = cadastrar N empresas por semana. B5: bloqueio rígido de 90 dias (manual ou trabalhada por outro hunter). B5a: identidade pelo nome normalizado.

| Método | Rota | Quem | O que faz |
|---|---|---|---|
| POST | `/api/companies/preview` | hunter/ingressante | `{ text }` (uma empresa por linha ou `;`) → cada nome com `status`: `new`, `similar` ("parecida com"), `free` (já cadastrada, livre: vira sua), `mine` (já é sua), `blocked` (com o motivo). Não grava nada |
| POST | `/api/companies` | hunter/ingressante | `{ names, sectorId, subsectorId?, sizeId?, gender, weekId? }` (um setor/porte/artigo/semana para o lote; semana padrão = atual) → por nome: `created`, `prospected` ou `skipped` com motivo. Cada empresa é verificada com a linha travada (`FOR UPDATE`) |
| GET | `/api/companies?weekId=&memberId=` | logado | Suas prospecções (com setor, porte, artigo, nº de contatos); `memberId` de outro hunter só para a liderança |
| PATCH | `/api/companies/:id` | quem prospectou ou liderança | `name` (recalcula o nome normalizado; repetido → 409), `sectorId`, `subsectorId`, `sizeId`, `gender` |

### Importação de conexões (A2b)
Hunter/ingressante. Parser do app antigo (`lib/outbound/linkedin.ts`, `company-from-headline.ts`), com os testes dele.

| Método | Rota | O que faz |
|---|---|---|
| POST | `/api/imports/preview` | `{ text, fromDate? }` (página de conexões colada) → linhas com `status` (`new`, `duplicate` = já importado/repetido, `filtered` = antes da data, `noDate`, `blocked`), cargo, empresa sugerida entre as **suas** empresas (ou `companyGuess` tirado do headline, só como dica) e persona sugerida. Não grava nada |
| POST | `/api/imports` | `{ rows: [{ name, headline, jobTitle, connectedAt, companyId, personaId }] }` → `{ imported, inCadence, withoutCompany, skipped[] }`. Com empresa: precisa ser sua e não bloqueada, reaproveita o contato por nome + empresa (B6), começa a cadência hoje e estende a atividade da empresa. Sem empresa: fica aguardando ("sem empresa") |

### Contatos (A2c)
Uma linha por abordagem (contato × hunter × ciclo). Hunter vê só as suas; liderança vê todas ou de um hunter (`memberId`, B4). Contatos nunca são excluídos, só descartados.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/contacts?q=&status=&response=POSITIVE\|NEGATIVE\|NONE&pending=company\|jobTitle\|phone&weekId=&memberId=&cycleId=&resumption=true&page=&pageSize=` | `{ total, page, pageSize, items }`; cada item traz contato, empresa/setor, hunter, persona (`personaConfirmed` falso = "sugerida"), toques, última resposta, retomada pendente e `flags` (sem empresa/cargo/telefone); em cadência, `next` (o toque da trilha do LinkedIn, senão o do WhatsApp: "Próximo envio") e `dueSteps` (`[{ step, late }]`, um por trilha, B10b) |
| GET | `/api/contacts/ids?…` | Ids de tudo que casa com o filtro (até 1000), para "Selecionar todos os N" |
| GET | `/api/contacts/:approachId` | Ficha: dados + histórico (toques com modelo/versão, respostas, retomadas, follow-ups, `closeReason`) + outras abordagens da mesma pessoa; `today` (do servidor) e `canReply` (o próprio hunter, em espera, em cadência ou com a cadência concluída: "Registrar resposta" na ficha) |
| PATCH | `/api/contacts/:approachId` | `name`, `jobTitle`, `phone`, `companyId` (do hunter e não bloqueada; num contato "sem empresa" começa a cadência hoje), `personaId` (`null` volta a "sugerida"), `noWhatsapp` |
| POST | `/api/contacts/discard` | `{ approachIds }`: sai da fila (status `DISCARDED`) |
| POST | `/api/contacts/restore` | `{ approachIds }`: desfaz o descarte |

### Envios, respostas, retomadas e conversas (A3)
Hunter/ingressante, só nas próprias abordagens (outro hunter → 403). Motor da cadência em `lib/outbound/cadence.ts`; mensagem em `lib/outbound/message.ts`. Uma retomada pendente tira o contato da fila de envios até ser resolvida.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/touches/queue?date=` | Hoje: fila (atrasados primeiro), `progress`, `withMissingData`, `doneToday`; cada item traz `track` (os passos da rodada com estado), a empresa com setor/subsetor e `message` (modelo, valores, campos manuais, `missing`). Dia passado: enviados por passo. Dia futuro: previsão por passo. Um item por **toque devido**: o mesmo contato pode ter o LinkedIn e o WhatsApp no mesmo dia (duas trilhas, B10b); WhatsApp nunca vem `late` |
| POST | `/api/touches` | `{ approachId, step }`: grava um dos toques devidos (um por trilha, B10b), enviado hoje; `isLate` nunca para WhatsApp (passo não devido, fora de cadência ou com retomada pendente → 409). Desfazer: só o último toque da trilha, no mesmo dia; o LinkedIn 1 com WhatsApp já enviado → 409 |
| POST | `/api/touches/first-step` | `{ approachIds }` (até 1000): "Marcar LinkedIn 1 como enviado hoje"; os que não estão no passo 1 são pulados |
| DELETE | `/api/touches/:id` | Desfaz o envio de hoje (só o último toque do contato) |
| POST | `/api/responses` | `{ approachId, kind: POSITIVE\|NEGATIVE, respondedOn, originStep }` (0 = antes do 1º toque; senão um passo enviado na rodada). Positiva → `CONVERSATION`; negativa → `DONE` (`NEGATIVE_REPLY`). Aceita depois do fim da cadência. Uma por rodada (409). Resolve a retomada pendente |
| DELETE | `/api/responses/:id` | Desfaz no mesmo dia, se nada mudou depois (sem follow-ups); o status volta ao que a cadência diz e a retomada que a resposta resolveu volta a ficar pendente |
| GET | `/api/resumptions` | `{ today, items }`: retomadas que vencem até hoje (`lateDays`, último toque, motivo), as mais atrasadas primeiro |
| POST | `/api/resumptions` | `{ approachId, resumeOn, reason? }` "Retomar depois" (em cadência ou cadência terminada); se já houver uma pendente, troca a data |
| PATCH | `/api/resumptions/:id` | `{ action: "reschedule", resumeOn }` \| `{ action: "restart" }` (rodada seguinte, passo 1 hoje) \| `{ action: "close" }` (`DONE`, `CLOSED_BY_HUNTER`; cadência já terminada fica como está) \| `{ action: "reopen" }` (desfaz o "Encerrar" no mesmo dia) |
| GET | `/api/conversations` | Abordagens em conversa: resposta (via qual toque), próximo follow-up (`late`), sem follow-up primeiro. `booked` (B5c): coluna "AT marcada" do Quadro, abordagens `AT_BOOKED` do hunter com AT ainda marcada ou com a reunião nos últimos 14 dias, a próxima reunião primeiro (`{ approachId, name, company, at: { id, status, scheduledCurrent } }`) |
| POST | `/api/conversations/:approachId/close` | "Encerrar conversa": `DONE`, `CONVERSATION_CLOSED` |
| POST | `/api/conversations/:approachId/reopen` | Desfaz o encerramento no mesmo dia (volta para `CONVERSATION`) |
| GET | `/api/follow-ups?approachId=` | Follow-ups abertos das conversas abertas; com `approachId`, todos daquela abordagem |
| POST | `/api/follow-ups` | `{ approachId, title, dueOn }` (só em conversa) |
| PATCH/DELETE | `/api/follow-ups/:id` | `title`, `dueOn`, `done` / exclui |

### ATs e conciliação (A4a)

A AT chega **só pela skill criar-card** (decisão de 2026-12-05). Ao ser ligada a uma abordagem, ela vai para `AT_BOOKED`. Se a rodada não tinha resposta, ganha uma resposta positiva no dia da marcação (origem = último toque enviado; 0 se nenhum). A ligação também resolve a retomada pendente e estende o bloqueio da empresa (B5). O hunter da AT passa a ser o da abordagem (B17a). Uma resposta não pode ser desfeita depois da AT (409).

**Rota pública da skill.** Fica fora do padrão `{ error: { message } }` de propósito: mantém o contrato do app antigo, porque a skill depende dele.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/public/ats` | `Authorization: Bearer <ATS_INGEST_TOKEN>`. Sem a variável na implantação → 503 dizendo qual falta; token errado → 401. Corpo `{ acao, ... }`, contrato em `lib/outbound/ats-skill.ts`. Erros: `{ ok: false, erro }` (400 validação, 500 interno). **marcar** `{ card, empresa, prospect, agendada: "AAAA-MM-DD HH:MM" (Brasília), hunter?, cn?, canal?, mensagem?, cargo?, setor?, linkedin?, motivo?, ficha?, pessoa?, organizacao?, tasks?: { at, tp1, tp3, tp4 } }` → 201 `{ ok, ja_existia: false, card, hunter_com_conta, contato_ligado }`, ou 200 `{ ok, ja_existia: true, card }` se o card já existe. O hunter é achado pelo `login`, depois pelos apelidos, depois pelo prefixo do e-mail. O contato é achado por nome + empresa entre as abordagens do hunter; sem um único candidato, a AT vai para a fila de conciliação. **remarcar** `{ card, nova, motivo?, ficha?, tasks? }` → 200 `{ ok, ja_registrada: false, card, horario_anterior, horario_novo }`, ou `{ ok, ja_registrada: true, card, horario }` se já está nesse horário; 404 se não há AT com o card. **conferir** `{ card? \| prospect, empresa? }` → `{ ok, ats: [{ card, empresa, prospect, mesma_empresa, hunter, cn, canal, status: agendada\|realizada\|no_show\|cancelada, agendada_atual, tasks }] }` |

**Rotas do app.**

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/ats?period=week\|cycle&meeting=this\|next&cycleId=&weekId=&memberId=&status=&queue=true` | Mais recentes primeiro. `meeting` (B6c, agenda do CN): reuniões desta ou da próxima semana de calendário (segunda a domingo em São Paulo) pela data atual da reunião (`scheduledCurrent`), a mais próxima primeiro; devolve também `meetingWeek: { monday, sunday }`. Não vai junto com `period` (400). O hunter vê as próprias (outro hunter → 403); a liderança vê todas. `period` (B5a): `week` = a semana `weekId` (a do cabeçalho; sem ela, a semana do ciclo que contém hoje), pelo dia em São Paulo em que a AT foi marcada (sem semana → ciclo inteiro); `cycle` = o ciclo `cycleId` (o do cabeçalho; sem ele, o ciclo ativo). Resposta `{ today, period: { kind, cycle: { id, code, name }, week: { number, startsOn, endsOn } \| null } \| null, counts: { booked, done, noShow, canceled, rescheduled, inQueue }, items }`. `rescheduled` = ATs movidas ao menos uma vez (não há status remarcada). Cada item traz hunter, CN, contato, `reschedules`, `inQueue`, a etapa do Pipedrive e `stageName` (nome em `pipedrive_stage`; id desconhecido → "etapa N") |
| GET | `/api/ats/:id` | Detalhe com o log de eventos (mais antigo primeiro, cada um com `stageName`) e as atividades do Pipedrive |
| GET | `/api/ats/reconciliation` | Liderança. Fila de conciliação com até 3 sugestões por AT (abordagens com nome parecido, do hunter quando conhecido; nível alta/média/baixa) |
| GET | `/api/ats/reconciliation/count` | Liderança. `{ total }`: tamanho da fila, para o número ao lado de Conciliação na navegação (B5b) |
| GET | `/api/ats/approaches?q=` | Liderança. "Escolher outra": abordagens por nome do contato ou da empresa (até 20) |
| POST | `/api/ats/:id/reconcile` | Liderança. `{ approachId }`: vincula (409 se já vinculada ou se a abordagem foi descartada) |
| PATCH | `/api/ats/:id/hunter` | Liderança. `{ memberId }`: define o hunter de uma AT da fila |

### Status da AT pelo Pipedrive (A4b)

Depois da AT, a verdade é o card (DM-06). O webhook avisa que um card ou uma task mudou e o cron diário passa pelas ATs que ainda podem mudar (agendadas, ou com a AT nos últimos 30 dias). Os dois buscam o estado atual na API v2 (`PIPEDRIVE_API_TOKEN`) e gravam em `at_event` o que falta, com as regras do app antigo (`lib/outbound/pipedrive.ts`):

- **Etapa:** card em outra etapa → `PIPEDRIVE_STAGE`.
- **Task da AT** (achada pelo assunto "AT - 16h30 …"):
  - aberta com outro horário → `RESCHEDULED` ("Remarcada no Pipedrive");
  - campo Resultado → `DONE`, `NO_SHOW` ou `CANCELED`. Os ids das opções ficam em `org_config.pipedriveFieldKeys.activityOutcomes`.
- **Card:**
  - numa etapa depois da AT → `DONE`;
  - perdido na etapa da AT → `CANCELED`;
  - voltou para antes da AT → `REOPENED`.

As referências (`pipedriveRef`) são as mesmas do app antigo. Antes de gravar, a linha da AT fica travada (`SELECT … FOR UPDATE`, a mesma trava do `remarcar` da skill), e as referências já gravadas por qualquer origem são ignoradas. Por isso webhook, cron e skill não gravam a mesma mudança duas vezes. Sem a etapa `AT_DIAGNOSTICO_MARCADA` em `pipedrive_stage`, a sincronização recusa, porque todo card pareceria "antes da AT".

**Remarcação da skill (plano 003):** a skill move as tasks antes de gravar a nota "Ficha de Remarcação". Quando a task da AT vira `reuniao_remarcada` e ainda não há uma nota de remarcação mais nova que a última marcação/remarcação, a remarcação espera até 10 minutos. O evento da nota (ou o próximo processamento) grava o `RESCHEDULED` com a linha "Motivo:" da ficha. Passado esse prazo sem nota, entra "Remarcada no Pipedrive". Remarcação feita à mão (tipo `meeting`) entra na hora. As notas só são lidas quando aparece uma remarcação. A cada processamento, os tipos `at`, `tp1`, `tp3` e `tp4` de `at_pipedrive_activity` passam a apontar para as tasks mais novas da skill no card.

**Rotas públicas** (fora do `handleRoute`; o Pipedrive e a Vercel as chamam):

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/public/pipedrive/webhook` | Basic auth `PIPEDRIVE_WEBHOOK_USER` / `PIPEDRIVE_WEBHOOK_PASSWORD`. Sem as variáveis → 503 dizendo quais faltam; credencial errada → 401. Depois de autenticar, responde **200 na hora** (`{ ok: true, recebido: true }`) e trabalha depois da resposta (`after()` do Next). O Pipedrive desiste depois de 10 s e bane o webhook após 10 falhas seguidas. O trabalho: grava o corpo em `pipedrive_webhook_log`, roda `processDeal` no card (plano 003, abaixo) e copia o card (A4c). O erro fica em `pipedrive_webhook_log.error` e o cron recupera. Eventos de card, task e nota (`deal`, `activity`, `note`). |
| GET | `/api/public/pipedrive/sincronizar` | Cron diário (`web/vercel.json`, 09:00 UTC = 06:00 em Brasília), `Authorization: Bearer <CRON_SECRET>` (a Vercel envia sozinha). Até 150 ATs, uma de cada vez; um card com erro não para os outros. Depois registra as ATs novas que o webhook perdeu e refaz os cards pendentes (plano 003, até 60), copia os cards (A4c, até 150) e apaga do log os webhooks com mais de 90 dias. Uma falha na reconciliação ou na cópia não perde a sincronização das ATs. Resposta: `{ ok, ats, events, purged, errors: [{ card, erro }], novas: { enabled, processed, registered, pending, errors, remaining } \| { erro }, cards: { copied, remaining, errors } \| { erro } }` |

### ATs registradas pelo próprio Pipedrive (plano 003)

A skill `criar-card` não alcança `/api/public/ats` a partir do sandbox do Claude. Por isso a plataforma registra sozinha cada AT Diagnóstica do **outbound** NTec: funil `pipedrivePipelineId`, etiqueta `pipedriveLabelId`, Canal de Entrada = Outbound (o inbound do NTec fica de fora), card aberto, na etapa `AT_DIAGNOSTICO_MARCADA` e criado a partir de `PIPEDRIVE_AT_AUTO_SINCE`. Sem essa variável, nada é criado (o resto continua igual).

Uma única função, `processDeal(dealId)` (`services/pipedrive/at-sync.ts`), é chamada pelo webhook, pelo cron e pelo botão "Reprocessar card". Ela só faz leituras no Pipedrive:

- **Card com AT:** status e remarcação (`syncAt`, acima), tasks da skill e campos da ficha que ficaram vazios (nunca sobrescreve).
- **Card sem AT:** lê o card, a pessoa, a organização, as notas (v1) e as tasks e monta o mesmo pedido do `marcar` (`lib/outbound/pipedrive-at.ts`):
  - hunter: opção do campo Hunter, cujo rótulo é o login;
  - CN: `member.pipedriveUserId` = dono do card;
  - canal: Suborigem, por `pipedriveFieldKeys.suborigemChannels`;
  - empresa, prospect e cargo: organização e pessoa;
  - setor, LinkedIn, mensagem, motivo e ficha: a nota "Ficha de AT -";
  - horário: a task "AT - 9h30 …" ou, num card feito à mão, uma reunião aberta com `due_time` (UTC → Brasília).
- **Gravação:** o pedido é gravado por `gravarMarcacao`, o mesmo código do `marcar` da skill. O momento da marcação (`bookedAt`, que define a semana) é a criação do card, e a origem é `PIPEDRIVE_WEBHOOK` ou `PIPEDRIVE_SYNC`.
- **Pendente:** sem a task da AT, sem organização ou sem pessoa, o card fica `PENDING` em `pipedrive_at_sync`, com o motivo. A skill grava a nota e só depois as tasks, por isso o primeiro evento do card quase sempre fica pendente, e o evento da task registra.
- **Avisos** (`issues`, a AT entra mesmo assim): sem ficha, campo Hunter vazio ou com opção desconhecida, dono sem pessoa na plataforma, Suborigem fora do outbound. Sem hunter, a AT cai na fila de Conciliação.
- **Idempotência:** o card é a chave da AT (`at.pipedrive_deal_id` único) e o novo horário é a chave da remarcação (linha travada; um horário igual ao atual não gera evento). Por isso webhook repetido, cron, reprocessar e a skill nunca duplicam.

O webhook descarta, sem chamar a API, o card de outro funil ou sem a etiqueta e a task que não é "AT - ". Um card que a plataforma já acompanha (com AT ou linha em `pipedrive_at_sync`) é sempre processado.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/pipedrive/ats` | Liderança. `{ autoSince, lastWebhookAt, lastRun, cards: [{ dealId, state, reason, issues, attempts, firstSeenAt, lastTriedAt, at }] }`: pendentes, com erro, e (30 dias) ignorados ou registrados com aviso |
| POST | `/api/pipedrive/ats` | Liderança. "Rodar agora": a reconciliação do cron, até 60 cards → `{ enabled, processed, registered, pending, errors, remaining }` |
| POST | `/api/pipedrive/ats/:dealId` | Liderança. "Reprocessar card" → `{ deal, state, reason?, issues?, written? }`; número inválido → 400 |

### Cópia dos cards do Pipedrive (A4c)

As dashboards (C1) leem `pd_deal`, `pd_deal_stage` e `pd_task`, não a API do Pipedrive. A cópia inclui:

- os cards do outbound NTec: funil `org_config.pipedrivePipelineId`, etiqueta `pipedriveLabelId` e Canal de Entrada = opção `pipedriveFieldKeys.entryChannelOutboundOption`;
- todo card ligado a uma AT, mesmo em outro funil.

Só entram os cards que mudaram desde a última cópia (`update_time`), 4 de cada vez. O que passar do limite fica para a próxima chamada (`remaining`).

Por card:

- **Linha do card:** rótulos das opções (Canal de Entrada, Número de Funcionários) e o cargo da pessoa (`pipedriveFieldKeys.personJobTitle`).
- **Hunter → `memberId`:** primeiro pelo `member.pipedriveHunterOptionId`; depois o rótulo da opção como login, apelido/nome ou prefixo do e-mail. "Nenhum" vira null. O campo bruto fica em `hunterOptionId` e `hunterRaw`. A cada execução, os cards sem membro são resolvidos de novo sem chamar o Pipedrive (as tasks acompanham), então cadastrar o membro, o login ou o id da opção depois também vale para os cards já copiados.
- **Histórico de etapas:** vem de `/deals/{id}/flow` (API v1), uma linha por passagem. A última fica aberta.
- **Tasks:** as apagadas ficam de fora; o membro de cada task é o hunter do card.

Etapas e tasks do card são substituídas na mesma transação. Regras puras em `lib/outbound/pipedrive-mirror.ts`.

A cópia acontece em três momentos:

- no webhook, só o card citado (uma falha não muda a resposta);
- no cron diário, até 150 cards;
- no botão "Sincronizar agora".

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/pipedrive/sync` | Liderança. "Sincronizar agora": até 100 cards por chamada → `{ copied, remaining, errors: [{ deal, error }] }` |

### Painel semanal (A5a)

As 12 perguntas aprovadas (context.md §16) para uma semana. Sem `weekId`, vale a semana atual do ciclo do cabeçalho (`cycleId`) ou do ciclo ativo. Sem semana (nenhum ciclo), a resposta é só `{ today, week: null }`.

- **Números da semana** (pelas datas da semana, fuso da org): ATs por `bookedAt` (do ciclo da semana ou ainda na fila), toques por `sentOn`, prospecção por `prospectedOn`, retomadas pendentes por `resumeOn`.
- **Hunters:** membros do ciclo da semana com HUNTER ou INGRESSANTE. ATs sem hunter desse ciclo contam em `noHunter`.
- **Taxas e conversão** (Q4, Q8, Q9): do ciclo até hoje. Resposta pelo toque de origem (`originStep`; 0 = antes do 1º toque); canal e modelo vêm desse toque. Persona = a confirmada no contato.
- **Avançou** (Q10): o card chegou a uma etapa `countsAsAdvance` ou foi ganho (histórico em `pd_deal_stage`); sem card copiado, vale a etapa da AT.
- **Hunter da semana** (Q2): o hunter do ciclo da semana mais bem colocado no ranking do Hunter da Semana (segunda a domingo), ou null.
- **ATs que contam** (B17): toda AT Diagnóstica marcada na semana, inclusive cancelada e no-show (o reagendamento não conta de novo). O peso menor delas fica para a pontuação (A5c).
- **Ritmo** (Q3): ATs marcadas antes de hoje por dia útil já passado, projetado nos dias úteis restantes (hoje conta como restante) e somado ao total; sinal `ok`/`near`/`low` pela projeção (`goalSignal`).

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/metrics/week?weekId=&cycleId=` | Liderança → `{ today, week, pace, sectors, hunters: [{ memberId, name, sector, ats, advanced, share, companies, prospection, touches, lateTouches, onTime, lateToday, severity, replies, positive }], noHunter, hunterOfWeek, advanced: { count, of }, resumptions: { dueThisWeek, overdue }, reconciliation, rates: { byStep, byChannel, byTemplate, unknownOrigin }, conversion: { bySector, byPersona, prospectToAt, positiveToAt, top } }` |

### Hunter da Semana

Fórmula do usuário (2026-12-05), em `lib/outbound/hunter-score.ts`:

```
Pontos = W_M·M + W_R·R + W_A·A + W_P·P      (P limitado a CAP_P quando preenchido)
F      = ((R + K·T_BAR) / (C + K)) / T_BAR   (C = 0 → F = 1)
Nota   = Pontos × F
```

- **Semana:** segunda 00:00 a domingo 23:59, no fuso da org. Cada evento conta na semana em que aconteceu.
- **M:** ATs Diagnósticas com `bookedAt` na semana (C também só conta Diagnósticas).
- **C e R:** reuniões da semana, lidas do log `at_event`.
  - Remarcação antes do horário move a reunião: a semana original perde a AT.
  - Remarcação depois do horário, ou no-show, vira no-show na data original e abre outra reunião na nova data.
  - Cancelada antes do horário sai de C. Cancelada depois do horário é no-show.
  - Reunião sem desfecho fica pendente (fora de C e de R) até o desfecho chegar, salvo quando o card já passou da AT Diagnóstica: aí conta como realizada.
- **A e P:** 1ª entrada do card em Aprofundamento Marcada e em Proposta Agendada (por `pipedrive_stage.funnelStage`).
  - Uma etapa pulada conta no salto.
  - Card ganho conta como tendo passado por todas as etapas.
  - O lead é do hunter da AT ligada ao card. O campo Hunter do card só vale para cards sem AT.
- **Ranking:** Nota desc. Desempate: mais A+P, depois menos no-shows, depois mais M. Hunter sem evento fica de fora.
- **Constantes** em `org_config.hunterScore`; vazio = padrões (W_M 1; W_R 1,2; W_A 2,9; W_P 7,3; K 4; T_BAR 0,82; CAP_P vazio).

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/metrics/hunter-week?date=AAAA-MM-DD` | Liderança. Semana que contém a data (padrão hoje) → `{ week: { monday, sunday }, config, ranking: [{ position, memberId, name, login, M, C, R, noShows, A, P, points, rawRate, smoothedRate, f, score, pending }], pending }` |
| GET | `/api/metrics/hunter-week/config` | Liderança. Constantes atuais |
| PUT | `/api/metrics/hunter-week/config` | LO. Salva o conjunto inteiro `{ wM, wR, wA, wP, k, tBar, capP }` |

### Evolução e Início (A5b)

**Evolução:** as semanas do ciclo que já começaram, com as mesmas definições do painel (semana = `startsOn..endsOn`; ATs Diagnósticas por `bookedAt`).

- Uma data fora das semanas (fim de semana entre elas) não entra em nenhuma.
- **Toques no dia** = toques enviados na semana menos os atrasados, sobre os enviados.
- **Atrasados em aberto no fim da semana:** reconstruído pelos toques planejados até o fim da semana e enviados depois. Toques nunca enviados (abordagem encerrada) não aparecem, então semanas passadas são um piso. A semana aberta soma os atrasados de agora.
- **Positiva → AT** = ATs da semana ligadas a uma abordagem sobre as respostas positivas registradas na semana.

**Meta de empresas** (painel, Evolução, Início): vale para os hunters, e para os ingressantes só no hackathon (B20, B21; o protótipo diz que ela não vale para o ingressante depois). Fora disso, o ingressante tem `prospects: false`, `prospection: null` e `companyTarget: null`, e não entra na média de empresas por hunter.

**Início:** só os números do cabeçalho. As listas vêm das telas (fila, ATs, conciliação, retomadas). O bloco `leadership` só vem para quem lidera.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/metrics/evolution?cycleId=` | Liderança → `{ today, cycle, summary: { ats, perWeek, best, targetMet, closedWithTarget }, weeks: [{ weekId, number, startsOn, endsOn, partial, ats, atTarget, targetMet, companiesPerHunter, companyTarget, touches, onTime, lateOpen, replyRate, positiveToAt, advanced }], hunters: [{ memberId, name, login, ats[], companies[], onTime[] }] }` |
| GET | `/api/metrics/competition?cycleId=` | Liderança (os hunters não veem) → Competição (A5c; decisão do usuário 2026-12-05: a competição é **semanal**, o ciclo é a **soma das Notas semanais**). `{ today, cycle: { id, code, name, kind } \| null, config, weeks: [{ weekId, number, monday, sunday, partial, pending, winner, ranking }], ranking: [{ position, memberId, name, login, score, points, M, C, R, A, P, noShows, weeks, weeksWon }] }`. Cada semana = o ranking Hunter da Semana da segunda a domingo da semana do ciclo, só com os hunters do ciclo (posições renumeradas); semana sem eventos soma 0. Desempate do ciclo igual ao da semana (mais A+P, menos no-shows, mais M). Cada semana traz também `closed: { at, by, config } \| null` e `closable` (passou do domingo e está aberta). Semana **fechada pelo LO** (A5e, decisão do usuário 2026-12-06) mostra o ranking congelado (`week_score`), com os pesos do fechamento; semana aberta é recalculada a cada leitura (pesos novos e desfechos atrasados mudam só as abertas). O Painel (Q2) também usa o vencedor congelado |
| POST | `/api/metrics/competition/weeks/:weekId/close` | LO → congela o ranking da semana (só depois do domingo da semana Hunter da Semana, 409 antes; 409 se já fechada). ATs passadas sem desfecho nesse momento ficam fora de C e R para sempre (`pending` guardado). Registra em `audit_log` (`competition.week.close`) |
| DELETE | `/api/metrics/competition/weeks/:weekId/close` | LO → reabre: apaga a foto e a semana volta a ser recalculada. 409 se não está fechada ou com o ciclo encerrado. `audit_log` (`competition.week.reopen`) |
| GET | `/api/metrics/home` | Qualquer papel → `{ today, week: { number, atTarget, companyTarget, businessDaysLeft, … }, team: { ats, missing }, me: { ats, companies, lateToday, resumptionsDue, sector } \| null, leadership: { hunters, companies, companiesPerHunter, lateTouches, atsWithoutCard, meetings: { past, done, noShows }, reconciliation, nextWeek: { id, number, startsOn, endsOn, atTarget, companyTarget, allocated, toAllocate } \| null } \| null }`. `nextWeek` (checklist do LO, B6c): a semana seguinte do ciclo (null = ainda não criada); `allocated` de `toAllocate` = hunters com meta de empresas que já têm setor nela |

## Export CSV (backup, A5c)

O Google Sheets lê com `IMPORTDATA("https://<app>/api/exports/contatos?token=<SHEET_EXPORT_TOKEN>")`. Sem `token`, a rota exige sessão da liderança (download pelo app). Token errado → 401; variável ausente → 503 dizendo qual. Datas no formato brasileiro (horários em São Paulo), decimais com vírgula.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/exports/contatos` | Uma linha por abordagem (pessoa × ciclo): ciclo, hunter, contato, empresa, setor, subsetor, persona, telefone, LinkedIn, situação, rodada, conexão, início da cadência, a data de envio de cada passo na rodada atual ("pulado" quando pulado), toques atrasados, resposta (tipo, dia, toque), a última AT (situação, reunião), encerramento e importação |
| GET | `/api/exports/ranking?view=ciclo\|semanas&cycleId=` | Competição: `ciclo` (padrão) = soma das Notas por hunter; `semanas` = o ranking de cada semana. Ciclo padrão: o ativo (entre ciclos sai só o cabeçalho, então na planilha fixe o `cycleId`) |

## Testes A/B (A5d + A5e, B15)

Um teste vai da semana inicial à final de um ciclo (não encerrado), com as variantes A e B. Os hunters de cada variante ficam em `experiment_member` (A5e, decisão do usuário 2026-12-06: o teste é montado **antes** da alocação). A variante também vai para a **alocação** do hunter em cada semana do teste (`allocation.experimentVariantId`, o que a fila usa para escolher a mensagem): salvar o teste grava nas alocações que já existem (e tira das outras); uma alocação criada depois recebe a variante. As mensagens de cada variante são `message_template` com `experimentVariantId` (Cadência e mensagens).

**Comparação:** um toque conta para a variante em que o hunter estava na semana do envio (as datas da semana do ciclo, segunda a sexta, como a fila escolhe a mensagem da variante; só toques enviados durante o teste); uma resposta conta para a variante do toque que a originou (`originStep` na mesma rodada; resposta antes do 1º toque fica de fora); uma AT Diagnóstica conta para a variante da resposta positiva que levou a ela. As três taxas são sobre os toques enviados. `smallSample` = menos de 10 ATs no total (a diferença em ATs ainda pode ser acaso; limite provisório, o protótipo não dá número).

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/experiments?cycleId=` | Liderança → `{ today, items: [{ id, name, description, status, conclusion, cycle, startWeek, endWeek, phase: before\|during\|after, weeks, variants: [{ id, label, templates, hunters: [{ memberId, name }], weeksAllocated, sent, replies, positive, ats, replyRate, positiveRate, atRate }], smallSample }] }`. Ciclo padrão: o ativo |
| GET | `/api/experiments/:id` | Liderança → um teste, no mesmo formato |
| POST | `/api/experiments` | LO → `{ name, description?, startWeekId, endWeekId, variants: { A: memberId[], B: memberId[] } }` (201). Semanas do mesmo ciclo e em ordem (400); só hunters/ingressantes do ciclo (400); um hunter em uma variante só (400); hunter já em outro teste do ciclo cujas semanas se cruzam com estas (409). O hunter não precisa estar alocado. Resposta = o teste + `missing: [{ weekNumber, memberId }]` (semanas do hunter ainda sem alocação: recebem a variante quando forem alocadas) |
| PATCH | `/api/experiments/:id` | LO → qualquer campo do POST + `status` (PLANNED, RUNNING, FINISHED) e `conclusion`. Teste encerrado não muda semanas nem hunters (409; reabra antes); com o ciclo encerrado só nome, descrição, status e conclusão mudam. Mudar só as semanas mantém os hunters. `status` é do LO (não muda sozinho); `phase` sai das datas. Mudar os hunters de um teste em andamento muda também a atribuição das semanas passadas (a comparação lê as alocações atuais). `hunters` de cada variante vêm de `experiment_member`; `weeksAllocated` conta as alocações com a variante |
| DELETE | `/api/experiments/:id` | LO → só um teste sem mensagens próprias (409: encerre em vez de excluir); tira a variante das alocações |

## Agenda cruzada (A6)
Horários livres para a AT de um hunter: livre para o hunter **e** para pelo menos 1 CN do ciclo ativo (fora o próprio hunter), nos próximos 10 dias úteis (feriados do cadastro), 8h–18h no fuso da organização, em blocos de 1 hora cheia; horários que já começaram ficam de fora. Cada agenda é lida com o token Google da própria pessoa (escopo `calendar.freebusy` pedido no login, renovado pelo Better Auth). CN que ainda não liberou a agenda (sem login, sem o escopo, acesso revogado, erro do Google) conta como **indisponível** (decisão do usuário, 2026-12-07). Regras puras em `lib/outbound/slots.ts`.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/calendar/availability?memberId=` | Quem tem papel no ciclo (ou admin) vê a sua; quem ainda aguarda papel → 403; a liderança pode passar `memberId` de outro hunter (senão 403). → `{ today, timezone, from, to, hunter: { memberId, name, calendar }, cns: [{ memberId, name, calendar }], days: [{ ymd, slots: [{ start, hour, cns: memberId[] }] }], text }`. `hunter.calendar = false` → `days` vazio (a pessoa precisa entrar de novo para liberar a agenda). `text` = todos os horários no formato do [DIA_SUGERIDO]: "terça (15/12) às 10h ou 14h; quarta (16/12) às 9h" |

