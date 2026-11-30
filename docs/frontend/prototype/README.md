---
tipo: entrega
status: protótipo v1 (a revisar)
tags: [outbound-ntec, frontend, prototipo]
criado: 2026-11-30
---
# Protótipo · Outbound NTec

- **Protótipo navegável:** https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ (privado; compartilhe pelo menu Share da página).
- **Código do protótipo:** `app/` (HTML + CSS + JS sem build). Para abrir localmente, sirva a pasta: `npx serve docs/frontend/prototype/app` e abra `/#envios`.
- **Como navegar:** a barra flutuante "Protótipo" no rodapé troca a pessoa (**Ver como**: hunter, ingressante, CN + LO, CN, GC, sem papel, deslogado) e o **Estado** da tela (normal, vazio, carregando, erro e os estados próprios de cada tela). Cada tela tem uma rota: `#envios`, `#inicio`, `#painel`…

## Entregáveis (seção 10 do brief)
1. **Protótipo de cada tela:** o link acima + uma pasta por tela com as capturas (2x) e um README curto.
2. **Tokens finais:** [tokens.md](tokens.md).
3. **Componentes e variações:** [components.md](components.md).
4. **Decisões e mudanças:** [decisions.md](decisions.md).
5. **Ordem de prioridade:** abaixo.

## Telas
| # | Tela | Rota | Pasta | Quem vê |
|---|---|---|---|---|
| 1 | Envios de hoje | `#envios` | [envios-de-hoje/](envios-de-hoje/) | Hunter, Ingressante |
| 2 | Início | `#inicio` | [inicio/](inicio/) | Hunter, Ingressante |
| 3 | Importar conexões | `#importar` | [importar/](importar/) | Hunter, Ingressante |
| 4 | Empresas | `#empresas` | [empresas/](empresas/) | Hunter, Ingressante |
| 5 | Contatos (+ ficha) | `#contatos` | [contatos/](contatos/) | Hunter (os próprios), liderança (todos) |
| 6 | Conversas | `#conversas` | [conversas/](conversas/) | Hunter, Ingressante |
| 7 | ATs (+ registrar, detalhe) | `#ats` | [ats/](ats/) | Todos |
| 8 | Painel semanal | `#painel` | [painel-semanal/](painel-semanal/) | CN, LO, GC |
| 9 | Hunters | `#hunters` | [hunters/](hunters/) | CN, LO, GC |
| 10 | Conciliação de ATs | `#conciliacao` | [conciliacao/](conciliacao/) | CN, LO, GC |
| 11 | Competição | `#competicao` | [competicao/](competicao/) | CN, LO, GC |
| 12 | Testes A/B | `#testes-ab` | [testes-ab/](testes-ab/) | LO cria; liderança vê |
| 13 | Modelos de mensagem | `#modelos` | [modelos/](modelos/) | Todos |
| 14 | Ciclos e semanas | `#ciclos` | [ciclos-e-semanas/](ciclos-e-semanas/) | LO |
| 15 | Alocações | `#alocacoes` | [alocacoes/](alocacoes/) | LO |
| 16 | Cadência e mensagens | `#cadencia` | [cadencia-e-mensagens/](cadencia-e-mensagens/) | LO |
| 17 | Personas | `#personas` | [personas/](personas/) | LO |
| 18 | Setores e portes | `#setores` | [setores-e-portes/](setores-e-portes/) | LO |
| 19 | Bloqueios de empresa | `#bloqueios` | [bloqueios/](bloqueios/) | LO |
| 20 | Pessoas e papéis | `#pessoas` | [pessoas-e-papeis/](pessoas-e-papeis/) | GC |
| 21 | Login e Aguardando acesso | — | [login/](login/) | Todos |

## Ordem de prioridade para implementar
Igual à da seção 0, com dois ajustes:
1. **Shell + Login/Aguardando + componentes base** primeiro (sidebar por papel, seletor de ciclo, selos, trilha da cadência, tabela, diálogo, toast com Desfazer). Todas as telas dependem deles.
2. Envios de hoje → Início → Importar → Empresas → Contatos (com a ficha) → **Conversas** → ATs (com Registrar AT) → Painel semanal → configurações do LO → Pessoas e papéis.
3. **Conversas sobe** para logo depois de Contatos: o diálogo "Registrar resposta" (Envios de hoje) manda o contato para lá, então sem Conversas a resposta positiva não tem para onde ir.
4. Hunters, Conciliação, Competição, Testes A/B e Modelos vêm depois do Painel, nessa ordem.
