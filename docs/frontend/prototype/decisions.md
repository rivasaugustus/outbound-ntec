---
tipo: decisao
status: proposta do protótipo (a aprovar)
tags: [outbound-ntec, frontend, prototipo]
criado: 2026-11-30
---
# Decisões e mudanças em relação ao brief

## Direção visual
- **Referência:** o layout do ValidTech enviado na conversa (painéis grandes arredondados com cartões aninhados, faixa de passos numerados com borda clara no que é "seu", controle segmentado em pílula, "Ver como" para trocar de papel). Cores, fontes e componentes continuam os do design system do app antigo (seção 9 do brief).
- **UI-UX-Pro-Max:** usado para a direção de estilo e as regras de UX. A busca de design system recomendou *Minimalism & Swiss Style* com densidade de dashboard (dials: variância 4, movimento 3, densidade 8). A paleta e as fontes sugeridas pela skill (Fira, verde) **não** foram usadas, porque a marca NTec já define as suas. Regras da skill aplicadas: desfazer em vez de confirmar nas ações reversíveis, ações em lote com barra de seleção, gauge/bullet com o número e a meta em texto ao lado, contraste 4,5:1, foco visível, reduzir movimento.
- **Raios maiores nos painéis:** 16px nas seções (antes 10), para chegar perto da referência. Cartões, botões e selos mantêm 10/8/4.
- **Nova superfície `--raised` (#262626):** cartão dentro de painel, como na referência.
- **Tema:** escuro é o padrão. O claro existe como opção (ícone de sol no rodapé da sidebar), com a primária escurecida (#2D6CC0) para passar contraste. Recomendo manter o claro como opção, sem investir em paridade até alguém pedir.
- **Marca:** "Outbound NTec" com um símbolo novo de três segmentos e uma seta (a própria trilha da cadência).

## Telas e fluxos
1. **Trilha da cadência como elemento-assinatura.** Uma tira de segmentos (um por passo ativo) aparece no cartão da fila, na tabela de Contatos e no login. Ela substitui os 5 marcadores redondos e lê a quantidade de passos da configuração (não fixa 5).
2. **Envios de hoje**
   - Aba inicial: a primeira com atrasados; senão a primeira com itens.
   - **Mensagem visível sem expandir:** uma linha de prévia do texto já renderizado embaixo do cartão. "Ver mensagem" expande o texto inteiro. Resolve "no app antigo o texto nunca aparecia" sem deixar o cartão alto.
   - Ações secundárias raras (Editar dados, Retomar depois, Sem WhatsApp, Descartar) foram para o menu "…". No cartão ficam só Copiar/Abrir WhatsApp, Marcar como enviado, Ver mensagem e Respondeu.
   - "Completar dados" edita **dentro do cartão** e pede só os campos que a mensagem usa.
   - Marcar enviado mostra "Enviado", o cartão sai em 160ms e o toast tem **Desfazer**.
   - Bloco **"Feitos hoje (14)"** recolhido no fim da fila, com desfazer por linha.
   - Datas passadas e futuras mostram resumo (histórico/previsão) em vez da fila.
   - Lote grande (LinkedIn 1 com milhares): "Mostrar mais 50" + atalho para o lote em Contatos.
3. **Início:** "Meus números da semana" virou a faixa **"Minha semana"** em 6 passos (empresas → conexões → toques → respostas → conversas → ATs), no formato da referência. Os passos com borda clara pedem ação hoje. As ATs da equipe viram **12 vagas** (suas, da equipe, livres), sem ranking.
4. **Conversas:** lista por padrão, **Quadro** opcional (Respondeu → Follow-up → AT marcada). O card só muda de coluna por ação, nada de arrastar. Recomendo começar só com a lista.
5. **Contatos:** a liderança acessa pelo grupo Liderança (a tabela da seção 4 só listava Contatos em Prospecção). Edição só na ficha lateral com **um** botão Salvar, nunca na tabela. Persona curta na tabela ("Operação"), com "sugerida" tracejada.
6. **Retomar depois** fica no menu "…" do cartão (ação separada da resposta, como pede 5.4).
7. **Registrar AT:** a aba "Colar Ficha" mostra o que foi lido e o que **não** veio (por exemplo o tipo), além de dizer se achou a abordagem.
8. **Painel semanal:** a primeira dobra responde "estamos no ritmo?" com um gauge de 12 fatias + "Faltam 3 · 2 dias úteis" + sinal. Ao lado: avanços, retomadas, conciliação e hunter da semana. A ordem segue as 12 perguntas. **Taxa por toque e Destaques usam o ciclo**, com o aviso, porque na semana o volume por passo é pequeno demais. Toda taxa aparece com o volume.
9. **Hunters:** a regra do sinal ficou explícita no rodapé (Na meta = empresas na meta e zero atrasados).
10. **Competição:** pesos atuais num bloco "Como a pontuação é calculada" marcado como provisório; período encerrado mostra Placar oficial e Maturação atual lado a lado.
11. **Testes A/B:** a variante com maior taxa de resposta ganha borda azul; o aviso de amostra pequena traz o total de ATs.
12. **Cadência e mensagens:** duas abas (Passos · Mensagens). Salvar passos pede confirmação, porque vale para as 412 abordagens em andamento. O editor salva "como v4" e tem o histórico de versões.
13. **Personas:** regras em modo **Simples** (palavras) e **Avançado** (regex); o teste de cargo responde enquanto a pessoa digita.
14. **Ciclos:** semanas passadas têm as datas travadas (as metas ainda podem ser corrigidas). Criar um período sobreposto mostra o erro no próprio diálogo.
15. **Alocações:** a célula mostra a variante A/B quando há teste naquela semana.
16. **Pessoas e papéis:** "Entrou mas está sem papel" vira banner no topo, com ação direta; a linha fica destacada.

## Textos
- Usar "Marcar como enviado" e "Enviado" (sem ✓ no texto; o ícone já mostra).
- "Toques de WhatsApp de Marina pulados. Não contam como pendentes."
- "Atrasados primeiro, depois pela data prevista." no topo da fila.
- Datas de exemplo seguem o calendário do brief (S08 = segunda 24/11 a sexta 28/11; "hoje" = quinta 27/11). No calendário de 2026, 24/11 cai numa terça, então as datas reais vão vir do backend.

## Fora do protótipo
- Os campos de data usam o `<input type=date>` nativo; no app real, um date picker em pt-BR (DD/MM).
- O conteúdo por papel é de exemplo: os números do hunter são os da Ana mesmo quando "Ver como" é a Júlia.
