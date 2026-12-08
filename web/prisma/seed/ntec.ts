// Configuração padrão do NTec (Poli Júnior). Um fork troca este arquivo pelos seus valores.
// Fonte: app antigo siteProspec-o (src/lib/personas.ts, cadencia.ts, pipedrive.ts, espelhoPipedrive.ts,
// tasksHunter.ts e a migration de feriados). Setores e textos de mensagem vêm pela migração de dados (ETL).

export const orgConfig = {
  orgName: "NTec - Poli Júnior",
  timezone: "America/Sao_Paulo",
  allowedEmailDomain: "polijunior.com.br",
  companyBlockDays: 90,
  pipedrivePipelineId: 6, // funil "Vendas (CN)"
  pipedriveLabelId: 34, // etiqueta NTec
  pipedriveFieldKeys: {
    hunter: "2e9e1edaa8c01d43869bc9e949a5873ba2163ca4",
    entryChannel: "97d0502cc2b489986844a93b374656e5acf179e1",
    entryChannelOutboundOption: 28,
    companySize: "0b2be49fb7615b170878d944a7cb05f6ec8f9e27",
    personJobTitle: "54dfa4cb1118103bebc367d6e0ae574df374d478",
    // plan 003 (ATs from Pipedrive): Suborigem → skill channel (outbound options only) and Setor da Empresa
    suborigem: "4fd6987bdbb61585b82d4fe99ed0cf6cbb2b2218",
    suborigemChannels: { 191: "linkedin", 39: "email", 37: "whatsapp", 610: "coldcall", 36: "instagram" },
    companySector: "6ea1ea74da5fbb8cb6a8dd741a96a9bc8b4e379f",
    // "Resultado" (outcome) options of the activities: Concluído, Reagendado, Não compareceu, Cancelado
    activityOutcomes: { done: 663, rescheduled: 664, noShow: 665, canceled: 666 },
  },
};

// Toque 1 sai no dia do início da cadência; os demais, 1 dia útil depois do anterior (offsets antigos 0,1,2,3,4).
export const cadenceSteps = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0 },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1 },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1 },
  { step: 4, label: "WhatsApp 2", channel: "WHATSAPP", offsetBusinessDays: 1 },
  { step: 5, label: "LinkedIn 3", channel: "LINKEDIN", offsetBusinessDays: 1 },
] as const;

// Palavra inteira sobre o texto sem acento e minúsculo (mesma borda do app antigo).
const word = (alternatives: string) => `(?<![a-z0-9])(${alternatives})(?![a-z0-9])`;

export const personas = [
  {
    code: "owner_tecnologia", label: "Owner da Tecnologia", sort: 4, isDefault: false,
    // "desenvolvimento de negócios/comercial" não é tecnologia ("business development" já não casa)
    rules: [
      word("cio|cto|ti|sistemas|tecnologia|tech lead|arquitet(o|a|os|as)|desenvolvimento(?! de negocios| comercial)"),
    ],
    priority: 10,
  },
  {
    code: "patrocinador_executivo", label: "Patrocinador Executivo", sort: 3, isDefault: false,
    // "product owner" e "process owner" não são patrocinador
    rules: [
      word("ceo|coo|cfo|presidente(s)?|vice-presidente(s)?|vp|diretor(a|es|as)?|soci(o|a|os|as)|fundador(a|es|as)?|cofundador(a|es|as)?|(?<!product |process )owner(s)?"),
    ],
    priority: 20,
  },
  {
    code: "owner_operacao", label: "Owner da Operação", sort: 2, isDefault: true,
    rules: [
      word("gerente(s)?|head(s)?|gestor(a|es|as)?|encarregad(o|a|os|as)"),
      // coordenador só é operação quando o texto cita a área operacional
      "^(?=.*(operac|logistic|producao|engenharia|manutencao)).*" + word("coordenador(a|es|as)?"),
    ],
    priority: 30,
  },
  {
    code: "owner_processo", label: "Owner do Processo", sort: 1, isDefault: false,
    rules: [word("analista(s)?|assistente(s)?|especialista(s)?|supervisor(a|es|as)?|lider(es)?|coordenador(a|es|as)?")],
    priority: 40,
  },
];

export const pipedriveStages = [
  { stageId: 108, name: "AT Diag. Agendada", sort: 1, funnelStage: "AT_DIAGNOSTICO_MARCADA", countsAsAdvance: false, targetDays: 7 },
  { stageId: 31, name: "AT Diag. Realizada", sort: 2, funnelStage: "AT_DIAGNOSTICO_REALIZADA", countsAsAdvance: false, targetDays: 7 },
  { stageId: 33, name: "AT Aprof. Marcada", sort: 3, funnelStage: "AT_APROFUNDAMENTO_MARCADA", countsAsAdvance: true, targetDays: 10 },
  { stageId: 34, name: "Proposta Agendada", sort: 4, funnelStage: "PROPOSTA_AGENDADA", countsAsAdvance: true, targetDays: 7 },
  // depois de Proposta: chegar aqui também implica ter avançado (B18)
  { stageId: 35, name: "Negociação", sort: 5, funnelStage: "NEGOCIACAO", countsAsAdvance: true, targetDays: 4 },
  { stageId: 36, name: "Aprov. Verbal (Contrato)", sort: 6, funnelStage: "APROVACAO_VERBAL", countsAsAdvance: true, targetDays: 5 },
] as const;

export const holidays: [string, string][] = [
  ["2026-01-01", "Confraternização Universal"], ["2026-01-25", "Aniversário de São Paulo"],
  ["2026-02-16", "Carnaval"], ["2026-02-17", "Carnaval"], ["2026-04-03", "Sexta-feira Santa"],
  ["2026-04-21", "Tiradentes"], ["2026-05-01", "Dia do Trabalho"], ["2026-06-04", "Corpus Christi"],
  ["2026-07-09", "Revolução Constitucionalista"], ["2026-09-07", "Independência"],
  ["2026-10-12", "Nossa Senhora Aparecida"], ["2026-11-02", "Finados"],
  ["2026-11-15", "Proclamação da República"], ["2026-11-20", "Dia da Consciência Negra"], ["2026-12-25", "Natal"],
  ["2027-01-01", "Confraternização Universal"], ["2027-01-25", "Aniversário de São Paulo"],
  ["2027-02-08", "Carnaval"], ["2027-02-09", "Carnaval"], ["2027-03-26", "Sexta-feira Santa"],
  ["2027-04-21", "Tiradentes"], ["2027-05-01", "Dia do Trabalho"], ["2027-05-27", "Corpus Christi"],
  ["2027-07-09", "Revolução Constitucionalista"], ["2027-09-07", "Independência"],
  ["2027-10-12", "Nossa Senhora Aparecida"], ["2027-11-02", "Finados"],
  ["2027-11-15", "Proclamação da República"], ["2027-11-20", "Dia da Consciência Negra"], ["2027-12-25", "Natal"],
];
