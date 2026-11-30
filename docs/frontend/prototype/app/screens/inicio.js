/* Início por papel: Hunter/Ingressante · CN · LO · GC (5.1 + perfis da liderança) */
{
const { ic, esc, C, P, S, av, chBadge, track, dashbar, signal, sigKind, stat, guide, col, empty, statusBadge } = UI;
const W = D.week;
const pipe = '<span class="pipe"></span>';

/* ---------- Hunter / Ingressante ---------- */
function hunterHome(ctx){
  const noGoal = ctx.st==='sem-meta', noSend = ctx.st==='sem-envios', noAlloc = ctx.st==='sem-alocacao', ingr = ctx.role==='Ingressante';
  const mine = 2, team = 9, goal = W.atGoal;
  const late = D.queue.filter(q=>q.late), today = D.queue.filter(q=>!q.late);
  const qcard = q => { const c = q.company?C(q.company):null; return `<a class="kcard ${q.late?'attn':''}" href="#envios"><div class="row" style="gap:6px">${chBadge(q.step)}${q.round>1?'<span class="badge b-warn">Rodada 2</span>':''}</div><h3>${esc(q.name)}</h3><div class="meta">${esc(q.cargo||q.headline||'sem cargo')}${pipe}${c?esc(c.name):'<span class="warn-text">sem empresa</span>'}</div>${track(q.trail,q.round)}<div class="foot"><span class="caption muted">${q.late?`<span class="danger-text">previsto ${q.planned}</span>`:`previsto ${q.planned}`}</span>${q.company&&q.cargo?'':'<span class="badge b-warn">dados faltando</span>'}</div></a>`; };
  const ret = D.retomadas.map(r=>`<a class="kcard ${r.lateDays?'attn':''}" href="#envios"><span class="badge ${r.lateDays?'b-danger':'b-warn'}" style="align-self:flex-start">${r.lateDays?`atrasada ${r.lateDays} dias`:'Retomar hoje'}</span><h3>${esc(r.name)}</h3><div class="meta">${esc(C(r.company).name)}</div><p class="note">“${esc(r.reason)}”</p></a>`).join('');
  const fu = D.conversations.filter(v=>v.followup && !v.followup.done).slice(0,3).map(v=>`<a class="kcard ${v.followup.late?'attn':''}" href="#conversas"><h3>${esc(v.name)}</h3><div class="meta">${esc(v.cargo)}${pipe}${esc(C(v.company).name)}</div><p class="note">${esc(v.followup.title)}</p><div class="foot"><span class="caption ${v.followup.late?'danger-text':'muted'}">${v.followup.when}</span><span class="badge">respondeu há ${v.daysAgo} d</span></div></a>`).join('');
  const atc = D.ats.filter(a=>a.hunter==='ana').map(a=>`<a class="kcard" href="#ats"><div class="row-between">${statusBadge(a.status)}<span class="caption muted">${a.meet}</span></div><h3>${esc(a.prospect)}</h3><div class="meta">${esc(a.company)}</div><div class="foot">${av(a.cn)}<span class="caption muted">${esc(a.pd)}</span></div></a>`).join('');
  return `
  ${noAlloc?`<div class="banner">${ic('triangle-alert')}<span class="grow"><b>Você ainda não foi alocado num setor nesta semana.</b> Fale com o LO (Gabriel Lima). Enquanto isso, continue a cadência dos contatos que já tem.</span></div>`:''}
  ${ingr?`<div class="banner info">${ic('info')}<span class="grow">Você entrou pelo Hackathon 26.2. Agora continua a cadência dos seus contatos; a meta de empresas da semana não vale para ingressantes.</span></div>`:''}
  ${guide(ctx.role)}
  <section class="panel"><div class="panel-head"><div><h2>ATs da semana da equipe</h2><p>${noGoal?'O LO ainda não definiu a meta desta semana. Os números continuam contando.':`A equipe está a <b class="heading">${goal-team} ATs</b> da meta, com ${D.today.businessDaysLeft} dias úteis pela frente. A meta é da equipe: sem ranking aqui.`}</p></div>
    <div class="row dense muted" style="gap:14px"><span class="row" style="gap:6px"><i class="dot" style="background:var(--ntec)"></i>Suas (${mine})</span><span class="row" style="gap:6px"><i class="dot" style="background:rgba(255,255,255,.4)"></i>Equipe (${team-mine})</span>${noGoal?'':`<span class="row" style="gap:6px"><i class="dot" style="border:1px dashed var(--line-strong)"></i>Faltam ${goal-team}</span>`}</div></div>
    ${noGoal?'':`<div class="slots" aria-label="${team} de ${goal} ATs">${Array.from({length:goal},(_,i)=>`<div class="slot ${i<mine?'mine':i<team?'team':''}" title="${i<mine?'Sua AT':i<team?'AT da equipe':'Vaga livre'}"></div>`).join('')}</div>`}</section>
  <section class="panel"><div class="panel-head"><div><h2>Minha semana</h2><p>O card sai da coluna quando você faz a ação dele. ${noAlloc?'':'Alocada em <b class="heading">Saúde</b>.'}</p></div>
    <div class="stats">${stat(`${D.doneToday}<small> de ${D.doneToday+D.queue.length}</small>`,'toques hoje')}${stat(late.length,'atrasados','alert')}${stat(D.retomadas.length+2,'para retomar ou seguir')}</div></div>
    ${noSend ? empty('circle-check','Nenhum envio previsto hoje','Importe conexões para começar novas cadências.','<a class="btn btn-light" href="#importar">Importar conexões</a>') : `<div class="board">
      ${col('Atrasados', late.length, late.map(qcard).join(''), true)}${col('Hoje', today.length, today.slice(0,4).map(qcard).join('') + (today.length>4?`<a class="btn btn-ghost btn-sm" href="#envios">+${today.length-4} na fila</a>`:''))}${col('Retomadas', D.retomadas.length, ret)}${col('Follow-ups', 3, fu)}${col('ATs da semana', 2, atc)}</div>`}</section>`;
}

/* ---------- CN ---------- */
function cnHome(ctx){
  const ats = D.ats;
  const atCard = a => `<a class="kcard ${['No-show'].includes(a.status)||a.reconcile?'attn':''}" href="#ats">${a.status==='Remarcada'?`<span class="badge b-warn" style="align-self:flex-start">era ${a.was}</span>`:a.reconcile?'<span class="badge b-danger" style="align-self:flex-start">na conciliação</span>':!a.pdCard?'<span class="badge" style="align-self:flex-start">sem card no Pipedrive</span>':''}
    <h3>${esc(a.company)}</h3><div class="meta">${esc(a.prospect)}${pipe}AT ${a.meet}</div>${dashbar(['Marcada','Remarcada','No-show','Cancelada'].includes(a.status)?1:a.pd.includes('Aprofundamento')?3:2, 5, a.status==='No-show'?'red':'on')}
    <div class="foot"><span class="av-stack">${a.hunter?av(a.hunter):av(null)}${av(a.cn)}</span><span class="badge">${a.type}</span></div>${a.status==='No-show'?'<p class="note danger-text">O prospect não apareceu. Combine a remarcação com o hunter.</p>':''}</a>`;
  const next = ats.filter(a=>a.status==='Marcada'), attn = ats.filter(a=>['No-show','Remarcada','Cancelada'].includes(a.status)), done = ats.filter(a=>a.status==='Realizada' && !a.pd.includes('Aprofundamento')), adv = ats.filter(a=>a.pd.includes('Aprofundamento'));
  return `${guide('CN')}
  <section class="panel"><div class="panel-head"><div><h2>ATs da semana</h2><p>O card muda de coluna conforme o Pipedrive. Funil: AT Diagnóstico Realizada → Aprofundamento → Proposta → Negociação → Aprovação verbal.</p></div>
    <div class="stats">${stat(attn.length,'precisam de atenção','alert')}${stat(ats.filter(a=>!a.pdCard).length,'sem card no Pipedrive')}${stat(adv.length,'avançaram')}</div></div>
    <div class="board">${col('Marcadas', next.length, next.map(atCard).join(''))}${col('Precisa de atenção', attn.length, attn.map(atCard).join(''), true)}${col('Realizadas', done.length, done.map(atCard).join(''))}${col('Avançaram', adv.length, adv.map(atCard).join(''))}</div></section>
  <div class="grid g2"><section class="panel"><div class="panel-head"><div><h2>Na fila de conciliação</h2><p>ATs que chegaram pela skill sem contato identificado.</p></div><a class="btn btn-secondary btn-sm" href="#conciliacao">Conciliar</a></div>
    ${D.reconcile.map(r=>`<div class="card row-between" style="margin-top:8px"><div><b class="heading">${esc(r.name)}</b><div class="dense muted">${esc(r.company)} · via skill em ${r.date}</div></div><span class="badge ${r.hunter?'':'b-danger'}">${r.hunter?P(r.hunter).short:'sem hunter'}</span></div>`).join('')}</section>
  <section class="panel"><div class="panel-head"><div><h2>Próxima Reunião de Outbound</h2><p>Segunda, 01/12. O painel da semana já está montado.</p></div><a class="btn btn-secondary btn-sm" href="#painel">Abrir painel</a></div>
    <div class="stack-sm">${[['Meta de ATs','9 de 12 · faltam 3','near'],['Prospecção','4 de 6 hunters na meta','near'],['Cadência','2 hunters com 5+ atrasados','low']].map(([k,v,s])=>`<div class="card row-between"><span class="dense muted">${k}</span><span class="row"><b class="heading dense">${v}</b>${signal(s)}</span></div>`).join('')}</div></section></div>`;
}

/* ---------- LO ---------- */
function loHome(ctx){
  const hw = D.huntersWeek.map(h=>({...h, k: h.emp>=W.empGoal && h.late===0 ? 'ok' : (h.emp>=W.empGoal*0.7 && h.late<5) ? 'near' : 'low'}));
  const hc = h => `<a class="kcard ${h.k==='low'?'attn':''}" href="#hunters"><div class="row-between"><span class="row" style="gap:8px">${av(h.id)}<h3>${P(h.id).name}</h3></span>${signal(h.k)}</div>
    <div class="meta">${h.sector}${pipe}${h.ats} AT${h.ats>1?'s':''}${pipe}${h.pos} positiva${h.pos===1?'':'s'}</div>${dashbar(Math.min(h.emp,W.empGoal), W.empGoal, h.emp>=W.empGoal?'on':h.k==='low'?'red':'amber')}
    <div class="foot"><span class="caption muted">${h.emp} de ${W.empGoal} empresas</span><b class="dense ${h.late?'danger-text':'heading'}">${h.late} atrasado${h.late===1?'':'s'}</b></div>${h.k==='low'?`<p class="note">${h.late>=5?`Só ${h.onTime}% dos toques no dia.`:''} ${h.emp<W.empGoal*0.7?`Faltam ${W.empGoal-h.emp} empresas.`:''}</p>`:''}</a>`;
  const todo = [
    ['grid-3x3','2 hunters sem alocação em S09','Elisa e Felipe ainda não têm setor.','alocacoes','b-danger','pendente'],
    ['list-ordered','Saúde com cadência do setor incompleta','LinkedIn 3 usa o modelo padrão.','cadencia','b-warn','revisar'],
    ['flask-conical','Teste A/B termina em S09','Abertura com dor do setor vs. case: escrever a conclusão.','testes-ab','','em andamento'],
    ['calendar-range','Metas de S09 definidas','10 empresas por hunter · 12 ATs da equipe.','ciclos','b-ok','feito'],
    ['git-merge','1 AT na fila de conciliação','Pedro Antunes · Mercado Central.','conciliacao','b-warn','pendente'],
  ];
  return `${guide('LO')}
  <section class="panel"><div class="panel-head"><div><h2>Como está a equipe</h2><p>Prospecção (empresas) e cadência (atrasados) por hunter em ${W.n}. Clique para ver a ficha.</p></div>
    <div class="stats">${stat(hw.filter(h=>h.k==='low').length,'abaixo','alert')}${stat(hw.filter(h=>h.k==='near').length,'perto')}${stat(hw.filter(h=>h.k==='ok').length,'na meta')}</div></div>
    <div class="board">${col('Abaixo', hw.filter(h=>h.k==='low').length, hw.filter(h=>h.k==='low').map(hc).join(''), true)}${col('Perto', hw.filter(h=>h.k==='near').length, hw.filter(h=>h.k==='near').map(hc).join(''))}${col('Na meta', hw.filter(h=>h.k==='ok').length, hw.filter(h=>h.k==='ok').map(hc).join(''))}</div></section>
  <section class="panel"><div class="panel-head"><div><h2>Preparar a próxima semana (S09)</h2><p>O que falta configurar antes da Reunião de Outbound de segunda.</p></div><span class="badge">1 de 5 feito</span></div>
    <div class="grid g5" style="gap:10px">${todo.map(([i,t,p,href,cls,s])=>`<a class="kcard ${cls==='b-danger'?'attn':''}" href="#${href}"><span class="tl-ico">${ic(i)}</span><h3 style="font-size:13.5px">${t}</h3><p class="note muted">${p}</p><span class="badge ${cls}" style="align-self:flex-start;margin-top:auto">${s}</span></a>`).join('')}</div></section>`;
}

/* ---------- GC ---------- */
function gcHome(ctx){
  const rows = D.peopleRows.map(r=>({...r, p:P(r.id)}));
  const pc = r => `<a class="kcard ${r.pending?'attn':''}" href="#pessoas"><div class="row" style="gap:8px">${av(r.id)}<h3>${r.p.name}</h3></div><div class="meta">${r.p.login}</div><div class="row" style="gap:4px">${r.p.roles.length?r.p.roles.map(x=>`<span class="badge">${x}</span>`).join(''):'<span class="badge b-danger">sem papel</span>'}</div><div class="foot"><span class="caption muted">${r.entered?`último acesso: ${r.last}`:'ainda não entrou'}</span></div></a>`;
  const pend = rows.filter(r=>r.pending), prosp = rows.filter(r=>r.p.roles.some(x=>['Hunter','Ingressante'].includes(x))), lead = rows.filter(r=>r.p.roles.some(x=>['CN','LO','GC'].includes(x)));
  return `${guide('GC')}
  <section class="panel"><div class="panel-head"><div><h2>Pessoas do ciclo ${D.cycle.code}</h2><p>Papéis valem por ciclo. Quem entra sem papel vê “Aguardando acesso” até você liberar.</p></div>
    <div class="stats">${stat(pend.length,'sem papel','alert')}${stat(rows.filter(r=>r.p.roles.length).length,'com papel')}${stat(rows.filter(r=>!r.entered).length,'nunca entraram')}</div></div>
    <div class="board">${col('Aguardando papel', pend.length, pend.map(pc).join(''), true)}${col('Prospecção', prosp.length, prosp.map(pc).join(''))}${col('Liderança', lead.length, lead.map(pc).join(''))}${col('Desativadas', 1, `<div class="kcard" style="opacity:.7"><div class="row" style="gap:8px"><span class="av" style="background:#6b6b70">PN</span><h3>Paulo Nery</h3></div><div class="meta">Hunter em 26.1</div><div class="foot"><span class="caption muted">desativado em 14/08 · histórico preservado</span></div></div>`)}</div></section>`;
}

SCREENS.inicio = {
  title: ctx => `Boas-vindas, ${esc(ctx.person.short)}`,
  sub: ctx => ({ Hunter:'NTec · Da conexão no LinkedIn à AT marcada', Ingressante:'NTec · Da conexão no LinkedIn à AT marcada', CN:'NTec · As ATs da semana, do registro ao Pipedrive', LO:'NTec · A operação do outbound e a semana que vem', GC:'NTec · Quem participa do outbound neste ciclo' })[ctx.role],
  states:[['sem-meta','Hunter: semana sem meta'],['sem-envios','Hunter: nenhum envio previsto'],['sem-alocacao','Hunter: sem alocação']],
  stats: ctx => ctx.role==='GC' ? stat('11','pessoas ativas') + stat('1','aguardando papel','alert')
    : ctx.role==='LO' ? stat(`9<small> de 12</small>`,'ATs da semana','lead') + stat(`51<small> de 60</small>`,'empresas') + stat('18','toques atrasados','alert')
    : ctx.role==='CN' ? stat(`9<small> de 12</small>`,'ATs da semana','lead') + stat('2','realizadas') + stat('1','no-show','alert')
    : (ctx.st==='sem-meta' ? stat('9','ATs da equipe','lead') : stat(`9<small> de 12</small>`,'ATs da equipe','lead')) + stat(`8<small> de 10</small>`,'suas empresas') + stat('3','atrasados','alert'),
  actions: ctx => ctx.role==='GC' ? `<a class="btn btn-light" href="#pessoas">${ic('user-plus')}Adicionar pessoa</a>`
    : ctx.role==='LO' ? `<a class="btn btn-light" href="#alocacoes">${ic('grid-3x3')}Alocar S09</a>`
    : ctx.role==='CN' ? `<a class="btn btn-light" href="#ats">${ic('calendar-check')}Ver ATs</a>`
    : ctx.st==='sem-envios' ? `<button class="btn btn-light" disabled>${ic('send')}Nenhum envio hoje</button>` : `<a class="btn btn-light" href="#envios">${ic('send')}${D.doneToday?`Continuar os envios (${window.QUEUE_COUNT()} restantes)`:'Começar os envios de hoje'}</a>`,
  body: ctx => ({ Hunter:hunterHome, Ingressante:hunterHome, CN:cnHome, LO:loHome, GC:gcHome })[ctx.role](ctx)
};
}
