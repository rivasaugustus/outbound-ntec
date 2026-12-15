# Plan 003: "This page couldn't load" em Envios e Contatos

## Context
Hunters às vezes caem na tela padrão de erro do Next em `/envios` e `/contatos` ("This page couldn't load / Reload to try again, or go back.").

O que já se sabe (diagnóstico de 2026-12-14):
- No Next 16.4.6, o texto "Reload to try again, or go back." só aparece quando o erro **não tem `digest`**, ou seja, é uma **exceção no navegador**, não no servidor. Um erro de servidor (banco, sessão no `layout.tsx`) mostraria "A server error occurred" e um digest. Ver `next/dist/client/components/builtin/global-error.js`.
- O app não tem nenhum `error.tsx` nem `global-error.tsx`. Qualquer exceção de render cai no fallback do Next e derruba a página inteira, e **o erro não é registrado em lugar nenhum** (não há Sentry, log nem `window.onerror`).
- Erros de API não causam isso: `useSWR` + `ErrorState` já tratam essas falhas. Uma leitura do código das duas páginas (page, cards, dialogs, `ContactDrawer`, helpers) não achou nenhum acesso a nulo que quebre sempre.
- O que as duas páginas têm em comum: ficam **abertas por horas**, revalidam via SWR no foco da aba e compartilham o `ContactDrawer`.

Hipóteses, da mais para a menos provável:
- **H1. Version skew depois de deploy.** A aba roda o JS do deploy antigo. Ao revalidar no foco, o SWR recebe o JSON da API nova, com outro formato, e o componente antigo quebra ao ler um campo. Ou um chunk lazy (dialog/drawer) do build antigo some e dá `ChunkLoadError`. Os merges em `dev`/`main` são frequentes.
- **H2. Mutação do DOM por extensão do navegador** (tradutor, Grammarly, LanguageTool, gerenciador de senha). Gera `NotFoundError: removeChild/insertBefore` quando listas mudam, como cards saindo da fila ou toasts.
- **H3. Bug real de dado.** Algum registro com formato inesperado quebra um componente, por exemplo no `ContactDrawer` ou na timeline.

Decisão: **primeiro medir, depois corrigir**. Não corrigir no escuro.

## Checkpoint rule
`pnpm --filter web lint:check`, `pnpm --filter web exec tsc --noEmit` e `pnpm --filter web test` passam a cada passo.

## Phase 1: Capturar o erro (instrumentação)
- [x] **P1.1** `src/app/(frontend)/(user-protected)/error.tsx` (client): fallback dentro do shell (o menu continua), com "Tentar de novo" (`reset()`) e "Recarregar". Mostra `error.message` só em dev. Componente < 200 linhas, no padrão do `ErrorState`.
- [x] **P1.2** `src/app/global-error.tsx`: fallback mínimo para erros no root layout, com o mesmo report.
- [x] **P1.3** Endpoint `POST /api/client-errors` (route → service → schema, Zod com limites de tamanho e rate limit simples por usuário). Grava `message`, `name`, `stack` (truncado), `digest`, `url`, `userAgent`, `buildId` (`NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`) e `memberId`. Destino: `console.error` estruturado, que aparece nos Runtime Logs da Vercel. Tabela só se o log não bastar. Teste de integração. Sem rate limit por enquanto: o cliente faz dedupe de 1 min.
- [x] **P1.4** `reportClientError()` em `src/lib/`, chamado pelos boundaries e por `window.onerror`/`unhandledrejection` (num client component do shell). Usa `navigator.sendBeacon`, com dedupe por mensagem a cada 1 min.
- [ ] **P1.5** Deploy e coleta de 3 a 5 dias. Classificar os erros recebidos em H1, H2, H3 ou outro, e registrar no STATE.

## Phase 2: Corrigir pela causa (escopo final decidido com os dados da Phase 1)
- [ ] **P2.1 (H1, skew)** Ativar **Skew Protection** no projeto da Vercel (Settings › Advanced) e conferir se cobre os `fetch` para `/api`. Se não cobrir: `api-client` manda o header `x-build-id`, e o servidor responde `409 { error: { message: "nova versão" } }` quando o header for diferente. O cliente faz `location.reload()` uma vez. No boundary, `ChunkLoadError` também vira reload automático, uma vez por sessão (flag em `sessionStorage`).
- [ ] **P2.2 (H2, DOM externo)** Se os stacks forem `removeChild`/`insertBefore`, envolver textos dinâmicos dos cards e toasts em `<span>` (padrão conhecido contra o tradutor do Chrome) e avaliar `translate="no"` no `<html>`. Documentar para os hunters quais extensões causam o problema.
- [x] **P2.3 (H3, bug de dado)** _(15/12: `RangeError: Invalid time value` nos diálogos com `today` vazio, corrigido; reabrir se aparecer outro stack nosso)_ Para cada stack apontando código nosso: reproduzir com o dado, corrigir e adicionar um teste (unit do helper ou integration do endpoint que gerou o formato).
- [x] **P2.5** (adiantado em 14/12, por causa do bloqueio) Boundary por card na Fila e no Quadro (`BrokenCard`), boundary na fila inteira e na tabela de Contatos, e `try/catch` na sugestão da agenda (`useManualFields`). Assim, um lead com problema não derruba a página.
- [x] **P2.4** Boundary local no `ContactDrawer` (compartilhado pelas duas páginas): se a ficha quebrar, cai só o drawer, não a página.

## Phase 3: Fechamento
- [ ] **P3.1** E2E (Playwright): forçar um erro de render em `/envios` (rota de teste ou mock) e conferir que aparece o fallback do app, não o do Next, e que o report é enviado.
- [ ] **P3.2** Atualizar `web/docs/FRONTEND.md` (boundaries e report de erro) e `web/docs/API.md` (`/api/client-errors`). Adicionar a request no Bruno.

## Verification
- Nenhum hunter vê mais a tela padrão do Next. No pior caso, vê o fallback do app com o menu.
- 7 dias seguidos sem erros novos de H1/H3 nos logs de `/api/client-errors`.
- Cada erro restante tem uma causa classificada no STATE.
