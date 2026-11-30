/* 6 Painel semanal · 5.12 Hunters · 5.13 Competição · 5.14 Testes A/B */
{
const { ic, esc, P, av, pct, pctTxt, pctNum, signal, sigKind, meter, toast, openDialog, closeDialog, openDrawer, empty, selectHtml, seg, chBadge } = UI;
const W = D.week;
const HW = D.huntersWeek;
const fmt = n => String(n).replace('.',',');

function gauge(v, g){
  const segs = Array.from({length:g},(_,i)=>{ const a0 = Math.PI*(1 - i/g) - 0.03, a1 = Math.PI*(1-(i+1)/g) + 0.03, R=92, r=64, cx=110, cy=104;
    const p = (a,rad)=>`${(cx+rad*Math.cos(a)).toFixed(1)} ${(cy-rad*Math.sin(a)).toFixed(1)}`;
    return `<path d="M${p(a0,R)} A${R} ${R} 0 0 1 ${p(a1,R)} L${p(a1,r)} A${r} ${r} 0 0 0 ${p(a0,r)}Z" fill="${i<v?'var(--primary)':'var(--inset)'}" stroke="${i<v?'none':'var(--border-strong)'}" stroke-dasharray="${i<v?'0':'3 3'}"/>`; }).join('');
  return `<svg viewBox="0 0 220 112" width="220" height="112" role="img" aria-label="${v} de ${g} ATs">${segs}<text x="110" y="96" text-anchor="middle" font-family="Host Grotesk" font-weight="700" font-size="34" fill="var(--heading)">${v}<tspan font-size="16" fill="var(--muted)"> de ${g}</tspan></text></svg>`;
}
const hbar = (label, v, max, right, muted=false) => `<div class="hbar"><span class="heading dense" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${label}</span><div class="bar"><i class="${muted?'muted':''}" style="width:${Math.max(2,v/max*100)}%"></i></div><span class="dense nowrap num">${right}</span></div>`;

SCREENS.painel = {
  title:'Painel semanal',
  eyebrow: () => `Reunião de Outbound · ${W.n} · ${W.dates}`,
  sub: () => `A equipe está <b class="heading">a 3 ATs da meta</b> com ${D.today.businessDaysLeft} dias úteis pela frente.`,
  actions: () => `${selectHtml('pn-c', D.cycles.map(c=>c.code), '26.2', 'input-sm')}${selectHtml('pn-w', D.weeks.map(w=>[w.n,`${w.n} · ${w.dates}`]), 'S08', 'input-sm')}${selectHtml('pn-h', [['','Todos os hunters'],...D.hunters.map(h=>[h,P(h).name])], '', 'input-sm')}<span class="partial">parcial · até 27/11</span>`,
  body: ctx => {
    if(ctx.st==='vazio') return empty('layout-dashboard','Semana ainda sem dados','Os números aparecem a partir do primeiro toque registrado na semana.');
    const maxS = Math.max(...D.sectorAts.map(s=>s[1]));
    const best = HW.find(h=>h.id===D.ranking[0].id);
    const lateList = HW.filter(h=>h.late).sort((a,b)=>b.late-a.late);
    const share = W.atGoal / D.hunters.length;
    return `
    <div class="grid" style="grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);align-items:stretch">
      <section class="kpi lead" style="padding:18px 20px;flex-direction:row;align-items:center;gap:20px;flex-wrap:wrap"><div style="width:260px">${gauge(9, W.atGoal)}</div>
        <div class="stack-sm" style="flex:1;min-width:180px"><span class="k-label">Estamos no ritmo da meta de ATs?</span><b class="heading" style="font:700 22px/28px var(--font-display)">Faltam 3 · ${D.today.businessDaysLeft} dias úteis</b>${signal('near')}<span class="dense muted">Ritmo da semana: 3,0 ATs por dia útil. Para bater a meta, 1,5 por dia.</span></div></section>
      <div class="grid g2" style="gap:12px">
        <a class="kpi" href="#ats" style="text-decoration:none"><span class="k-label">ATs que avançaram</span><span class="k-value" style="font-size:32px;line-height:38px">1</span><span class="k-foot">Aprofundamento ou Proposta</span></a>
        <a class="kpi" href="#envios" style="text-decoration:none"><span class="k-label">Retomadas na semana</span><span class="k-value" style="font-size:32px;line-height:38px">7</span><span class="k-foot">vencem até 28/11 ${ic('arrow-right')}</span></a>
        <a class="kpi ${D.reconcile.length?'alert':''}" href="#conciliacao" style="text-decoration:none"><span class="k-label">Na fila de conciliação</span><span class="k-value" style="font-size:32px;line-height:38px">${D.reconcile.length}</span><span class="k-foot">Conciliar ${ic('arrow-right')}</span></a>
        <div class="kpi" style="background:var(--raised)"><span class="k-label">Hunter da semana</span><span class="row" style="gap:8px;margin-top:4px">${av(best.id,'lg')}<b class="heading">${P(best.id).name}</b></span><span class="k-foot">${D.ranking[0].pts} pts · ${best.ats} ATs · pontuação provisória</span></div>
      </div></div>

    <div class="grid g2">
      <section class="panel"><div class="panel-head"><div><h2>Quais setores mais marcaram AT?</h2><p>ATs da semana pelo setor da empresa, com o volume de abordagens.</p></div></div>
        <div class="stack" style="gap:10px">${D.sectorAts.map(([s,a,v])=>hbar(s, a, maxS, `${a} AT${a>1?'s':''} <span class="muted">· ${v} abordagens</span>`)).join('')}</div>
        <div class="sep" style="margin:18px 0 14px"></div><h3>Destaques do ciclo</h3><p class="dense muted" style="margin:2px 0 10px">O que está convertendo mais, com o volume.</p>
        <div class="stack-sm">${D.highlights.map(h=>`<div class="row-between inset" style="padding:8px 12px"><span class="dense muted">${h.label}</span><span style="text-align:right"><b class="heading">${h.value}</b> <span class="caption muted">${h.detail}</span></span></div>`).join('')}</div></section>
      <section class="panel"><div class="panel-head"><div><h2>ATs por hunter</h2><p>A meta é da equipe. A parte de cada um (${fmt(share)}) é só referência.</p></div></div>
        <div class="table-wrap" style="border:0;background:none"><table class="t"><thead><tr><th>Hunter</th><th>Setor</th><th class="r">ATs</th><th style="width:40%">vs. referência</th></tr></thead><tbody>
        ${HW.map(h=>`<tr><td><span class="row" style="gap:8px">${av(h.id)}<b class="heading">${P(h.id).short}</b></span></td><td>${h.sector}</td><td class="r num heading"><b>${h.ats}</b></td><td>${meter(h.ats, share, h.ats>=share?'ok':'')}</td></tr>`).join('')}
        <tr><td colspan="2" class="muted">Sem hunter (conciliação)</td><td class="r num">1</td><td></td></tr></tbody></table></div></section></div>

    <div class="grid g2">
      <section class="panel"><div class="panel-head"><div><h2>Quem está atrasado na cadência?</h2><p>Atrasados agora e % de toques feitos no dia na semana.</p></div></div>
        <div class="stack-sm">${lateList.map(h=>{ const sev = h.late>=5?['b-danger','Alta']:h.late>=2?['b-warn','Média']:['b-outline','Baixa']; return `<div class="row-between inset" style="padding:9px 12px"><span class="row"><span class="badge ${sev[0]}" style="width:58px;justify-content:center">${sev[1]}</span>${av(h.id)}<b class="heading">${P(h.id).short}</b><span class="dense muted">${h.late} atrasados hoje</span></span><span class="dense ${h.onTime<80?'danger-text':'muted'}">${h.onTime}% no dia</span></div>`; }).join('')}</div></section>
      <section class="panel"><div class="panel-head"><div><h2>Todo mundo cumpriu a prospecção?</h2><p>Meta de ${W.empGoal} empresas por hunter nesta semana.</p></div></div>
        <div class="stack-sm">${HW.map(h=>{ const k = sigKind(h.emp, W.empGoal); return `<div class="grid" style="grid-template-columns:110px minmax(0,1fr) 64px 90px;align-items:center;gap:12px"><span class="row" style="gap:8px">${av(h.id)}<b class="heading dense">${P(h.id).short}</b></span>${meter(h.emp, W.empGoal, k)}<span class="dense num">${h.emp} de ${W.empGoal}</span>${signal(k)}</div>`; }).join('')}</div></section></div>

    <section class="panel"><div class="panel-head"><div><h2>Taxa de resposta por toque</h2><p>No ciclo até agora: na semana a amostra é pequena demais para comparar passos.</p></div>${seg('rateBy',[['toque','Por toque'],['canal','Por canal'],['modelo','Por modelo']],(SCREENS.painel.ui||{}).rateBy||'toque')}</div>
      <div class="table-wrap" style="border:0;background:none"><table class="t"><thead><tr><th>Passo</th><th style="width:34%">Resposta</th><th></th><th>Positiva</th></tr></thead><tbody>
      ${D.stepRates.map(r=>`<tr><td>${chBadge(D.steps.find(s=>s.name===r.step))}</td><td><div class="meter"><i style="width:${pctNum(r.resp,r.base)*5}%;background:var(--${r.ch})"></i></div></td><td class="nowrap num">${pct(r.resp, r.base)}</td><td class="nowrap num">${pct(r.pos, r.base)}</td></tr>`).join('')}</tbody></table></div>
      <p class="caption subtle" style="margin-top:8px">Barras na escala de 0 a 20%.</p></section>

    <div class="grid g2">${[['Resposta positiva → AT e prospect → AT por setor','sector'],['Por persona','persona']].map(([t,k])=>`<section class="panel"><div class="panel-head"><div><h2>${t}</h2><p>Persona e setor corrigidos pelo hunter, não a sugestão.</p></div></div>
      <div class="table-wrap" style="border:0;background:none"><table class="t"><thead><tr><th>${k==='sector'?'Setor':'Persona'}</th><th class="r">Positiva → AT</th><th class="r">Prospect → AT</th></tr></thead><tbody>${D.conversion[k].map(([n,a,p,v])=>`<tr><td class="heading">${n}</td><td class="r nowrap num">${pct(a,p)}</td><td class="r nowrap num">${pct(a,v)}</td></tr>`).join('')}</tbody></table></div></section>`).join('')}</div>

    <section class="panel"><div class="panel-head"><div><h2>ATs da semana que avançaram</h2><p>Chegaram em Aprofundamento ou Proposta no Pipedrive.</p></div><span class="badge b-ok">1 de 9 · 11,1%</span></div>
      <div class="row-between inset"><div><b class="heading">André Saraiva · Rede Bom Preço</b><div class="dense muted">Ana Ribeiro · CN Gabriel Lima · AT realizada em 26/11</div></div><span class="badge b-primary">AT Aprofundamento Marcada</span></div></section>`;
  }
};

/* ---------- Hunters ---------- */
function hunterDrawer(h){
  const weeks = [[1,6],[0,8],[2,9],[1,10],[0,10],[2,10],[1,9],[h.ats,h.emp]];
  return { title:P(h.id).name, sub:`${P(h.id).roles.join(' · ')} · alocada em ${h.sector} nesta semana`, body:`
    <section class="stack-sm"><h3>Evolução por semana</h3><div class="grid" style="grid-template-columns:repeat(8,minmax(0,1fr));gap:6px;align-items:end;height:120px">${weeks.map(([a,e],i)=>`<div style="display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end"><span class="caption heading">${a}</span><div style="width:100%;height:${a*28+4}px;background:${i===7?'var(--primary)':'var(--primary-soft)'};border-radius:4px"></div><span class="caption subtle">S0${i+1}</span></div>`).join('')}</div><p class="caption subtle">ATs por semana. S08 parcial.</p></section>
    <section class="stack-sm"><h3>Conversão por toque</h3>${D.stepRates.slice(0,4).map((r,i)=>`<div class="row-between dense">${chBadge(D.steps[i])}<span class="num">${pct(Math.round(r.resp/3), Math.round(r.base/5))}</span></div>`).join('')}</section>
    <section class="stack-sm"><h3>Atrasados agora (${h.late})</h3>${h.late?D.queue.filter(q=>q.late).map(q=>`<div class="row-between inset dense"><b class="heading">${esc(q.name)}</b><span class="badge b-danger">${D.steps.find(s=>s.id===q.step).name} · previsto ${q.planned}</span></div>`).join(''):'<p class="dense muted">Nada atrasado.</p>'}</section>
    <section class="stack-sm"><h3>ATs do ciclo</h3><p class="dense muted">${h.ats+9} ATs no ciclo · ${h.ats} nesta semana. <a href="#ats">Ver em ATs</a></p></section>` };
}
SCREENS.hunters = {
  title:'Hunters', sub:`Como cada hunter está cumprindo as obrigações em ${W.n}. Clique para ver a ficha.`,
  actions: () => `<span class="partial">parcial · até 27/11</span>`,
  body: () => `<div class="table-wrap"><table class="t"><thead><tr><th>Hunter</th><th>Setor alocado</th><th>Empresas</th><th class="r">Toques</th><th class="r">% no dia</th><th class="r">Atrasados</th><th class="r">Respostas</th><th class="r">ATs</th><th class="r">Avanços</th><th>Situação</th></tr></thead><tbody>
    ${HW.map(h=>{ const k = h.emp>=W.empGoal && h.late===0 ? 'ok' : (h.emp>=W.empGoal*0.7 && h.late<5) ? 'near' : 'low'; return `<tr class="click" data-act="hOpen" data-id="${h.id}"><td><span class="row" style="gap:8px">${av(h.id)}<b class="heading">${P(h.id).name}</b></span></td><td>${h.sector}</td>
      <td style="min-width:130px"><div class="row-between dense"><span class="num">${h.emp} de ${W.empGoal}</span></div>${meter(h.emp,W.empGoal,sigKind(h.emp,W.empGoal))}</td><td class="r num">${h.touchesDone} / ${h.touchesPlan}</td><td class="r num ${h.onTime<80?'danger-text':''}">${h.onTime}%</td><td class="r num ${h.late?'danger-text':''}">${h.late}</td><td class="r num">${h.resp} <span class="subtle">(${h.pos} pos.)</span></td><td class="r num heading"><b>${h.ats}</b></td><td class="r num">${h.adv}</td><td>${signal(k)}</td></tr>`; }).join('')}
  </tbody></table></div><p class="caption subtle">Situação: Na meta = empresas na meta e nenhum toque atrasado. Perto = até 30% abaixo ou com poucos atrasados. Abaixo = o resto.</p>`
};
ACT.hOpen = el => openDrawer(hunterDrawer(HW.find(h=>h.id===el.dataset.id)));

/* ---------- Competição ---------- */
SCREENS.competicao = {
  title:'Competição', sub:'Ranking individual. Os hunters não veem esta tela.',
  actions: () => `${seg('period',[['ciclo','Ciclo 26.2'],['hacka','Hackathon 26.2 (encerrado)']],(SCREENS.competicao.ui||{}).period||'ciclo')}`,
  body: ctx => {
    const closed = (SCREENS.competicao.ui||{}).period==='hacka';
    const top = Math.max(...D.ranking.map(r=>r.pts));
    const table = (title, sub, data) => `<section class="panel"><div class="panel-head"><div><h2>${title}</h2><p>${sub}</p></div></div><div class="stack-sm">${data.map((r,i)=>`<div class="grid" style="grid-template-columns:28px 150px minmax(0,1fr) 120px;gap:12px;align-items:center"><b class="heading num" style="font-family:var(--font-display);font-size:18px">${i+1}º</b><span class="row" style="gap:8px">${av(r.id)}<b class="heading dense">${P(r.id).name}</b></span><div class="hbar" style="grid-template-columns:minmax(0,1fr)"><div class="bar"><i style="width:${r.pts/top*100}%;${i?'background:var(--primary-soft);box-shadow:inset 0 0 0 1px var(--primary-border)':''}"></i></div></div><span class="dense num" style="text-align:right"><b class="heading">${r.pts} pts</b> <span class="muted">· ${r.ats} ATs</span></span></div>`).join('')}</div></section>`;
    const alt = D.ranking.map(r=>({...r, pts: r.pts + (r.id==='carla'?19:r.id==='ana'?2:4)})).sort((a,b)=>b.pts-a.pts);
    return `<section class="panel" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:20px;align-items:center;border-color:var(--fg)">
      <span class="tl-ico ok" style="width:56px;height:56px">${ic('trophy')}</span><div><span class="dense muted">Hunter da semana · ${W.n}</span><h2 style="font-size:26px;line-height:32px">Bruno Tavares</h2><p class="dense muted">2 ATs (1 realizada), 5 respostas positivas, 100% dos toques no dia.</p></div><div style="text-align:right"><b class="heading" style="font:700 40px/44px var(--font-display)">58</b><div class="dense muted">pontos na semana</div></div></section>
    ${closed ? `<div class="grid g2">${table('Placar oficial','Foto do fechamento em 03/10. Não muda mais.', D.ranking)}${table('Maturação atual','Ao vivo: ATs do hackathon que ainda avançam no Pipedrive.', alt)}</div>` : table('Ranking do ciclo','Pontuação acumulada até 27/11.', D.ranking)}
    <section class="panel"><div class="panel-head"><div><h2>Como a pontuação é calculada</h2><p>Regra provisória: os pesos ainda vão ser definidos pelo LO.</p></div>${ctx.roles.includes('LO')?`<button class="btn btn-secondary btn-sm">${ic('sliders-horizontal')}Editar pesos</button>`:''}</div>
      <div class="grid" style="grid-template-columns:repeat(5,minmax(0,1fr));gap:10px">${D.scoring.map(([k,v])=>`<div class="inset"><b class="heading" style="font:700 22px/28px var(--font-display)">${fmt(v)}</b><div class="dense muted">${k}</div></div>`).join('')}</div></section>`;
  }
};

/* ---------- Testes A/B ---------- */
function variant(label, v, other){
  const rate = pctNum(v.resp, v.sent), oRate = pctNum(other.resp, other.sent), lead = rate > oRate;
  return `<div class="card stack-sm" style="${lead?'border-color:var(--primary-border)':''}"><div class="row-between"><b class="heading">Variante ${label}</b><span class="av-stack">${v.hunters.map(h=>av(h)).join('')}</span></div>
    <div class="grid g3" style="gap:8px">${[['Resposta',v.resp,v.sent],['Positivas',v.pos,v.sent],['ATs',v.ats,v.sent]].map(([k,a,b])=>`<div><div class="caption muted">${k}</div><b class="heading" style="font:700 22px/28px var(--font-display)">${fmt(pctNum(a,b).toFixed(1))}%</b><div class="caption muted">${a} de ${b}</div></div>`).join('')}</div></div>`;
}
SCREENS['testes-ab'] = {
  title:'Testes A/B', sub:'Mesma cadência, mensagens diferentes. Cada hunter fica numa variante pela alocação.',
  actions: ctx => ctx.roles.includes('LO') ? `<button class="btn btn-primary" data-act="abNew">${ic('plus')}Criar teste</button>` : '',
  body: ctx => ctx.st==='vazio' ? empty('flask-conical','Nenhum teste ainda','Crie um teste para comparar duas versões das mensagens.') : D.abTests.map(t=>`<section class="panel"><div class="panel-head"><div><div class="row"><h2>${esc(t.name)}</h2><span class="badge pill ${t.status==='Encerrado'?'':'b-li'}">${t.status}</span></div><p>${esc(t.desc)} · ${t.weeks}</p></div></div>
    <div class="grid g2">${variant('A', t.A, t.B)}${variant('B', t.B, t.A)}</div>
    <div class="banner" style="margin-top:12px">${ic('triangle-alert')}<span class="grow">Amostra pequena: ${t.A.ats+t.B.ats} ATs no total. A diferença em ATs ainda pode ser acaso; use a taxa de resposta como sinal principal.</span></div>
    <div class="field" style="margin-top:12px"><label for="ab-c-${t.id}">Conclusão</label><textarea class="textarea" id="ab-c-${t.id}" rows="2" ${ctx.roles.includes('LO')?'':'readonly'} placeholder="${ctx.roles.includes('LO')?'Escreva a conclusão quando encerrar o teste':'Ainda sem conclusão'}">${esc(t.conclusion||'')}</textarea></div></section>`).join('')
};
ACT.abNew = () => openDialog({ title:'Criar teste A/B', sub:'As variantes usam a mesma estrutura de cadência; só o texto muda.', wide:true, body:`
  <div class="grid g2"><div class="field" style="grid-column:1/-1"><label for="ab-n">Nome</label><input class="input" id="ab-n" placeholder="Ex.: Abertura com pergunta"></div>
  <div class="field" style="grid-column:1/-1"><label for="ab-d">Descrição</label><textarea class="textarea" id="ab-d" rows="2"></textarea></div>
  <div class="field"><label for="ab-s">Semana inicial</label>${selectHtml('ab-s', D.weeks.slice(8).map(w=>w.n), 'S09')}</div><div class="field"><label for="ab-e">Semana final</label>${selectHtml('ab-e', D.weeks.slice(8).map(w=>w.n), 'S11')}</div></div>
  <div class="grid g2">${['A','B'].map(v=>`<div class="card stack-sm"><b class="heading">Variante ${v}</b><span class="dense muted">Mensagens: ${v==='A'?'atuais (padrão)':'copiar das atuais e editar em Cadência e mensagens'}</span><span class="label">Hunters</span><div class="row">${D.hunters.map((h,i)=>`<label class="check dense"><input type="checkbox" ${(v==='A')===(i%2===0)?'checked':''}>${P(h).short}</label>`).join('')}</div></div>`).join('')}</div>`,
  foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-primary" data-act="abSave">Criar teste</button>` });
ACT.abSave = () => { closeDialog(); toast('Teste criado. As variantes entram na alocação de S09.'); };
}
