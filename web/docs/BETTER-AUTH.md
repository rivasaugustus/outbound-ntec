# Better Auth

A autenticação usa o Better Auth (`src/auth.ts`) com o adapter Prisma em Postgres (Supabase).

## Como está configurado
- **Só login com Google.** E-mail e senha estão desligados (`emailAndPassword.enabled: false`). Não existem rotas de cadastro, troca de senha ou troca de e-mail.
- **Domínio restrito:** `databaseHooks.user.create.before` bloqueia a criação de usuários fora de `ALLOWED_EMAIL_DOMAIN` (padrão `polijunior.com.br`; ver `src/lib/auth/allowed-domain.ts`). O parâmetro `hd` do Google só sugere a conta e não serve como validação.
- **IDs uuid** (`advanced.database.generateId`): na migração do app antigo, cada usuário mantém o mesmo id que tinha no Supabase Auth.
- **Sessão com papel:** o plugin `customSession` acrescenta `role` à sessão. `blockForbiddenRequests` e `src/proxy.ts` usam esse campo.

## Regras
- O e-mail e a identidade pertencem ao Google. As rotas de usuário só podem alterar o nome (`patchSchema`).
- Para criar usuários, o caminho é o primeiro login com Google. Não crie rotas de cadastro.
- Redirect URI do Google: `{BETTER_AUTH_URL}/api/auth/callback/google`.
