# Evolução (Painel)

- Brief: seção 6 (complemento pedido na revisão) · Rota: `#evolucao` · Visto como: Gabriel Lima (LO)
- Protótipo: [prototipo.html](prototipo.html) (export autocontido, abre offline com dois cliques, já nesta tela e no perfil certo) · online: https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ#evolucao

## O que a tela mostra
- **Equipe:** colunas de ATs por semana com a meta da equipe em degrau (o título diz o achado: "meta batida em 1 de 7 semanas fechadas") + 6 gráficos pequenos, um por métrica: empresas por hunter (vs. meta N), % de toques no dia, atrasados, taxa de resposta, positiva → AT, ATs que avançaram.
- Cada gráfico tem o valor atual e a variação contra a semana anterior (verde se melhorou, vermelho se piorou, mesmo quando "subir" é ruim, como em atrasados).
- S08 marcada como parcial (\*), com o último trecho apagado e o ponto vazado.
- Hover e teclado (setas) mostram a semana com o volume ("12 de 210 toques"). "Ver tabela" traz todos os números.
- **Por hunter:** um gráfico por hunter na mesma escala, para % no dia, empresas ou ATs, com o achado no título.
- Regras do skill de dataviz: uma métrica por gráfico, um eixo, linha de 2px, colunas ≤ 24px com ponta arredondada, sem pizza, rótulo só no fim e no máximo.

## Capturas
### Evolucao equipe
![evolucao-equipe.png](evolucao-equipe.png)

### Por hunter
![por-hunter.png](por-hunter.png)

### Tooltip
![tooltip.png](tooltip.png)

