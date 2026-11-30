---
tipo: referencia
status: proposta do protótipo
tags: [outbound-ntec, frontend, componentes]
criado: 2026-11-30
---
# Componentes · Outbound NTec

Classes de referência em `app/app.css`; helpers em `app/ui.js`. No app real, tudo sobre shadcn/ui (Radix). Cada linha diz onde aparece no protótipo.

## Base
| Componente | Variações | Onde |
|---|---|---|
| **Botão** (`.btn`) | `primary` (azul, texto preto) · `secondary` · `ghost` · `danger` (só no diálogo de confirmação) · `danger-ghost` · `wa` (Abrir WhatsApp) · `done` ("Enviado ✓"); tamanhos `sm` 30px · padrão 36px · `lg` 44px · `icon` | todas |
| **Selo de canal** (`chBadge`) | LinkedIn · WhatsApp · Ligação; sempre com ícone + nome do passo ("LinkedIn 2") | fila, contatos, modelos, painel |
| **Selo de situação** (`statusBadge`, pílula) | Aguardando início (contorno) · Em cadência · Em conversa · AT marcada · Concluído · Descartado · Marcada · Realizada · No-show · Remarcada · Cancelada | contatos, ATs |
| **Selo de pendência** (`flagBadge`) | sem empresa · sem cargo · sem telefone (âmbar + ícone) | fila, contatos |
| **Selo de persona** (`personaBadge`) | confirmada (contorno) · **sugerida** (tracejado âmbar + "· sugerida") | fila, contatos, conversas |
| **Selo de prazo** | Atrasado · previsto DD/MM · Rodada 2 · Retomar hoje · Retomar: atrasada N dias · Na fila de conciliação · parcial | fila, ATs, painel |
| **Código de modelo** (`.code`) | mono; tooltip com a origem ("cadência do setor"/"modelo padrão") | fila, modelos, cadência |
| **Avatar** (`av`) | 28px · 36px (`lg`) · pilha | tabelas de liderança, A/B |
| **Input / Select / Textarea** | padrão 36px · `input-sm` 30px · busca com ícone · estado inválido | formulários |
| **Controle segmentado** (`.seg`) | pílula; item ativo elevado | Hoje/‹ ›, Lista/Quadro, S08/Ciclo, Simples/Avançado |
| **Abas** (`.tab`) | sublinhadas; ponto do canal + contador; contador vermelho quando há atrasados | Envios de hoje, Registrar AT, Cadência |
| **Toast** | sucesso · erro · **com Desfazer** (6s) | marcar enviado, descartar, sem WhatsApp, conciliar |
| **Diálogo** | padrão 520px · `wide` 760px | resposta, AT, criar teste |
| **Diálogo de confirmação** (`confirmDialog`) | simples · com palavra digitada (EXCLUIR, código do ciclo) | encerrar ciclo, excluir setor, desativar pessoa |
| **Painel lateral** (drawer 520px) | ficha do contato · detalhe da AT · ficha do hunter | contatos, ATs, hunters |
| **Banner** | aviso (âmbar) · info (azul) · erro (vermelho); ação à direita | sem alocação, dados faltando, A/B amostra pequena |
| **Estados** | vazio (tracejado) · **celebração** (verde) · carregando (skeleton + "Carregando…") · erro ("Tentar de novo") | todas, via "Estado" |
| **Zona de perigo** | borda vermelha no fim da tela | Ciclos e semanas |

## Produto
| Componente | Variações | Onde |
|---|---|---|
| **Trilha da cadência** (`track`) **novo** | um segmento por passo ativo: enviado (cheio na cor do canal) · próximo (contorno) · atrasado (contorno vermelho) · pulado (hachurado) · pendente; "R2" para rodada; tamanho normal e `lg` | cartão da fila, contatos, login |
| **Cartão da fila** (`.qcard`) | normal · atrasado (borda vermelha) · com dados faltando (faixa âmbar + "Completar dados") · editando dados inline · mensagem expandida · saindo (animação) · retomada | Envios de hoje |
| **Barra de progresso do dia** | "14 de 23 envios feitos" + selos de atrasados e dados faltando | Envios de hoje |
| **Vagas da meta** (`.slots`) **novo** | sua AT (azul cheio) · da equipe (azul 34%) · livre (tracejado); sem ranking | Início |
| **Faixa de passos** (`.guide`) **novo, da referência** | passo numerado; borda clara = pede ação hoje; rodapé com número | Início ("Minha semana") |
| **Medidor de meta** (`meter` + `signal`) | Na meta (verde, ✓) · Perto (âmbar, −) · Abaixo (vermelho, !) — sempre ícone + palavra | Empresas, Painel, Hunters |
| **Gauge de ATs** **novo** | semicírculo com uma fatia por AT da meta + número no centro | Painel semanal |
| **Cartão de KPI** | normal · `lead` (métrica-guia, azul) · `alert` (vermelho) · faixa de 5 (`.kpi-strip`) | ATs, Painel, Importar |
| **Barra horizontal** (`hbar`) | uma métrica por gráfico, valor + volume à direita | Painel (setores), Competição |
| **Linha de alerta** | severidade de largura fixa (Alta/Média/Baixa) + nome + número | Painel (atrasados) |
| **Tabela densa** | cabeçalho fixo, ordenação, linha clicável, seleção com barra de lote ("Selecionar todos os 147 do filtro"), paginação de 50 | Contatos, ATs, Empresas |
| **Linha do tempo** | ícone por evento (conexão, toque, resposta, retomada, follow-up, AT, Pipedrive) | ficha do contato, detalhe da AT, versões |
| **Prévia de mensagem** (`.msg-preview`) | texto cru com variáveis destacadas · renderizado com valores destacados · variável faltando em âmbar | fila, Modelos, Cadência |
| **Matriz de mensagens** | célula própria · herdada · falta texto | Cadência e mensagens |
| **Quadro (kanban)** | Respondeu → Follow-up → AT marcada; muda só por ação | Conversas (opcional) |
| **Celebração** | AT marcada · fila do dia terminada (confete, respeita reduzir movimento) | ATs, Envios de hoje |
| **Seletor de ciclo/semana** | somente leitura (hunter) · abre diálogo (liderança) | sidebar |

## Só do protótipo (não implementar)
- Barra flutuante "Protótipo · Ver como · Estado".
- Links "Ver estado: padrão · carregando · erro" no login.
