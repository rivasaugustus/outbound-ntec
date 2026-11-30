/* Sample data (fictional), from prototype-brief.md section 8.
   Dates follow the brief's calendar: S08 = Mon 24/11 to Fri 28/11; "today" is Thursday 27/11. */
window.D = (() => {
  const people = {
    ana:    { id:'ana',    name:'Ana Ribeiro',   short:'Ana',    email:'ana.ribeiro@polijunior.com.br',   login:'ana.ribeiro',   roles:['Hunter'], color:'#8AB8F2', consultor:'consultora' },
    bruno:  { id:'bruno',  name:'Bruno Tavares', short:'Bruno',  email:'bruno.tavares@polijunior.com.br', login:'bruno.tavares', roles:['Hunter'], color:'#03DAC6', consultor:'consultor' },
    carla:  { id:'carla',  name:'Carla Nunes',   short:'Carla',  email:'carla.nunes@polijunior.com.br',   login:'carla.nunes',   roles:['Hunter'], color:'#FFB74D', consultor:'consultora' },
    diego:  { id:'diego',  name:'Diego Matos',   short:'Diego',  email:'diego.matos@polijunior.com.br',   login:'diego.matos',   roles:['Hunter'], color:'#A5D6A7', consultor:'consultor' },
    elisa:  { id:'elisa',  name:'Elisa Prado',   short:'Elisa',  email:'elisa.prado@polijunior.com.br',   login:'elisa.prado',   roles:['Hunter'], color:'#C9A8F5', consultor:'consultora' },
    felipe: { id:'felipe', name:'Felipe Souza',  short:'Felipe', email:'felipe.souza@polijunior.com.br',  login:'felipe.souza',  roles:['Hunter'], color:'#E08A99', consultor:'consultor' },
    gabriel:{ id:'gabriel',name:'Gabriel Lima',  short:'Gabriel',email:'gabriel.lima@polijunior.com.br',  login:'gabriel.lima',  roles:['CN','LO'], color:'#DEDEDE', consultor:'consultor' },
    helena: { id:'helena', name:'Helena Costa',  short:'Helena', email:'helena.costa@polijunior.com.br',  login:'helena.costa',  roles:['CN'], color:'#B5D3F7', consultor:'consultora' },
    igor:   { id:'igor',   name:'Igor Mendes',   short:'Igor',   email:'igor.mendes@polijunior.com.br',   login:'igor.mendes',   roles:['GC'], color:'#FFCC80', consultor:'consultor' },
    julia:  { id:'julia',  name:'Júlia Alves',   short:'Júlia',  email:'julia.alves@polijunior.com.br',   login:'julia.alves',   roles:['Ingressante'], color:'#B9E0BA', consultor:'consultora' },
    rafaela:{ id:'rafaela',name:'Rafaela Pinto', short:'Rafaela',email:'rafaela.pinto@polijunior.com.br', login:'rafaela.pinto', roles:[], color:'#8F8F8F', consultor:'consultora' },
  };
  const hunters = ['ana','bruno','carla','diego','elisa','felipe'];

  const cycle = { code:'26.2', type:'Ciclo', status:'Ativo', start:'06/10', end:'19/12' };
  const cycles = [
    { code:'26.2', type:'Ciclo', status:'Ativo', start:'06/10/2026', end:'19/12/2026', weeks:11 },
    { code:'Hacka 26.2', type:'Hackathon', status:'Encerrado', start:'15/09/2026', end:'03/10/2026', weeks:3 },
    { code:'26.1', type:'Ciclo', status:'Encerrado', start:'04/05/2026', end:'14/08/2026', weeks:14 },
    { code:'27.0', type:'Ciclo', status:'Planejado', start:'02/02/2027', end:'08/05/2027', weeks:14 },
  ];
  const weeks = [
    ['S01','06–10/10',6,8],['S02','13–17/10',8,10],['S03','20–24/10',8,10],['S04','27–31/10',10,12],
    ['S05','03–07/11',10,12],['S06','10–14/11',10,12],['S07','17–21/11',10,12],['S08','24–28/11',10,12],
    ['S09','01–05/12',10,12],['S10','08–12/12',8,10],['S11','15–19/12',6,6],
  ].map(([n,d,emp,ats],i)=>({ n, dates:d, meeting: d.split('–')[0]+'/'+d.split('/')[1], empGoal:emp, atGoal:ats, current:n==='S08', past:i<7 }));
  const week = weeks[7];
  const today = { iso:'2025-11-27', short:'27/11', long:'Quinta-feira, 27 de novembro', businessDaysLeft:2 };

  const sectors = [
    { id:'saude', name:'Saúde', active:true, companies:14, subs:[{id:'hosp',name:'Hospitais',companies:9},{id:'clin',name:'Clínicas',companies:5}] },
    { id:'varejo', name:'Varejo', active:true, companies:11, subs:[{id:'super',name:'Supermercados',companies:7},{id:'moda',name:'Moda',companies:4}] },
    { id:'ind', name:'Indústria', active:true, companies:16, subs:[{id:'alim',name:'Alimentos',companies:10},{id:'quim',name:'Química',companies:6}] },
    { id:'log', name:'Logística', active:true, companies:8, subs:[] },
    { id:'edu', name:'Educação', active:true, companies:6, subs:[] },
    { id:'agro', name:'Agronegócio', active:false, companies:0, subs:[] },
  ];
  const sizes = ['1–10','11–50','51–200','201–500','501–1000','1000+'];
  const pains = {
    'Saúde':'integração entre prontuário, agenda e faturamento',
    'Varejo':'controle de estoque e ruptura entre lojas',
    'Indústria':'rastreabilidade da produção e apontamentos manuais',
    'Logística':'visibilidade da frota e das entregas em tempo real',
    'Educação':'matrículas, comunicação com famílias e processos da secretaria',
  };

  const companies = [
    { id:'c1', name:'Hospital Santa Aurora', art:'o', sector:'Saúde', sub:'Hospitais', size:'501–1000', week:'S08', hunter:'ana', contacts:4, cadenceOk:true },
    { id:'c2', name:'Rede Bom Preço', art:'a', sector:'Varejo', sub:'Supermercados', size:'1000+', week:'S08', hunter:'ana', contacts:3, cadenceOk:true },
    { id:'c3', name:'Química Paulista', art:'a', sector:'Indústria', sub:'Química', size:'201–500', week:'S08', hunter:'ana', contacts:2, cadenceOk:false },
    { id:'c4', name:'TransVale Logística', art:'a', sector:'Logística', sub:'', size:'51–200', week:'S07', hunter:'ana', contacts:3, cadenceOk:true },
    { id:'c5', name:'Colégio Horizonte', art:'o', sector:'Educação', sub:'', size:'51–200', week:'S07', hunter:'ana', contacts:2, cadenceOk:true },
    { id:'c6', name:'Grupo Ferraz Alimentos', art:'o', sector:'Indústria', sub:'Alimentos', size:'501–1000', week:'S08', hunter:'ana', contacts:0, cadenceOk:true },
    { id:'c7', name:'Clínica Vida Plena', art:'a', sector:'Saúde', sub:'Clínicas', size:'11–50', week:'S08', hunter:'ana', contacts:2, cadenceOk:true },
    { id:'c8', name:'Mercadão Leste', art:'o', sector:'Varejo', sub:'Supermercados', size:'201–500', week:'S08', hunter:'ana', contacts:1, cadenceOk:true },
    { id:'c9', name:'Laticínios Serra Azul', art:'a', sector:'Indústria', sub:'Alimentos', size:'201–500', week:'S08', hunter:'ana', contacts:2, cadenceOk:true },
    { id:'c10', name:'Hospital São Lucas do Vale', art:'o', sector:'Saúde', sub:'Hospitais', size:'201–500', week:'S08', hunter:'ana', contacts:1, cadenceOk:true },
    { id:'c11', name:'Moda Íris', art:'a', sector:'Varejo', sub:'Moda', size:'51–200', week:'S07', hunter:'ana', contacts:2, cadenceOk:true },
    { id:'c12', name:'Escola Nova Era', art:'a', sector:'Educação', sub:'', size:'11–50', week:'S07', hunter:'ana', contacts:1, cadenceOk:true },
  ];

  const steps = [
    { id:'li1', name:'LinkedIn 1', ch:'li', code:'IN01', gap:0, active:true },
    { id:'wa1', name:'WhatsApp 1', ch:'wa', code:'WT01', gap:2, active:true },
    { id:'li2', name:'LinkedIn 2', ch:'li', code:'IN02', gap:3, active:true },
    { id:'wa2', name:'WhatsApp 2', ch:'wa', code:'WT02', gap:2, active:true },
    { id:'li3', name:'LinkedIn 3', ch:'li', code:'IN03', gap:4, active:true },
    { id:'call1', name:'Ligação 1', ch:'call', code:'CL01', gap:2, active:false },
  ];
  const channels = { li:{name:'LinkedIn', icon:'linkedin'}, wa:{name:'WhatsApp', icon:'message-circle'}, call:{name:'Ligação', icon:'phone'} };

  const templates = {
    IN01:`Olá, [FIRST NAME]! Tudo bem?
[RAPPORT]
Vi que você atua como [CARGO] [NA_EMPRESA] e imaginei que parte dos desafios do time esteja relacionada a [DOR_DO_SETOR].
Sou [NOME], [CONSULTOR] da Poli Júnior (empresa júnior da Escola Politécnica da USP). No Núcleo de Tecnologia desenvolvemos sistemas, plataformas e aplicações sob medida. Faz sentido trocarmos uma ideia rápida?`,
    WT01:`[SAUDACAO], [FIRST NAME]! Tudo bem? Sou [NOME], [CONSULTOR] de negócios da Poli Júnior. Te mandei uma mensagem no LinkedIn: olhando [A_EMPRESA], identificamos sinergias com projetos que fizemos em [DOR_DO_SETOR]. Podemos agendar uma conversa rápida na [DIA_SUGERIDO]?`,
    IN02:`[FIRST NAME], passando para retomar minha mensagem anterior. Recentemente ajudamos uma empresa do mesmo setor [NA_EMPRESA] a reduzir retrabalho em [DOR_DO_SETOR]. Topa uma conversa de 20 minutos?`,
    WT02:`[SAUDACAO], [FIRST NAME]! Consegue me dar um retorno sobre a conversa? Tenho horário na [DIA_SUGERIDO] e acho que vale a pena para [A_EMPRESA].`,
    IN03:`[FIRST NAME], esta é minha última mensagem por aqui. Se em algum momento [DOR_DO_SETOR] virar prioridade [NA_EMPRESA], fico à disposição. Abraço, [NOME].`,
  };
  const templateOrigin = { IN01:'cadência do setor', WT01:'modelo padrão', IN02:'cadência do setor', WT02:'modelo padrão', IN03:'modelo padrão' };
  const variables = ['[FIRST NAME]','[EMPRESA]','[NA_EMPRESA]','[A_EMPRESA]','[CARGO]','[DOR_DO_SETOR]','[NOME]','[CONSULTOR]','[SAUDACAO]','[DIA_SUGERIDO]','[RAPPORT]'];

  const personas = [
    { id:'proc', name:'Owner do Processo', short:'Processo', desc:'Quem executa ou coordena o processo no dia a dia (analistas, coordenadores).', isDefault:false },
    { id:'oper', name:'Owner da Operação', short:'Operação', desc:'Responde pela operação da área (gerentes de operações, supervisores).', isDefault:true },
    { id:'exec', name:'Patrocinador Executivo', short:'Executivo', desc:'Decide e aprova investimento (CEO, diretores, sócios).', isDefault:false },
    { id:'tech', name:'Owner da Tecnologia', short:'Tecnologia', desc:'Responde por sistemas e dados (TI, CTO, gerente de sistemas).', isDefault:false },
  ];
  const personaRules = [
    { prio:1, pattern:'\\b(ceo|diretor(a)? (geral|executiv[oa])|s[óo]ci[oa]|fundador(a)?|presidente)\\b', persona:'Patrocinador Executivo' },
    { prio:2, pattern:'\\b(ti|tecnologia|cto|sistemas|dados|infraestrutura)\\b', persona:'Owner da Tecnologia' },
    { prio:3, pattern:'\\b(analista|coordenador(a)?|especialista).*(processo|qualidade|melhoria)', persona:'Owner do Processo' },
    { prio:4, pattern:'\\b(gerente|supervisor(a)?|head).*(opera[çc][õo]es|log[íi]stica|produ[çc][ãa]o)', persona:'Owner da Operação' },
  ];

  /* Queue contacts for Ana today. stepIdx = pending step; trail = state of each step */
  const queue = [
    { id:'q1', name:'Marina Coelho', first:'Marina', cargo:'Gerente de Operações', company:'c1', persona:'Owner da Operação', personaOk:true, phone:'(11) 98765-1020', step:'wa1', planned:'26/11', late:true, round:1, trail:['sent','late'] },
    { id:'q2', name:'Vinícius Prado', first:'Vinícius', cargo:'Coordenador de Logística', company:'c8', persona:'Owner da Operação', personaOk:true, phone:'(11) 97444-2310', step:'li2', planned:'25/11', late:true, round:1, trail:['sent','sent','late'] },
    { id:'q3', name:'Beatriz Lopes', first:'Beatriz', cargo:'Diretora Administrativa', company:'c10', persona:'Patrocinador Executivo', personaOk:true, phone:'(19) 99812-5521', step:'li3', planned:'24/11', late:true, round:1, trail:['sent','skip','sent','skip','late'] },
    { id:'q4', name:'Rafael Duarte', first:'Rafael', cargo:'Diretor de TI', company:'c2', persona:'Owner da Tecnologia', personaOk:true, phone:'(11) 99120-4433', step:'li2', planned:'27/11', late:false, round:1, trail:['sent','sent','next'] },
    { id:'q5', name:'Patrícia Gomes', first:'Patrícia', cargo:'Analista de Processos', company:'c3', persona:'Owner do Processo', personaOk:true, phone:'', step:'li1', planned:'27/11', late:false, round:1, trail:['next'] },
    { id:'q6', name:'Thiago Rocha', first:'Thiago', cargo:'', company:null, headline:'Consultor independente', persona:'Owner da Operação', personaOk:false, phone:'(11) 91234-0099', step:'li1', planned:'27/11', late:false, round:1, trail:['next'] },
    { id:'q7', name:'Otávio Reis', first:'Otávio', cargo:'', company:'c9', persona:'Owner da Operação', personaOk:false, phone:'(35) 99777-1200', step:'li1', planned:'27/11', late:false, round:1, trail:['next'] },
    { id:'q8', name:'Camila Freitas', first:'Camila', cargo:'Supervisora de Produção', company:'c9', persona:'Owner da Operação', personaOk:true, phone:'(35) 99888-4410', step:'wa1', planned:'27/11', late:false, round:2, trail:['sent','next'] },
    { id:'q9', name:'Henrique Batista', first:'Henrique', cargo:'Gerente de TI', company:'c7', persona:'Owner da Tecnologia', personaOk:true, phone:'(11) 98222-7788', step:'wa2', planned:'27/11', late:false, round:1, trail:['sent','sent','sent','next'] },
  ];
  const doneToday = 14;
  const retomadas = [
    { id:'r1', name:'Sofia Martins', first:'Sofia', cargo:'Coordenadora Pedagógica', company:'c5', persona:'Owner do Processo', personaOk:false, due:'27/11', lateDays:0, reason:'Pediu para falar depois das férias.', lastStep:'WhatsApp 1' },
    { id:'r2', name:'Renato Alves', first:'Renato', cargo:'Gerente de Loja', company:'c11', persona:'Owner da Operação', personaOk:true, due:'24/11', lateDays:3, reason:'Orçamento de 2026 fecha no fim de novembro.', lastStep:'LinkedIn 2' },
  ];

  const conversations = [
    { id:'v1', name:'Lucas Ferreira', cargo:'CEO', company:'c4', persona:'Patrocinador Executivo', daysAgo:2, via:'WhatsApp 1', followup:{ title:'Mandar horários para AT', date:'28/11', when:'amanhã', done:false }, stage:'followup' },
    { id:'v2', name:'Juliana Prates', cargo:'Gerente de Operações', company:'c1', persona:'Owner da Operação', daysAgo:5, via:'LinkedIn 2', followup:{ title:'Confirmar se o diretor participa', date:'25/11', when:'atrasado 2 dias', done:false, late:true }, stage:'followup' },
    { id:'v3', name:'Marcos Vieira', cargo:'Diretor Industrial', company:'c9', persona:'Patrocinador Executivo', daysAgo:1, via:'LinkedIn 1', followup:{ title:'Ligar para alinhar a pauta', date:'27/11', when:'hoje', done:false }, stage:'followup' },
    { id:'v4', name:'Paula Andrade', cargo:'Coordenadora de Qualidade', company:'c7', persona:'Owner do Processo', daysAgo:0, via:'WhatsApp 2', followup:null, stage:'respondeu' },
    { id:'v5', name:'André Saraiva', cargo:'Head de Logística', company:'c2', persona:'Owner da Operação', daysAgo:6, via:'LinkedIn 2', followup:{ title:'AT marcada para 02/12', date:'26/11', when:'feito', done:true }, stage:'at' },
  ];

  const contactStatus = ['Aguardando início','Em cadência','Em conversa','AT marcada','Concluído','Descartado'];
  const contacts = [
    { name:'Marina Coelho', company:'c1', cargo:'Gerente de Operações', persona:'Owner da Operação', personaOk:true, trail:['sent','late','','',''], next:'26/11 · atrasado', status:'Em cadência', resp:'', connected:'18/11', imported:'S07', flags:[] },
    { name:'Rafael Duarte', company:'c2', cargo:'Diretor de TI', persona:'Owner da Tecnologia', personaOk:true, trail:['sent','sent','next','',''], next:'27/11 · hoje', status:'Em cadência', resp:'', connected:'14/11', imported:'S07', flags:[] },
    { name:'Patrícia Gomes', company:'c3', cargo:'Analista de Processos', persona:'Owner do Processo', personaOk:true, trail:['next','','','',''], next:'27/11 · hoje', status:'Aguardando início', resp:'', connected:'25/11', imported:'S08', flags:['sem telefone'] },
    { name:'Lucas Ferreira', company:'c4', cargo:'CEO', persona:'Patrocinador Executivo', personaOk:true, trail:['sent','sent','','',''], next:'—', status:'Em conversa', resp:'Positiva', connected:'10/11', imported:'S06', flags:[] },
    { name:'Sofia Martins', company:'c5', cargo:'Coordenadora Pedagógica', persona:'Owner do Processo', personaOk:false, trail:['sent','sent','','',''], next:'Retomar 27/11', status:'Em cadência', resp:'', connected:'05/11', imported:'S05', flags:[], retomada:true },
    { name:'Thiago Rocha', company:null, cargo:'', persona:'Owner da Operação', personaOk:false, trail:['next','','','',''], next:'27/11 · hoje', status:'Aguardando início', resp:'', connected:'26/11', imported:'S08', flags:['sem empresa','sem cargo'] },
    { name:'Beatriz Lopes', company:'c10', cargo:'Diretora Administrativa', persona:'Patrocinador Executivo', personaOk:true, trail:['sent','skip','sent','skip','late'], next:'24/11 · atrasado', status:'Em cadência', resp:'', connected:'03/11', imported:'S05', flags:[] },
    { name:'André Saraiva', company:'c2', cargo:'Head de Logística', persona:'Owner da Operação', personaOk:true, trail:['sent','sent','sent','',''], next:'—', status:'AT marcada', resp:'Positiva', connected:'31/10', imported:'S04', flags:[] },
    { name:'Camila Freitas', company:'c9', cargo:'Supervisora de Produção', persona:'Owner da Operação', personaOk:true, trail:['sent','next','','',''], next:'27/11 · hoje', status:'Em cadência', resp:'', connected:'20/10', imported:'S03', flags:[], round:2 },
    { name:'Fernanda Luz', company:'c11', cargo:'Gerente de E-commerce', persona:'Owner da Tecnologia', personaOk:true, trail:['sent','sent','sent','sent','sent'], next:'—', status:'Concluído', resp:'Negativa', connected:'21/10', imported:'S03', flags:[] },
    { name:'Gustavo Pires', company:'c8', cargo:'Comprador', persona:'Owner do Processo', personaOk:false, trail:['sent','','','',''], next:'—', status:'Descartado', resp:'', connected:'12/11', imported:'S06', flags:['sem telefone'] },
    { name:'Henrique Batista', company:'c7', cargo:'Gerente de TI', persona:'Owner da Tecnologia', personaOk:true, trail:['sent','sent','sent','next',''], next:'27/11 · hoje', status:'Em cadência', resp:'', connected:'06/11', imported:'S06', flags:[] },
  ];
  const contactTotal = 147;

  const ats = [
    { id:'a1', reg:'24/11', meet:'26/11 14:00', was:null, prospect:'André Saraiva', company:'Rede Bom Preço', hunter:'ana', cn:'gabriel', status:'Realizada', type:'Diagnóstico', pd:'AT Aprofundamento Marcada', pdCard:true, channel:'LinkedIn' },
    { id:'a2', reg:'24/11', meet:'25/11 10:00', was:null, prospect:'Luiza Campos', company:'Clínica Bem Viver', hunter:'bruno', cn:'helena', status:'Realizada', type:'Diagnóstico', pd:'AT Diagnóstico Realizada', pdCard:true, channel:'WhatsApp' },
    { id:'a3', reg:'25/11', meet:'26/11 16:00', was:null, prospect:'Rogério Tanaka', company:'Metalúrgica Tanaka', hunter:'carla', cn:'gabriel', status:'No-show', type:'Diagnóstico', pd:'AT Diagnóstico Agendada', pdCard:true, channel:'LinkedIn' },
    { id:'a4', reg:'25/11', meet:'01/12 11:00', was:'25/11', prospect:'Cláudia Neves', company:'Supermercados Ideal', hunter:'diego', cn:'helena', status:'Remarcada', type:'Diagnóstico', pd:'AT Diagnóstico Agendada', pdCard:true, channel:'WhatsApp' },
    { id:'a5', reg:'25/11', meet:'27/11 15:00', was:null, prospect:'Sérgio Mota', company:'Mota Transportes', hunter:'elisa', cn:'gabriel', status:'Cancelada', type:'Diagnóstico', pd:'—', pdCard:false, channel:'LinkedIn' },
    { id:'a6', reg:'26/11', meet:'28/11 09:30', was:null, prospect:'Lucas Ferreira', company:'TransVale Logística', hunter:'ana', cn:'helena', status:'Marcada', type:'Diagnóstico', pd:'AT Diagnóstico Agendada', pdCard:true, channel:'WhatsApp' },
    { id:'a7', reg:'26/11', meet:'02/12 14:00', was:null, prospect:'Tatiane Rocha', company:'Colégio Saber', hunter:'felipe', cn:'gabriel', status:'Marcada', type:'Diagnóstico', pd:'AT Diagnóstico Agendada', pdCard:true, channel:'LinkedIn' },
    { id:'a8', reg:'27/11', meet:'03/12 10:00', was:null, prospect:'Eduardo Faria', company:'Faria Alimentos', hunter:'bruno', cn:'helena', status:'Marcada', type:'Diagnóstico', pd:'—', pdCard:false, channel:'LinkedIn' },
    { id:'a9', reg:'27/11', meet:'04/12 15:30', was:null, prospect:'Pedro Antunes', company:'Mercado Central', hunter:null, cn:'gabriel', status:'Marcada', type:'Diagnóstico', pd:'—', pdCard:false, channel:'WhatsApp', reconcile:true },
  ];
  const atHistory = [
    { what:'AT marcada', when:'25/11 18:42', who:'Diego Matos', icon:'calendar-check', tone:'ok', note:'via Ficha de AT' },
    { what:'Remarcada', when:'25/11 08:10', who:'Diego Matos', icon:'calendar-clock', tone:'warn', note:'era 25/11 10:00 → 01/12 11:00' },
    { what:'Card criado no Pipedrive', when:'25/11 19:05', who:'Pipedrive', icon:'link', tone:'', note:'AT Diagnóstico Agendada' },
  ];
  const reconcile = [
    { id:'k1', name:'Pedro Antunes', company:'Mercado Central', hunter:null, date:'27/11', src:'skill', suggestions:[
      { contact:'Pedro Antunes Filho', company:'Mercadão Central Ltda', hunter:'carla', sim:92, last:'LinkedIn 2 em 21/11' },
      { contact:'Pedro A. Souza', company:'Mercado Centro-Oeste', hunter:'felipe', sim:61, last:'WhatsApp 1 em 14/11' },
    ]},
    { id:'k2', name:'Regina Paiva', company:'Clínica Sorriso Pleno', hunter:'elisa', date:'26/11', src:'skill', suggestions:[
      { contact:'Regina Paiva', company:'Clínica Odonto Sorriso', hunter:'elisa', sim:78, last:'LinkedIn 1 em 18/11' },
    ]},
  ];

  /* Leadership metrics for S08 (partial week) */
  const huntersWeek = [
    { id:'ana',    sector:'Saúde',     emp:8,  touchesDone:14, touchesPlan:23, onTime:91, late:3, resp:6, pos:3, ats:2, adv:1 },
    { id:'bruno',  sector:'Saúde',     emp:10, touchesDone:21, touchesPlan:21, onTime:100, late:0, resp:5, pos:2, ats:2, adv:0 },
    { id:'carla',  sector:'Indústria', emp:11, touchesDone:16, touchesPlan:18, onTime:94, late:1, resp:4, pos:2, ats:1, adv:0 },
    { id:'diego',  sector:'Varejo',    emp:7,  touchesDone:9,  touchesPlan:20, onTime:62, late:7, resp:2, pos:1, ats:1, adv:0 },
    { id:'elisa',  sector:'Logística', emp:10, touchesDone:17, touchesPlan:19, onTime:89, late:2, resp:3, pos:1, ats:1, adv:0 },
    { id:'felipe', sector:'Educação',  emp:5,  touchesDone:6,  touchesPlan:15, onTime:55, late:5, resp:1, pos:1, ats:1, adv:0 },
  ];
  const sectorAts = [ ['Varejo',3,27],['Indústria',2,31],['Logística',2,19],['Saúde',1,38],['Educação',1,13] ];
  const stepRates = [
    { step:'LinkedIn 1', ch:'li', resp:18, base:150, pos:9 },
    { step:'WhatsApp 1', ch:'wa', resp:14, base:88, pos:8 },
    { step:'LinkedIn 2', ch:'li', resp:7, base:96, pos:3 },
    { step:'WhatsApp 2', ch:'wa', resp:6, base:61, pos:2 },
    { step:'LinkedIn 3', ch:'li', resp:2, base:44, pos:0 },
  ];
  const conversion = {
    sector:[ ['Varejo',3,3,27],['Indústria',2,2,31],['Logística',2,2,19],['Saúde',1,2,38],['Educação',1,1,13] ],
    persona:[ ['Patrocinador Executivo',3,3,24],['Owner da Operação',3,4,52],['Owner do Processo',2,2,27],['Owner da Tecnologia',1,1,25] ],
  };
  const highlights = [
    { label:'Melhor modelo', value:'WT01', detail:'15,9% de resposta (14 de 88)' },
    { label:'Melhor persona', value:'Patrocinador Executivo', detail:'4,2% prospect → AT (3 de 71)' },
    { label:'Melhor porte', value:'201–500', detail:'3,8% prospect → AT (4 de 105)' },
  ];
  const scoring = [ ['AT realizada',10],['AT marcada',6],['Resposta positiva',3],['AT cancelada ou no-show',2],['Toque no dia',0.2] ];
  const ranking = [
    { id:'bruno', pts:58, ats:2, real:1, pos:5 }, { id:'ana', pts:54, ats:2, real:1, pos:6 }, { id:'carla', pts:41, ats:1, real:0, pos:4 },
    { id:'elisa', pts:33, ats:1, real:0, pos:3 }, { id:'diego', pts:29, ats:1, real:0, pos:3 }, { id:'felipe', pts:21, ats:1, real:0, pos:2 },
  ];
  const abTests = [
    { id:'t1', name:'Abertura com dor do setor vs. case', status:'Em andamento', weeks:'S06–S09', desc:'LinkedIn 1 citando a dor do setor (A) contra citar um case parecido (B).',
      A:{ hunters:['ana','carla','elisa'], sent:142, resp:19, pos:9, ats:3 }, B:{ hunters:['bruno','diego','felipe'], sent:131, resp:13, pos:6, ats:2 } },
    { id:'t2', name:'WhatsApp com dia sugerido', status:'Encerrado', weeks:'S02–S05', desc:'WT01 com [DIA_SUGERIDO] (A) contra pergunta aberta (B).',
      A:{ hunters:['ana','bruno','carla'], sent:96, resp:17, pos:8, ats:3 }, B:{ hunters:['diego','elisa','felipe'], sent:90, resp:11, pos:4, ats:1 }, conclusion:'Variante A vira padrão a partir de S06.' },
  ];
  const allocations = {
    S06:{ ana:'Saúde › Hospitais', bruno:'Saúde', carla:'Indústria › Química', diego:'Varejo', elisa:'Logística', felipe:'Educação' },
    S07:{ ana:'Saúde › Hospitais', bruno:'Saúde', carla:'Indústria', diego:'Varejo › Supermercados', elisa:'Logística', felipe:'Educação' },
    S08:{ ana:'Saúde', bruno:'Saúde', carla:'Indústria', diego:'Varejo', elisa:'Logística', felipe:'Educação' },
    S09:{ ana:'Saúde', bruno:'Saúde › Clínicas', carla:'Indústria › Alimentos', diego:'Varejo', elisa:'', felipe:'' },
  };
  const variantsByHunter = { ana:'A', carla:'A', elisa:'A', bruno:'B', diego:'B', felipe:'B' };
  const blocks = [
    { company:'Supermercados Ideal', reason:'Card aberto no Pipedrive', until:'31/01/2027', by:'gabriel', created:'25/11' },
    { company:'Hospital Bandeirantes', reason:'Já é cliente', until:'', by:'gabriel', created:'02/10' },
    { company:'Grupo Educacional Atlas', reason:'Pediu para não ser contatado', until:'', by:'gabriel', created:'14/10' },
  ];
  const autoBlocks = [
    { company:'Metalúrgica Tanaka', hunter:'carla', last:'26/11', what:'AT', frees:'24/02' },
    { company:'Mercadão Central', hunter:'carla', last:'21/11', what:'toque', frees:'19/02' },
    { company:'Clínica Bem Viver', hunter:'bruno', last:'25/11', what:'AT', frees:'23/02' },
    { company:'Mota Transportes', hunter:'elisa', last:'25/11', what:'AT', frees:'23/02' },
  ];
  const peopleRows = [
    { id:'ana', active:true, last:'hoje, 08:12', entered:true }, { id:'bruno', active:true, last:'hoje, 07:58', entered:true },
    { id:'carla', active:true, last:'ontem, 19:20', entered:true }, { id:'diego', active:true, last:'25/11', entered:true },
    { id:'elisa', active:true, last:'hoje, 09:01', entered:true }, { id:'felipe', active:true, last:'24/11', entered:true },
    { id:'gabriel', active:true, last:'hoje, 09:30', entered:true }, { id:'helena', active:true, last:'hoje, 08:44', entered:true },
    { id:'igor', active:true, last:'ontem, 17:05', entered:true }, { id:'julia', active:true, last:'—', entered:false },
    { id:'rafaela', active:true, last:'hoje, 10:02', entered:true, pending:true },
  ];


  /* Weekly evolution S01–S08 (S08 partial, until 27/11) */
  const trend = {
    weeks:['S01','S02','S03','S04','S05','S06','S07','S08'],
    ats:[5,7,9,11,8,12,10,9], atGoal:[8,10,10,12,12,12,12,12],
    empAvg:[6.2,7.5,8.3,9.1,9.8,10.2,9.5,8.5], empGoal:[6,8,8,10,10,10,10,10],
    onTime:[92,88,85,83,86,90,84,79],
    resp:[12,20,26,25,31,33,32,21], sends:[120,180,210,240,260,250,270,190],
    posToAt:[[5,11],[7,15],[9,18],[11,21],[8,18],[12,21],[10,20],[9,19]],
    late:[6,9,12,15,11,8,14,18],
    adv:[1,2,2,3,2,4,3,1],
    byHunter:{ ana:[1,1,2,2,1,2,2,2], bruno:[1,2,2,2,2,3,2,2], carla:[1,1,2,2,1,2,2,1], diego:[1,1,1,2,2,2,1,1], elisa:[0,1,1,2,1,2,2,1], felipe:[1,1,1,1,1,1,1,1] },
    empByHunter:{ ana:[6,8,9,10,10,11,10,8], bruno:[7,8,9,10,11,11,10,10], carla:[6,8,9,10,10,12,11,11], diego:[6,7,8,9,10,9,9,7], elisa:[7,8,8,9,10,10,10,10], felipe:[5,6,7,7,8,8,7,5] },
    onTimeByHunter:{ ana:[95,92,90,88,90,94,90,91], bruno:[98,97,96,97,98,99,98,100], carla:[94,90,88,89,92,95,93,94], diego:[90,85,80,75,78,82,70,62], elisa:[92,88,86,85,88,90,88,89], felipe:[85,80,72,68,74,80,66,55] },
  };

  return { trend, people, hunters, cycle, cycles, weeks, week, today, sectors, sizes, pains, companies, steps, channels, templates, templateOrigin, variables,
    personas, personaRules, queue, doneToday, retomadas, conversations, contactStatus, contacts, contactTotal, ats, atHistory, reconcile,
    huntersWeek, sectorAts, stepRates, conversion, highlights, scoring, ranking, abTests, allocations, variantsByHunter, blocks, autoBlocks, peopleRows };
})();
