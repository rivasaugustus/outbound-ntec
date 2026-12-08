# Como fazer um fork do Outbound

Guia para outro núcleo (ou outra empresa júnior) rodar a sua própria cópia do app. "Multi-tenant" aqui quer dizer **um fork por organização**, com banco, login e Pipedrive próprios: não há várias organizações no mesmo banco.

Tempo estimado: uma tarde para subir o app vazio; o resto (setores, mensagens, pessoas) é feito pelas telas.

## 1. O que você precisa

| Serviço | Para quê | Obrigatório |
|---|---|---|
| GitHub | o fork do repositório; CI em PRs para `dev`/`main` | sim |
| Supabase (Postgres) | o banco. Dois projetos: um de **dev/teste** e o de **produção** | sim |
| Google Cloud | login com Google (OAuth), restrito ao domínio da sua organização | sim |
| Vercel | hospedagem (Root Directory = `web`) e o cron diário | sim |
| Pipedrive | espelho dos cards, avanço de etapa, ATs pelo webhook | só se você usa Pipedrive |
| Skill `criar-card` (claude.ai) | registra as ATs no app a partir da Ficha de AT | opcional |
| Google Sheets | backup em CSV via `IMPORTDATA` | opcional |
| Resend | e-mail | opcional (hoje não é usado por nenhuma tela) |

## 2. Fork e ambiente local

```bash
git clone <seu fork>
pnpm install
cp web/.env.example web/.env   # preencha conforme a seção 3
```

Regras do repositório: uma branch `feat/<fatia>` saindo de `dev`, PR para `dev`. O hook de commit roda o lint e o de push roda o typecheck.

## 3. Variáveis de ambiente

Todas estão comentadas em [`web/.env.example`](../web/.env.example). Cadastre as mesmas na Vercel (Production e Preview).

| Variável | Valor |
|---|---|
| `DATABASE_URL` | Supabase → Connection string → **Transaction pooler** (porta 6543) + `?pgbouncer=true` |
| `DIRECT_URL` | conexão **direta** (porta 5432); usada por `prisma migrate` e pelo seed |
| `GOOGLE_ID`, `GOOGLE_SECRET` | OAuth client do Google Cloud (seção 4) |
| `ALLOWED_EMAIL_DOMAIN` | o domínio de e-mail da organização (ex.: `polijunior.com.br`). Só ele entra |
| `ADMIN_EMAILS` | e-mails (separados por vírgula) que viram admin no primeiro login, para criar o primeiro ciclo e dar os papéis |
| `BETTER_AUTH_URL` | URL pública do app (local: `http://localhost:3000`) |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `ATS_INGEST_TOKEN` | token da skill `criar-card` (`openssl rand -base64 32`). Sem ele `POST /api/public/ats` responde 503 |
| `PIPEDRIVE_API_TOKEN` | token da API do Pipedrive (Preferências pessoais → API) |
| `PIPEDRIVE_WEBHOOK_USER`, `PIPEDRIVE_WEBHOOK_PASSWORD` | Basic auth do webhook (os mesmos no cadastro do webhook no Pipedrive) |
| `PIPEDRIVE_AT_AUTO_SINCE` | `AAAA-MM-DD`: liga o registro automático das ATs pelo Pipedrive para cards criados a partir dessa data; vazio = desligado |
| `CRON_SECRET` | a Vercel envia `Authorization: Bearer <CRON_SECRET>` no cron |
| `SHEET_EXPORT_TOKEN` | token dos links de CSV para o Google Sheets |
| `RESEND_API_KEY`, `EMAIL_FROM` | opcionais |

## 4. Login com Google

1. Google Cloud → APIs e serviços → Credenciais → **ID do cliente OAuth** (aplicativo da Web).
2. URI de redirecionamento autorizado: `{BETTER_AUTH_URL}/api/auth/callback/google` (um para local, um para produção, um para o domínio de preview se quiser testar lá).
3. Tela de consentimento: tipo **Interno** se a organização usa Google Workspace (só contas do domínio).
4. A foto de cada pessoa no app é a da conta Google, atualizada a cada login. Sem foto, o app mostra as iniciais.
5. **Agenda cruzada:** ative a **Google Calendar API** no projeto e acrescente o escopo `https://www.googleapis.com/auth/calendar.freebusy` na tela de consentimento. Cada pessoa autoriza no próprio login; quem ainda não autorizou conta como indisponível nos horários livres.

