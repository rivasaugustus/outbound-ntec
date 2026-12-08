# Better Auth

A autenticação usa o Better Auth (`src/auth.ts`) com o adapter Prisma em Postgres (Supabase).

## Como está configurado
- **Só login com Google.** E-mail e senha estão desligados (`emailAndPassword.enabled: false`). Não existem rotas de cadastro, troca de senha ou troca de e-mail.
- **Domínio restrito:** `databaseHooks.user.create.before` bloqueia a criação de usuários fora de `ALLOWED_EMAIL_DOMAIN` (padrão `polijunior.com.br`; ver `src/lib/auth/allowed-domain.ts`). O parâmetro `hd` do Google só sugere a conta e não serve como validação.
- **Agenda (A6):** o Google pede também o escopo `https://www.googleapis.com/auth/calendar.freebusy`, com `accessType: "offline"` para receber um refresh token. Os tokens ficam criptografados no banco (`account.encryptOAuthTokens`; tokens antigos em texto puro continuam legíveis). O servidor lê o token de qualquer pessoa com `auth.api.getAccessToken({ body: { accountId, userId } })` **sem** headers (com headers, vale a sessão de quem chama). O Better Auth não atualiza `account.scope` no login, então não use essa coluna para saber se a pessoa liberou a agenda: a resposta do Google é que diz (`services/calendar`).
- **IDs uuid** (`advanced.database.generateId`): na migração do app antigo, cada usuário mantém o mesmo id que tinha no Supabase Auth.
- **Sessão com acesso:** o plugin `customSession` acrescenta `access` à sessão: `memberId`, `isAdmin`, `cycleId` e `roles`, que são os papéis no **ciclo ativo** (`src/app/(backend)/services/auth/access.ts`).
- **Pessoas:** o domínio usa `member` (pessoa da equipe), e não `user` (login). No primeiro login, o hook `databaseHooks.user.create.after` liga o `user` ao `member` com o mesmo e-mail, ou cria um `member` sem papéis. Quem está em `ADMIN_EMAILS` vira `isAdmin`.
- **Papéis** (`src/lib/auth/access.ts`):
  - `LEADERSHIP` = CN, LO e GC: vê tudo do ciclo;
  - `CONFIGURATORS` = LO: configura;
  - `PEOPLE_ADMINS` = GC e LO: administram pessoas e papéis (liberam quem entrou);
  - `PROSPECTORS` = HUNTER e INGRESSANTE.
  `hasAnyRole(access, grupo)` é a checagem única: admin passa em tudo e "sem grupo" significa que basta estar logado.

## Regras
- O e-mail e a identidade pertencem ao Google. As rotas de usuário só podem alterar o nome (`patchSchema`).
- Para criar usuários, o caminho é o primeiro login com Google. Não crie rotas de cadastro.
- Redirect URI do Google: `{BETTER_AUTH_URL}/api/auth/callback/google`.
