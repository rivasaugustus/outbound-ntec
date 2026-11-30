---
tipo: entrega
status: protótipo v2.2 (a revisar)
tags: [outbound-ntec, frontend, prototipo]
criado: 2026-11-30
---
# Protótipo · Outbound NTec (v2.2)

- **Protótipo navegável:** https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ (privado; compartilhe pelo menu Share da página).
- **Código:** `app/` (HTML + CSS + JS, sem build). Para abrir localmente: `npx serve docs/frontend/prototype/app` e abra `/#inicio`.
- **Referência visual:** ValidTech (NTec). **Skill:** UI-UX-Pro-Max, instalada no projeto em `.claude/skills/ui-ux-pro-max`.
- **Como navegar:**
  - **Ver como** (abaixo das abas) troca o perfil: Hunter, Ingressante, CN, LO, GC, sem papel e deslogado. Cada papel tem o próprio Início.
  - A barra **Protótipo** no rodapé muda o **estado da tela**: vazio, carregando, erro e os estados próprios de cada tela.

## Estrutura da pasta
```
docs/frontend/prototype/
├── README.md            este índice
├── tokens.md            tokens finais
├── components.md        componentes e variações
├── decisions.md         decisões e mudanças em relação ao brief
├── exportar.py          regenera os prototipo.html a partir de app/
├── app/                 código-fonte do protótipo (index.html, app.css, ui.js, data.js, screens/, assets/)
└── <tela>/              uma pasta por tela
    ├── README.md        o que a tela mostra, rota, perfil, link
    ├── prototipo.html   export HTML autocontido, aberto nesta tela
    └── *.png            capturas 2x (tela, estados, diálogos)
```

## Entregáveis (seção 10 do brief)
1. **Protótipo de cada tela:** `<tela>/prototipo.html` (export HTML) + o link do artifact + as capturas na mesma pasta.
2. **Tokens finais:** [tokens.md](tokens.md).
3. **Componentes e variações:** [components.md](components.md).
4. **Decisões e mudanças:** [decisions.md](decisions.md).
5. **Ordem de prioridade:** abaixo.

## Navegação (barra de ícones → abas)
| Seção | Abas (rotas) | Quem vê | Pasta |
|---|---|---|---|
| Início | `#inicio` (um por papel) | todos | [inicio/](inicio/) |
| Envios de hoje | Fila · Quadro (`#envios`) | Hunter, Ingressante | [envios-de-hoje/](envios-de-hoje/) |
| Conversas | Lista · Quadro (`#conversas`) | Hunter, Ingressante | [conversas/](conversas/) |
| Contatos e empresas | Contatos `#contatos` · Empresas `#empresas` · Importar `#importar` | Hunter (todas); liderança (Contatos) | [contatos/](contatos/) · [empresas/](empresas/) · [importar/](importar/) |
| ATs | ATs `#ats` · Conciliação `#conciliacao` | todos; Conciliação só liderança | [ats/](ats/) · [conciliacao/](conciliacao/) |
| Painel | Semana `#painel` · **Evolução** `#evolucao` · Hunters `#hunters` · Competição `#competicao` · Testes A/B `#testes-ab` | CN, LO, GC | [painel-semanal/](painel-semanal/) · [evolucao/](evolucao/) · [hunters/](hunters/) · [competicao/](competicao/) · [testes-ab/](testes-ab/) |
| Modelos de mensagem | `#modelos` | todos | [modelos/](modelos/) |
| Configuração | Ciclos · Alocações · Cadência · Personas · Setores · Bloqueios | LO | [ciclos-e-semanas/](ciclos-e-semanas/) · [alocacoes/](alocacoes/) · [cadencia-e-mensagens/](cadencia-e-mensagens/) · [personas/](personas/) · [setores-e-portes/](setores-e-portes/) · [bloqueios/](bloqueios/) |
| Pessoas e papéis | `#pessoas` | GC | [pessoas-e-papeis/](pessoas-e-papeis/) |
| Login e Aguardando acesso | — | — | [login/](login/) |

## Ordem de prioridade para implementar
1. **Shell e base:**
   - barra de ícones por papel, cabeçalho (título, números, abas, CTA) e login/aguardando;
   - componentes base: selos, trilha da cadência, painel, quadro, tabela, diálogo, toast com Desfazer.
2. **Envios de hoje:** a Fila primeiro, o Quadro depois.
3. **Início do hunter** (guia + Minha semana).
4. Importar → Empresas → Contatos (com a ficha).
5. **Conversas.** Sobe na ordem porque a resposta positiva vai para lá.
6. ATs (Registrar AT) → Conciliação.
7. **Início da liderança** (agenda do CN, números do LO, acessos do GC) → Painel semanal → **Evolução** → Hunters.
8. Configuração do LO → Pessoas e papéis.
9. Competição, Testes A/B e Modelos.