O domínio é conferido no servidor ao criar o usuário (`ALLOWED_EMAIL_DOMAIN`); o parâmetro `hd` na tela do Google é só uma sugestão.

## 5. Banco: migrations, seed e configuração da organização

```bash
pnpm --filter web exec prisma migrate deploy   # cria as tabelas e as regras de integridade
pnpm --filter web exec prisma db seed          # configuração inicial (abaixo)
```

Fora do Supabase (um Postgres local, por exemplo), crie antes os papéis que a migration de integridade usa nos `GRANT`s:

```sql
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
```

As regras de integridade que o Prisma não expressa (checks, exclusões, gatilhos) estão na migration `20261129000100_integrity` e documentadas em [`docs/data-model/integrity.sql`](data-model/integrity.sql). Um `prisma migrate diff` futuro vai tentar removê-las: isso é esperado, não aplique essa parte.

### O seed

Troque os valores de [`web/prisma/seed/ntec.ts`](../web/prisma/seed/ntec.ts) pelos seus **antes** de rodar:

| Bloco | O que é |
|---|---|
| `orgConfig` | nome da organização, fuso, domínio (referência), dias de bloqueio de empresa (padrão 90), funil e etiqueta do Pipedrive, chaves dos campos customizados do Pipedrive (hunter, canal de entrada e a opção "Outbound", porte, cargo, resultados das atividades) |
| `cadenceSteps` | os toques da cadência (canal e dias úteis depois do anterior) |
| `personas` | personas e as regras (regex sobre o cargo sem acento) que sugerem a persona |
| `pipedriveStages` | as etapas do funil que o app acompanha (id da etapa, se conta como avanço, prazo-alvo) |
| `holidays` | feriados (o app pula nos dias úteis da cadência) |

**Rode o seed uma vez, no banco vazio.** Ele é idempotente, mas sobrescreve o que estiver nele: refaz as regras de persona e regrava o `org_config`. Depois de o app estar em uso, mude essas coisas pelas telas (Cadência e mensagens, Personas), pela API (`POST /api/holidays` para feriados, sem tela ainda) ou com uma migration de dados em SQL, nunca rodando o seed de novo no banco real.

Os pesos do Hunter da Semana começam nos padrões de `lib/outbound/hunter-score.ts` (calibrados com o histórico do NTec); o LO pode trocar em Competição → "Editar pesos".

## 6. Vercel

- Importe o fork. **Root Directory = `web`**.
- Cadastre as variáveis da seção 3.
- O cron de [`web/vercel.json`](../web/vercel.json) (`/api/public/pipedrive/sincronizar`, todo dia às 9h UTC) já vem configurado; ele precisa de `CRON_SECRET`.
- Use o banco de **dev** nos previews, para que os testes não criem dados reais.

## 7. Pipedrive (se usar)

1. Preencha no seed o funil (`pipedrivePipelineId`), a etiqueta (`pipedriveLabelId`), as chaves dos campos (`pipedriveFieldKeys`) e as etapas (`pipedriveStages`). O app considera "card de outbound" o que está nesse funil, com essa etiqueta e com o Canal de Entrada "Outbound".
2. Cadastre os webhooks no Pipedrive, um por objeto (`deal`, `activity` e `note`), passo a passo:
   1. Entre com um usuário que **vê todos os cards** do funil com a etiqueta do núcleo (de preferência um admin). O Pipedrive só manda o evento de um card que o dono do webhook pode abrir.
   2. Abra Configurações → (Ferramentas e apps) → Webhooks → **Criar novo webhook**.
   3. Objeto do evento: `deal`; ação: `*` (todas). URL: `{BETTER_AUTH_URL}/api/public/pipedrive/webhook`. Usuário e senha HTTP: os valores de `PIPEDRIVE_WEBHOOK_USER` e `PIPEDRIVE_WEBHOOK_PASSWORD`. Versão 2.0.
   4. Repita com o objeto `activity` e depois com o objeto `note`. A ação precisa ser `*`: um webhook só de `change` não avisa a criação do card nem da task da AT.
   5. Teste: mova um card e confira, na tela Conciliação → "Pipedrive · ATs", que "Último webhook" virou "agora".
