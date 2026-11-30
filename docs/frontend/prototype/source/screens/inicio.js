/* Início por papel: Hunter/Ingressante · CN · LO · GC (5.1 + perfis da liderança) */
{
const { ic, esc, C, P, S, av, chBadge, track, dashbar, signal, sigKind, stat, guide, col, empty, statusBadge, seg } = UI;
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

/* ---------- CN: agenda de ATs, não funil ---------- */
const DOW = { '25/11':'ter','26/11':'qua','27/11':'qui','28/11':'sex','01/12':'seg','02/12':'ter','03/12':'qua','04/12':'qui' };
function cnHome(ctx){
  const when = (SCREENS.inicio.ui||{}).agenda || 'semana';
  const days = when==='semana' ? ['25/11','26/11','27/11','28/11'] : ['01/12','02/12','03/12','04/12'];
  const item = a => { const [d,t] = a.meet.split(' '); const past = ['25/11','26/11'].includes(d) || (d==='27/11' && t<'14:00'); const attn = a.status==='No-show' || a.reconcile;
    return `<a class="agenda-item ${attn?'attn':''} ${past&&!attn?'past':''}" href="#ats"><span class="agenda-time">${t}</span>
      <div style="min-width:0"><div class="row" style="gap:8px"><b class="heading" style="font-size:14.5px">${esc(a.company)}</b>${a.was?`<span class="badge b-warn">era ${a.was}</span>`:''}</div>
      <div class="dense muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.prospect)}${pipe}${a.type}${pipe}${a.pdCard?esc(a.pd):'<span class="warn-text">sem card no Pipedrive</span>'}</div></div>
      <div class="row" style="gap:10px;flex-wrap:nowrap"><span class="av-stack">${a.hunter?av(a.hunter):av(null)}${av(a.cn)}</span>${statusBadge(a.status)}</div></a>`; };
  const agenda = days.map(d => { const list = D.ats.filter(a=>a.meet.startsWith(d)).sort((a,b)=>a.meet.localeCompare(b.meet)); const today = d==='27/11';
    return `<div class="agenda-day"><div class="agenda-date ${today?'today':''}"><b>${d.slice(0,2)}</b><span>${DOW[d]}${today?' · hoje':''}</span></div><div>${list.length?list.map(item).join(''):'<div class="inset dense subtle" style="padding:14px">Nenhuma AT neste dia.</div>'}</div></div>`; }).join('');
  const todo = [
    ['user-x','Metalúrgica Tanaka: no-show em 26/11','Combine a remarcação com a Carla.','ats',true],
    ['link','3 ATs sem card no Pipedrive','Faria Alimentos, Mota Transportes e Mercado Central.','ats',true],
    ['git-merge',`${D.reconcile.length} ATs na fila de conciliação`,'Chegaram pela skill sem contato identificado.','conciliacao',false],
    ['calendar-clock','Supermercados Ideal remarcada','Era 25/11, agora 01/12 às 11:00.','ats',false],
  ];
  return `${guide('CN')}
  <div class="grid" style="grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);align-items:start">
    <section class="panel"><div class="panel-head"><div><h2>Agenda de ATs</h2><p>Data da reunião, não do registro. O status vem do Pipedrive quando há card.</p></div>${seg('agenda',[['semana','Esta semana'],['proxima','Próxima']], when)}</div><div class="agenda">${agenda}</div></section>
    <div class="stack" style="gap:14px">
      <section class="panel"><div class="panel-head" style="margin-bottom:6px"><div><h2>Precisa de você</h2></div><span class="badge b-danger">${todo.filter(t=>t[4]).length} urgentes</span></div>
        <div class="list">${todo.map(([i,t,p,h,u])=>`<a class="li-row" href="#${h}"><span class="tl-ico ${u?'danger':''}">${ic(i)}</span><div><b class="heading dense">${t}</b><div class="caption muted">${p}</div></div>${ic('chevron-right','subtle')}</a>`).join('')}</div></section>
      <section class="panel"><div class="panel-head" style="margin-bottom:10px"><div><h2>Tendência</h2><p>Últimas 8 semanas.</p></div><a class="linkbtn" href="#evolucao">Evolução</a></div>
        <div class="stack-sm">${tile('ATs marcadas', `9<small> de 12</small>`, '−1 vs. S07', 'down', Charts.spark(D.trend.ats,{goal:12}), 'evolucao')}${tile('Realizadas', `2<small> de 4 já passadas</small>`, '50%', '', Charts.spark([3,4,6,8,5,9,7,2]), 'ats')}</div></section>
    </div></div>`;
}
function tile(label, value, deltaTxt, dir, sparkSvg, href, attn=false){
  return `<a class="tile ${attn?'attn':''}" href="#${href}"><span class="t-label">${label}</span><div class="t-row"><div><div class="t-value">${value}</div><div class="t-delta ${dir}">${deltaTxt}</div></div>${sparkSvg}</div></a>`;
}

/* ---------- LO: semana em números + equipe + preparar S09 ---------- */
function loHome(ctx){
  const T = D.trend, L = T.weeks.length-1;
  const rr = T.resp.map((r,i)=>r/T.sends[i]*100);
  const hw = D.huntersWeek.map(h=>({...h, k: h.emp>=W.empGoal && h.late===0 ? 'ok' : (h.emp>=W.empGoal*0.7 && h.late<5) ? 'near' : 'low'})).sort((a,b)=>({low:0,near:1,ok:2})[a.k]-({low:0,near:1,ok:2})[b.k] || b.late-a.late);
  const todo = [
    ['Definir as metas de S09','10 empresas por hunter · 12 ATs da equipe.','ciclos',true],
    ['Alocar Elisa e Felipe em S09','Os outros 4 hunters já têm setor.','alocacoes',false],
    ['Completar a cadência de Saúde','LinkedIn 3 ainda usa o modelo padrão.','cadencia',false],
    ['Escrever a conclusão do teste A/B','“Abertura com dor do setor vs. case” termina em S09.','testes-ab',false],
    ['Conciliar 1 AT','Pedro Antunes · Mercado Central.','conciliacao',false],
  ];
  return `${guide('LO')}
  <section class="panel"><div class="panel-head"><div><h2>Semana em números</h2><p>${W.n} parcial, até 27/11. A linha mostra as últimas 8 semanas; o ponto azul é esta.</p></div><a class="btn btn-outline btn-sm" href="#evolucao">${ic('chart-line')}Ver evolução</a></div>
    <div class="grid g3" style="gap:10px">
      ${tile('ATs marcadas', `9<small> de 12</small>`, '−1 vs. S07 · faltam 3', 'down', Charts.spark(T.ats,{goal:12}), 'evolucao')}
      ${tile('Empresas por hunter', `8,5<small> de 10</small>`, '−1,0 vs. S07', 'down', Charts.spark(T.empAvg,{goal:10}), 'evolucao')}
      ${tile('Toques feitos no dia', `${T.onTime[L]}%`, '−5 p.p. vs. S07', 'down', Charts.spark(T.onTime), 'evolucao')}
      ${tile('Toques atrasados', `${T.late[L]}`, '+4 vs. S07', 'down', Charts.spark(T.late), 'evolucao', true)}
      ${tile('Taxa de resposta', `${rr[L].toFixed(1).replace('.',',')}%`, `−0,8 p.p. vs. S07 · ${T.resp[L]} de ${T.sends[L]}`, 'down', Charts.spark(rr), 'evolucao')}
      ${tile('ATs que avançaram', `${T.adv[L]}`, '−2 vs. S07', 'down', Charts.spark(T.adv), 'evolucao')}
    </div></section>
  <div class="grid" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);align-items:start">
    <section class="panel"><div class="panel-head" style="margin-bottom:4px"><div><h2>Equipe nesta semana</h2><p>Quem precisa de conversa aparece primeiro.</p></div><a class="linkbtn" href="#hunters">Hunters</a></div>
      <div class="list">${hw.map(h=>`<a class="li-row" style="grid-template-columns:auto minmax(0,1fr) 150px 92px" href="#hunters">${av(h.id,'lg')}<div><b class="heading">${P(h.id).name}</b><div class="caption muted">${h.sector}${pipe}${h.ats} AT${h.ats===1?'':'s'}${pipe}<span class="${h.late?'danger-text':''}">${h.late} atrasado${h.late===1?'':'s'}</span>${pipe}${h.onTime}% no dia</div></div>
        <div><div class="caption muted" style="margin-bottom:5px">${h.emp} de ${W.empGoal} empresas</div>${dashbar(Math.min(h.emp,W.empGoal), W.empGoal, h.emp>=W.empGoal?'on':h.k==='low'?'red':'amber')}</div><span style="justify-self:end">${signal(h.k)}</span></a>`).join('')}</div></section>
    <section class="panel"><div class="panel-head" style="margin-bottom:4px"><div><h2>Preparar S09</h2><p>Antes da Reunião de Outbound de segunda (01/12).</p></div><span class="badge">1 de 5</span></div>
      <div class="list">${todo.map(([t,p,h,done],i)=>`<a class="li-row" href="#${h}"><span class="check-ico ${done?'done':i===1?'attn':''}">${ic('check')}</span><div><b class="heading dense" style="${done?'text-decoration:line-through;color:var(--muted)':''}">${t}</b><div class="caption muted">${p}</div></div>${ic('chevron-right','subtle')}</a>`).join('')}</div></section>
  </div>`;
}

/* ---------- GC: acessos e papéis ---------- */
function gcHome(ctx){
  const rows = D.peopleRows.map(r=>({...r, p:P(r.id)}));
  const ROLES = ['Hunter','Ingressante','CN','LO','GC'];
  const byRole = ROLES.map(r=>[r, rows.filter(x=>x.p.roles.includes(r))]);
  const pend = rows.filter(r=>r.pending);
  return `${guide('GC')}
  <div class="grid" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);align-items:start">
    <div class="stack" style="gap:14px">
      <section class="panel"><div class="panel-head"><div><h2>Pedidos de acesso</h2><p>Entraram com o Google e ainda não têm papel no ciclo ${D.cycle.code}. Enquanto isso, veem “Aguardando acesso”.</p></div><span class="badge b-danger">${pend.length} aguardando</span></div>
        ${pend.map(r=>`<div class="card" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center">${av(r.id,'lg')}<div><b class="heading">${r.p.name}</b><div class="caption muted">${r.p.email} · entrou ${r.last}</div>
          <div class="row" style="gap:6px;margin-top:8px">${ROLES.map((x,i)=>`<label class="badge" style="cursor:pointer;height:26px"><input type="checkbox" ${x==='Ingressante'?'checked':''} style="accent-color:var(--ntec)"> ${x}</label>`).join('')}</div></div>
          <div class="stack-sm"><button class="btn btn-primary btn-sm" data-act="gcGrant">${ic('user-check')}Liberar</button><button class="btn btn-ghost btn-sm">Recusar</button></div></div>`).join('')}</section>
      <section class="panel"><div class="panel-head" style="margin-bottom:4px"><div><h2>Ainda não entraram</h2><p>Cadastradas antes do primeiro login.</p></div></div>
        <div class="list">${rows.filter(r=>!r.entered).map(r=>`<div class="li-row">${av(r.id)}<div><b class="heading dense">${r.p.name}</b><div class="caption muted">${r.p.email} · ${r.p.roles.join(', ')}</div></div><button class="btn btn-outline btn-sm">${ic('mail-plus')}Reenviar convite</button></div>`).join('')}</div></section>
      <section class="panel"><div class="panel-head" style="margin-bottom:4px"><div><h2>Atividade recente</h2><p>Mudanças de pessoas e papéis ficam registradas.</p></div></div>
        <div class="timeline">${[['user-plus','ok','Rafaela Pinto entrou pela primeira vez','hoje, 10:02','sem papel'],['shield-check','','Júlia Alves virou Ingressante em 26.2','03/10','por Igor Mendes'],['shield-check','','Gabriel Lima: CN + LO em 26.2','06/10','por Igor Mendes'],['user-x','danger','Paulo Nery desativado','14/08','histórico preservado']].map(([i,t,w,d,n])=>`<div class="tl-item"><span class="tl-ico ${t}">${ic(i)}</span><div><b class="heading dense">${w}</b><div class="caption muted">${n}</div></div><span class="caption subtle">${d}</span></div>`).join('')}</div></section>
    </div>
    <div class="stack" style="gap:14px">
      <section class="panel"><div class="panel-head" style="margin-bottom:4px"><div><h2>Papéis no ciclo ${D.cycle.code}</h2><p>Uma pessoa pode ter mais de um.</p></div><a class="linkbtn" href="#pessoas">Pessoas e papéis</a></div>
        <div class="list">${byRole.map(([r,list])=>`<a class="li-row" href="#pessoas" style="grid-template-columns:110px minmax(0,1fr) auto"><b class="heading dense">${r}</b><span class="av-stack">${list.map(x=>av(x.id)).join('')}</span><b class="heading">${list.length}</b></a>`).join('')}</div></section>
      <section class="panel"><div class="panel-head" style="margin-bottom:8px"><div><h2>Próximo ciclo</h2><p>27.0 começa em 02/02/2027 e ainda não tem papéis.</p></div></div>
        <div class="banner neutral">${ic('calendar-range')}<span class="grow">Copiar os papéis de 26.2 para 27.0 e ajustar depois.</span><button class="btn btn-light btn-sm">Copiar papéis</button></div></section>
    </div></div>`;
}
ACT.gcGrant = () => { D.peopleRows.find(r=>r.id==='rafaela').pending = false; D.people.rafaela.roles = ['Ingressante']; App.render(); UI.toast('Rafaela Pinto liberada como Ingressante em 26.2.'); };

SCREENS.inicio = {
  title: ctx => `Boas-vindas, ${esc(ctx.person.short)}`,
  sub: ctx => ({ Hunter:'NTec · Da conexão no LinkedIn à AT marcada', Ingressante:'NTec · Da conexão no LinkedIn à AT marcada', CN:'NTec · As ATs da semana, do registro ao Pipedrive', LO:'NTec · A operação do outbound e a semana que vem', GC:'NTec · Quem participa do outbound neste ciclo' })[ctx.role],
  states:[['sem-meta','Hunter: semana sem meta'],['sem-envios','Hunter: nenhum envio previsto'],['sem-alocacao','Hunter: sem alocação']],
  stats: ctx => ctx.role==='GC' ? stat('11','pessoas ativas') + stat('1','aguardando papel','alert')
    : ctx.role==='LO' ? stat(`9<small> de 12</small>`,'ATs da semana','lead') + stat(`51<small> de 60</small>`,'empresas') + stat('18','toques atrasados','alert')
    : ctx.role==='CN' ? stat(`9<small> de 12</small>`,'ATs da semana','lead') + stat('3','sem card no Pipedrive') + stat('1','no-show','alert')
    : (ctx.st==='sem-meta' ? stat('9','ATs da equipe','lead') : stat(`9<small> de 12</small>`,'ATs da equipe','lead')) + stat(`8<small> de 10</small>`,'suas empresas') + stat('3','atrasados','alert'),
  actions: ctx => ctx.role==='GC' ? `<a class="btn btn-light" href="#pessoas">${ic('user-plus')}Adicionar pessoa</a>`
    : ctx.role==='LO' ? `<a class="btn btn-light" href="#painel">${ic('layout-dashboard')}Abrir o painel da semana</a>`
    : ctx.role==='CN' ? `<a class="btn btn-light" href="#ats">${ic('calendar-check')}Ver ATs</a>`
    : ctx.st==='sem-envios' ? `<button class="btn btn-light" disabled>${ic('send')}Nenhum envio hoje</button>` : `<a class="btn btn-light" href="#envios">${ic('send')}${D.doneToday?`Continuar os envios (${window.QUEUE_COUNT()} restantes)`:'Começar os envios de hoje'}</a>`,
  body: ctx => ({ Hunter:hunterHome, Ingressante:hunterHome, CN:cnHome, LO:loHome, GC:gcHome })[ctx.role](ctx)
};
}
