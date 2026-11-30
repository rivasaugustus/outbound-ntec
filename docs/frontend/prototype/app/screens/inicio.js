/* 5.1 Início (hunter) */
{
const { ic, esc, C, S, chBadge, signal, sigKind, meter, empty } = UI;
const W = D.week;
SCREENS.inicio = {
  states:[['sem-meta','Semana sem meta'],['sem-envios','Nenhum envio previsto'],['sem-alocacao','Sem alocação']],
  head: ctx => {
    const left = window.QUEUE_COUNT(), total = D.doneToday + D.queue.length, noSend = ctx.st==='sem-envios';
    const atsTeam = 9, goal = ctx.st==='sem-meta' ? null : W.atGoal;
    return `<div class="page-head"><div><div class="eyebrow">${D.today.long} · ${W.n}</div><h1>Boas-vindas, ${esc(ctx.person.short)}.</h1>
      <p class="sub" style="font-size:16px">${goal?`A equipe está a <b class="heading">${goal-atsTeam} ATs</b> da meta da semana (${atsTeam} de ${goal}).`:`A equipe marcou <b class="heading">${atsTeam} ATs</b> nesta semana.`}</p></div>
      <div class="head-actions">${noSend?`<button class="btn btn-primary btn-lg" disabled>${ic('send')}Nenhum envio previsto hoje</button>`:`<a class="btn btn-primary btn-lg" href="#envios">${ic('send')}${left===total?`Começar os envios de hoje (${total})`:`Continuar os envios (${left} de ${total} restantes)`}${ic('arrow-right')}</a>`}</div></div>`;
  },
  body: ctx => {
    const noGoal = ctx.st==='sem-meta', noSend = ctx.st==='sem-envios', noAlloc = ctx.st==='sem-alocacao';
    const mine = 2, team = 9, goal = W.atGoal;
    const slots = noGoal ? '' : `<div class="slots" aria-label="${team} de ${goal} ATs">${Array.from({length:goal},(_,i)=>`<div class="slot ${i<mine?'mine':i<team?'team':''}" title="${i<mine?'Sua AT':i<team?'AT da equipe':'Vaga livre'}"></div>`).join('')}</div>
      <div class="row dense muted" style="gap:16px"><span class="row" style="gap:6px"><i class="dot" style="background:var(--primary)"></i>Suas ATs (${mine})</span><span class="row" style="gap:6px"><i class="dot" style="background:var(--primary-soft);box-shadow:inset 0 0 0 1px var(--primary-border)"></i>Equipe (${team-mine})</span><span class="row" style="gap:6px"><i class="dot" style="border:1px dashed var(--border-strong)"></i>Faltam ${goal-team} · ${D.today.businessDaysLeft} dias úteis</span></div>`;
    const emp = 8, empGoal = W.empGoal, k = sigKind(emp, empGoal);
    const steps = [
      { n:1, t:'Empresas da semana', p:'Cadastre as empresas que prospectou no Sales Navigator.', foot:`${emp} de ${empGoal} ${signal(k)}`, href:'empresas', me:emp<empGoal, extra:meter(emp,empGoal,k) },
      { n:2, t:'Conexões importadas', p:'Cole a página de conexões do LinkedIn para criar os contatos.', foot:'19 nesta semana', href:'importar' },
      { n:3, t:'Toques de hoje', p:'Faça os envios previstos, atrasados primeiro.', foot:noSend?'Nenhum previsto':`${D.doneToday} de ${D.doneToday+D.queue.length} · <span class="danger-text">3 atrasados</span>`, href:'envios', me:!noSend },
      { n:4, t:'Respostas', p:'Registre quem respondeu e em qual toque.', foot:'6 · 3 positivas', href:'contatos' },
      { n:5, t:'Conversas', p:'Faça os follow-ups até marcar a AT.', foot:'3 abertas · 1 atrasado', href:'conversas', me:true },
      { n:6, t:'ATs', p:'Registre a AT marcada com a Ficha de AT.', foot:'2 nesta semana', href:'ats' },
    ];
    const next = D.queue.filter(q=>!q.late).slice(0,5), late = D.queue.filter(q=>q.late);
    const li = (q, right) => `<a class="row-between" href="#envios" style="padding:8px 0;border-bottom:1px solid var(--divider);color:inherit;text-decoration:none"><span class="row">${chBadge(q.step)}<b class="heading dense">${esc(q.name)}</b><span class="muted dense">${q.company?esc(C(q.company).name):'sem empresa'}</span></span>${right}</a>`;
    return `
    ${noAlloc?`<div class="banner">${ic('triangle-alert')}<span class="grow"><b>Você ainda não foi alocado num setor nesta semana.</b> Fale com o LO (Gabriel Lima). Enquanto isso, continue a cadência dos contatos que já tem.</span></div>`:''}
    <section class="panel"><div class="panel-head"><div><h2>ATs da semana da equipe</h2><p>${noGoal?'O LO ainda não definiu a meta de ATs desta semana.':'A meta é da equipe. Cada AT marcada preenche uma vaga.'}</p></div>
      <div class="row" style="gap:28px;text-align:right">${noGoal?`<div><b class="heading" style="font:700 40px/44px var(--font-display)">${team}</b><div class="dense muted">ATs marcadas</div></div>`:`<div><b class="heading" style="font:700 40px/44px var(--font-display)">${team}<span class="muted" style="font-size:20px"> de ${goal}</span></b><div class="dense muted">ATs da equipe</div></div><div><b class="heading" style="font:700 40px/44px var(--font-display)">${mine}</b><div class="dense primary-text">suas</div></div>`}</div></div>
      ${noGoal?`<div class="banner info">${ic('info')}<span class="grow">Semana sem meta definida. Os números continuam contando normalmente.</span></div>`:slots}</section>
    <section class="panel" id="guide"><div class="panel-head"><div><h2>Minha semana</h2><p>${W.n} · ${W.dates}${noAlloc?'':' · alocada em <b class="heading">Saúde</b>'}. Os passos com borda clara pedem ação hoje.</p></div><span class="partial">semana em andamento</span></div>
      <div class="guide">${steps.map(s=>`<a class="guide-step ${s.me?'me':''}" href="#${s.href}" style="color:inherit;text-decoration:none"><div class="gs-top"><span class="gs-n">${s.n}</span>${s.me?'<span style="margin-left:auto" class="primary-text">hoje</span>':''}</div><h3>${s.t}</h3><p>${s.p}</p>${s.extra||''}<div class="gs-foot row" style="gap:6px">${s.foot}</div></a>`).join('')}</div></section>
    <div class="grid g2">
      <section class="panel"><div class="panel-head"><div><h2>Hoje</h2><p>Próximos envios na ordem da fila.</p></div><a class="linkbtn" href="#envios">Ver todos</a></div>
        ${noSend?empty('circle-check','Nenhum envio previsto','Importe conexões para começar novas cadências.'):next.map(q=>li(q, `<span class="dense muted">previsto ${q.planned}</span>`)).join('')}</section>
      <section class="panel"><div class="panel-head"><div><h2>Atrasados</h2><p>Enquanto não são feitos, a cadência desses contatos fica parada.</p></div><span class="badge b-danger">${late.length} atrasados</span></div>
        ${noSend?empty('circle-check','Nada atrasado','Sua cadência está em dia.'):late.map(q=>li(q, `<span class="badge b-danger">${ic('clock')}previsto ${q.planned}</span>`)).join('')}</section>
    </div>
    <div class="grid g2">
      <section class="panel"><div class="panel-head"><div><h2>Retomadas que vencem hoje</h2><p>Contatos que pediram para falar depois.</p></div><a class="linkbtn" href="#envios" data-act="goRet">Abrir Retomadas</a></div>
        ${D.retomadas.map(r=>`<div class="row-between" style="padding:8px 0;border-bottom:1px solid var(--divider)"><div><b class="heading dense">${esc(r.name)}</b><div class="caption muted">${esc(r.reason)}</div></div>${r.lateDays?`<span class="badge b-danger">atrasada ${r.lateDays} dias</span>`:'<span class="badge b-warn">hoje</span>'}</div>`).join('')}</section>
      <section class="panel"><div class="panel-head"><div><h2>Follow-ups de hoje</h2><p>Das conversas com resposta positiva.</p></div><a class="linkbtn" href="#conversas">Abrir Conversas</a></div>
        ${D.conversations.filter(v=>v.followup && !v.followup.done && (v.followup.when==='hoje'||v.followup.late)).map(v=>`<div class="row-between" style="padding:8px 0;border-bottom:1px solid var(--divider)"><div><b class="heading dense">${esc(v.followup.title)}</b><div class="caption muted">${esc(v.name)} · ${esc(C(v.company).name)}</div></div>${v.followup.late?`<span class="badge b-danger">${ic('clock')}${v.followup.when}</span>`:'<span class="badge b-li">hoje</span>'}</div>`).join('')}</section>
    </div>`;
  }
};
ACT.goRet = () => { location.hash = 'envios'; setTimeout(()=>{ document.querySelector('[data-t="ret"]')?.click(); }, 0); };
}