3. O cron diário completa o que o webhook perder (o plano Hobby da Vercel só aceita cron diário).
4. **ATs pelo Pipedrive (plano 003):** com `PIPEDRIVE_AT_AUTO_SINCE` preenchida, todo card de outbound (funil + etiqueta + Canal de Entrada = Outbound), aberto e na etapa "AT Diag. Agendada", vira AT sozinho, com os dados que a skill mandaria. O CN é a pessoa cujo "ID do usuário no Pipedrive" (Pessoas e papéis) é o dono do card. Cadastre esse ID de cada CN.
5. **Reprocessar um card:** na tela Conciliação → "Pipedrive · ATs", digite o número (ou cole o link) do card em "Reprocessar card", ou use o botão da linha. "Rodar agora" faz a conferência do cron na hora (até 60 cards). Nada disso escreve no Pipedrive, e repetir não duplica.

Os contratos estão em [`web/docs/API.md`](../web/docs/API.md) (seção das rotas públicas).

## 8. Skill `criar-card` (opcional)

Com `PIPEDRIVE_AT_AUTO_SINCE` ligada, a skill não precisa mais chamar o app: o card que ela cria no Pipedrive vira AT sozinho (seção 7). Se ela conseguir chamar, também funciona, sem duplicar. A skill registra cada AT no app chamando `POST /api/public/ats` com `Authorization: Bearer <ATS_INGEST_TOKEN>` (ações `marcar`, `remarcar` e `conferir`; contrato em `web/docs/API.md` e `lib/outbound/ats-skill.ts`). Num fork, faça uma cópia da skill apontando para a URL e o token do seu app. As ATs entram por ela ou pelo Pipedrive (seção 7): o app não tem botão "Registrar AT".

## 9. Backup em planilha (opcional)

No Google Sheets: `=IMPORTDATA("{BETTER_AUTH_URL}/api/exports/contatos?token=<SHEET_EXPORT_TOKEN>")`, e o mesmo com `/api/exports/ranking`.

## 10. Primeiro acesso

1. Quem está em `ADMIN_EMAILS` faz login e vira admin.
2. Em **Ciclos e semanas**, crie o primeiro ciclo e as semanas (metas de empresas e de ATs).
3. Em **Pessoas e papéis**, cadastre as pessoas (podem ser cadastradas antes do primeiro login) e dê os papéis: Hunter, Ingressante, CN, LO, GC. Um ciclo só pode ser ativado com um GC ativo nele.
4. Ative o ciclo. A partir daí valem os papéis do ciclo ativo; quem entrar sem papel vê "Aguardando acesso" até o GC liberar.
5. O LO configura **Setores e portes** (com a dor de cada setor, usada nas mensagens), **Cadência e mensagens**, **Personas**, **Bloqueios** e as **Alocações** da semana.
6. Os hunters importam as conexões do LinkedIn em **Importar conexões** e trabalham em **Envios de hoje**.

## 11. Marca

| O quê | Onde |
|---|---|
| Nome e descrição da aba | `web/src/app/layout.tsx` (`metadata`) |
| Ícone da aba | `web/src/app/favicon.ico` |
| Tela de login (nome e subtítulo) | `web/src/app/(frontend)/(auth)/login/page.tsx` |
| Prefixo "NTec · …" dos cabeçalhos | `web/src/components/app/shell/PageHeader.tsx` e os `sub=` das páginas (Início, Envios, Evolução) |
| Mascote | `web/public/assets/mascote*.png` e `web/src/components/app/Mascot.tsx` (aparece no menu lateral, no login e em Aguardando) |
| Cor de destaque | `--color-ntec*` em `web/src/app/globals.css` (o nome do token pode ficar; troque os valores) |
| Domínio padrão de e-mail | `DEFAULT_ALLOWED_EMAIL_DOMAIN` em `web/src/lib/auth/allowed-domain.ts` (a env `ALLOWED_EMAIL_DOMAIN` vale sobre ele) |

Para achar o resto: `grep -rn "NTec\|Poli Júnior" web/src`.

## 12. Conferência antes de usar de verdade

- [ ] `prisma migrate status` limpo no banco de produção.
- [ ] Login funciona com uma conta do domínio e é recusado com outra.
- [ ] O primeiro admin criou o ciclo, deu os papéis e ativou o ciclo.
- [ ] (Pipedrive) Um card de teste aparece no app depois do webhook ou do cron.
- [ ] (Skill) `conferir` responde 200 com o token, 401 sem ele.
- [ ] Os CSVs abrem no Google Sheets.
