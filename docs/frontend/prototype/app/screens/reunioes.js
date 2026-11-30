/* 5.8 ATs · 5.9 Conciliação de ATs · 5.10 Modelos de mensagem */
{
const { ic, esc, C, P, av, statusBadge, toast, openDialog, closeDialog, openDrawer, closeDrawer, celebrate, empty, selectHtml, seg, rawMsg, renderMsg, chBadge, meter } = UI;
const AT = { items: D.ats.map(a=>({...a})), teamCount:9 };
const FICHA = `Ficha de AT - NTec
Prospect: Lucas Ferreira
Empresa: TransVale Logística
Cargo: CEO
Data: 28/11 às 09:30
Canal: WhatsApp
Hunter: Ana Ribeiro
CN: Helena Costa
Contexto: frota de 80 caminhões, controle de entregas em planilha.`;

window.openRegisterAT = (pre={}) => {
  const tab = pre.tab || 'ficha';
  const body = tab==='ficha' ? `<div class="field"><label for="at-f">Ficha de AT do WhatsApp</label><textarea class="textarea mono" style="font-size:13px" rows="8" id="at-f">${pre.filled?esc(FICHA):''}</textarea><span class="hint">Cole a mensagem inteira, começando por “Ficha de AT -”.</span></div>
    ${pre.filled?`<div class="inset stack-sm"><div class="row-between"><b class="heading dense">Lido da ficha</b><span class="badge b-ok">${ic('check')}7 de 8 campos</span></div>
      <div class="grid g2 dense" style="gap:6px 16px">${[['Prospect','Lucas Ferreira'],['Empresa','TransVale Logística'],['Cargo','CEO'],['Data e hora','28/11 às 09:30'],['Canal','WhatsApp'],['Hunter','Ana Ribeiro'],['CN','Helena Costa']].map(([k,v])=>`<div><span class="muted">${k}:</span> <b class="heading">${v}</b></div>`).join('')}
      <div><span class="muted">Abordagem:</span> <span class="ok-text">${ic('link')} encontrada (Ana · WhatsApp 1)</span></div></div>
      <div class="field"><label for="at-tp">Tipo</label>${selectHtml('at-tp',['Diagnóstico','Aprofundamento'],'Diagnóstico')}<span class="hint warn-text">Não veio na ficha. Confira.</span></div></div>`:`<button class="btn btn-secondary" data-act="atSample">${ic('clipboard-paste')}Colar exemplo</button>`}`
  : `<div class="field"><label for="at-c">Contato</label><div class="search"><span>${ic('search')}</span><input class="input" id="at-c" value="${esc(pre.name?`${pre.name} · ${pre.company}`:'')}" placeholder="Busque nas suas abordagens"></div></div>
    <div class="grid g2"><div class="field"><span class="label">Tipo</span>${seg('attype',[['d','Diagnóstico'],['a','Aprofundamento']],'d')}</div><div class="field"><label for="at-ch">Canal</label>${selectHtml('at-ch',['WhatsApp','LinkedIn','Ligação','E-mail'],'WhatsApp')}</div>
    <div class="field"><label for="at-d">Data</label><input type="date" class="input" id="at-d" value="2025-11-28"></div><div class="field"><label for="at-h">Hora</label><input type="time" class="input" id="at-h" value="09:30"></div>
    <div class="field" style="grid-column:1/-1"><label for="at-cn">CN</label>${selectHtml('at-cn',[['gabriel','Gabriel Lima'],['helena','Helena Costa']],'helena')}</div></div>`;
  openDialog({ title:'Registrar AT', sub:'A AT conta na semana em que é registrada (S08).', wide:true,
    body:`<div class="tabs" role="tablist"><button class="tab ${tab==='ficha'?'on':''}" data-act="atTab" data-t="ficha">${ic('clipboard-paste')}Colar Ficha</button><button class="tab ${tab==='manual'?'on':''}" data-act="atTab" data-t="manual">${ic('pencil')}Manual</button></div>${body}`,
    foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-primary" data-act="atSave" ${tab==='ficha'&&!pre.filled?'disabled':''}>${ic('calendar-check')}Registrar AT</button>` });
  window._atPre = pre;
};
ACT.atTab = el => window.openRegisterAT({...window._atPre, tab:el.dataset.t});
ACT.atSample = () => window.openRegisterAT({...window._atPre, tab:'ficha', filled:true});
ACT.atSave = () => { const pre = window._atPre||{}; closeDialog(); AT.teamCount++; pre.onSaved && pre.onSaved();
  celebrate('AT marcada!', `${esc(pre.name||'Lucas Ferreira')} · ${esc(pre.company||'TransVale Logística')} · 28/11 às 09:30. A equipe chegou a ${AT.teamCount} de ${D.week.atGoal} ATs na semana.`); };

function atDrawer(a){
  const locked = a.pdCard;
  return { title:`${esc(a.prospect)}`, sub:`${esc(a.company)} · AT de ${a.type}`, body:`
    <div class="grid g2 dense" style="gap:10px 16px">${[['Registrada em',`${a.reg} (conta em S08)`],['Reunião',`${a.meet}${a.was?` <span class="badge b-warn">era ${a.was}</span>`:''}`],['Hunter',a.hunter?P(a.hunter).name:'<span class="warn-text">não identificado</span>'],['CN',P(a.cn).name],['Canal',a.channel],['Status',statusBadge(a.status)],['Etapa no Pipedrive',esc(a.pd)],['Card',a.pdCard?`<a href="#ats">${ic('external-link')} Abrir no Pipedrive</a>`:'sem card']].map(([k,v])=>`<div><div class="muted caption">${k}</div><div class="heading">${v}</div></div>`).join('')}</div>
    ${a.reconcile?`<div class="banner">${ic('git-merge')}<span class="grow">Esta AT veio da skill sem contato identificado e está na fila de conciliação.</span><a class="btn btn-secondary btn-sm" href="#conciliacao">Conciliar</a></div>`:''}
    <div class="stack-sm"><h3>Ações</h3>${locked?`<div class="banner info">${ic('lock')}<span class="grow">Esta AT tem card no Pipedrive, então o status vem de lá. Atualize o card e a mudança aparece aqui na próxima sincronização.</span></div>`:''}
      <div class="row"><button class="btn btn-secondary" ${locked?'disabled':''} data-act="atStatus" data-s="Realizada" data-id="${a.id}">${ic('circle-check')}Marcar realizada</button><button class="btn btn-secondary" ${locked?'disabled':''} data-act="atStatus" data-s="Remarcada" data-id="${a.id}">${ic('calendar-clock')}Remarcar</button><button class="btn btn-secondary" ${locked?'disabled':''} data-act="atStatus" data-s="No-show" data-id="${a.id}">${ic('user-x')}No-show</button><button class="btn btn-danger-ghost" ${locked?'disabled':''} data-act="atStatus" data-s="Cancelada" data-id="${a.id}">Cancelar AT</button></div></div>
    <div class="sep"></div><div class="stack-sm"><h3>Histórico</h3><div class="timeline">${(a.was?D.atHistory:[D.atHistory[0], D.atHistory[2]]).concat(a.status==='Realizada'?[{what:'Realizada',when:a.meet,who:P(a.cn).name,icon:'circle-check',tone:'ok',note:'confirmada pelo Pipedrive'}]:[]).map(h=>`<div class="tl-item"><span class="tl-ico ${h.tone}">${ic(h.icon)}</span><div><b class="heading dense">${h.what}</b><div class="caption muted">${esc(h.note)} · ${esc(h.who)}</div></div><span class="caption subtle">${h.when}</span></div>`).join('')}</div></div>` };
}
SCREENS.ats = {
  title:'ATs',
  sub: ctx => ctx.hunter ? 'Suas ATs. Depois que a AT é marcada, o Pipedrive passa a ser a fonte da verdade.' : 'ATs do ciclo. Depois que a AT é marcada, o Pipedrive passa a ser a fonte da verdade.',
  actions: ctx => `${seg('period',[['semana','S08'],['ciclo','Ciclo 26.2']], (SCREENS.ats.ui||{}).period||'semana')}${ctx.hunter?`<button class="btn btn-primary" data-act="atNew">${ic('plus')}Registrar AT</button>`:''}`,
  body: ctx => {
    const cycle = (SCREENS.ats.ui||{}).period==='ciclo';
    let list = AT.items; if(ctx.hunter) list = list.filter(a=>a.hunter==='ana');
    if(ctx.st==='vazio') list = [];
    const n = s => list.filter(a=>a.status===s).length, mult = cycle ? 6 : 1;
    const strip = [['ATs marcadas',list.length*mult],['Realizadas',n('Realizada')*mult+(cycle?14:0)],['No-show',n('No-show')*mult,true],['Remarcadas',n('Remarcada')*mult],['Canceladas',n('Cancelada')*mult]];
    return `<div class="kpi-strip">${strip.map(([l,v,al])=>`<div class="${al&&v?'alert':''}"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('')}</div>
    ${list.length?`<div class="table-wrap"><table class="t"><thead><tr><th class="sort">Registro ${ic('arrow-down-up')}</th><th>Reunião</th><th>Prospect · empresa</th>${ctx.hunter?'':'<th>Hunter</th>'}<th>CN</th><th>Status</th><th>Etapa no Pipedrive</th><th></th></tr></thead><tbody>
    ${list.map(a=>`<tr class="click" data-act="atOpen" data-id="${a.id}"><td class="num">${a.reg}</td><td class="nowrap num">${a.meet}${a.was?` <span class="caption warn-text">era ${a.was}</span>`:''}</td><td><div class="name">${esc(a.prospect)}</div><div class="sub">${esc(a.company)}</div></td>${ctx.hunter?'':`<td>${a.hunter?`<span class="row" style="gap:6px">${av(a.hunter)}${P(a.hunter).short}</span>`:'<span class="warn-text">—</span>'}</td>`}<td>${P(a.cn).short}</td><td>${statusBadge(a.status)}</td><td class="dense">${esc(a.pd)}</td><td>${a.reconcile?`<span class="badge b-warn">${ic('git-merge')}Na fila de conciliação</span>`:''}</td></tr>`).join('')}
    </tbody></table></div>`:empty('calendar-check','Nenhuma AT nesta semana','Quando você marcar uma AT, registre aqui colando a Ficha de AT.', ctx.hunter?`<button class="btn btn-primary" data-act="atNew">Registrar AT</button>`:'')}
    <p class="caption subtle">A AT conta na semana em que foi registrada; remarcar não conta de novo. Cancelada e no-show continuam contando, mas valem menos na pontuação.</p>`;
  }
};
ACT.atNew = () => window.openRegisterAT({});
ACT.atOpen = el => openDrawer(atDrawer(AT.items.find(a=>a.id===el.dataset.id)));
ACT.atStatus = el => { const a = AT.items.find(x=>x.id===el.dataset.id); a.status = el.dataset.s; closeDrawer(); App.render(); toast(`AT de ${esc(a.prospect)}: ${el.dataset.s.toLowerCase()}.`); };

/* ---------- Conciliação ---------- */
const REC = { items: D.reconcile.map(r=>({...r})) };
SCREENS.conciliacao = {
  title:'Conciliação de ATs', sub:'ATs que chegaram pela skill (nome + empresa) e que o sistema não ligou sozinho a uma abordagem.',
  body: ctx => {
    const list = ctx.st==='vazio' ? [] : REC.items;
    if(!list.length) return empty('circle-check','Nenhuma AT para conciliar','Todas as ATs recebidas estão ligadas a uma abordagem.');
    return `<div class="stack">${list.map(r=>`<section class="panel"><div class="panel-head"><div><div class="row"><h2>${esc(r.name)} · ${esc(r.company)}</h2><span class="badge b-outline">via skill · ${r.date}</span></div>
      <p>Hunter: ${r.hunter?`<b class="heading">${P(r.hunter).name}</b>`:'<span class="warn-text">não identificado pela skill</span>'}</p></div>
      ${r.hunter?'':`<div class="row"><label class="dense" for="dh-${r.id}">Definir hunter</label>${selectHtml('dh-'+r.id,[['','Escolha'],...D.hunters.map(h=>[h,P(h).name])],'','input-sm')}</div>`}</div>
      <div class="stack-sm"><span class="label">Abordagens parecidas</span>${r.suggestions.map((s,i)=>`<div class="card" style="display:grid;grid-template-columns:minmax(0,1fr) 180px auto;gap:16px;align-items:center">
        <div><b class="heading">${esc(s.contact)}</b> <span class="muted">· ${esc(s.company)}</span><div class="dense muted row" style="gap:6px;margin-top:2px">${av(s.hunter)}${P(s.hunter).name} · último toque: ${esc(s.last)}</div></div>
        <div><div class="row-between dense"><span class="muted">Semelhança</span><b class="${s.sim>=85?'ok-text':s.sim>=70?'warn-text':'muted'}">${s.sim}% · ${s.sim>=85?'alta':s.sim>=70?'média':'baixa'}</b></div>${meter(s.sim,100,s.sim>=85?'ok':s.sim>=70?'near':'low')}</div>
        <button class="btn ${i===0?'btn-primary':'btn-secondary'} btn-sm" data-act="recLink" data-id="${r.id}">${ic('link')}Vincular a esta abordagem</button></div>`).join('')}
      <div class="row"><button class="btn btn-ghost btn-sm" data-act="recSearch" data-id="${r.id}">${ic('search')}Escolher outra abordagem</button></div></div></section>`).join('')}</div>`;
  }
};
ACT.recLink = el => { const r = REC.items.find(x=>x.id===el.dataset.id); const before = REC.items.slice(); REC.items = REC.items.filter(x=>x!==r); D.reconcile.splice(D.reconcile.findIndex(x=>x.id===r.id),1); App.render(); toast(`AT de ${esc(r.name)} vinculada.`, { undo:()=>{ REC.items = before; D.reconcile.push(r); App.render(); } }); };
ACT.recSearch = el => openDialog({ title:'Escolher outra abordagem', body:`<div class="search"><span>${ic('search')}</span><input class="input" placeholder="Nome do contato ou empresa" value="Pedro"></div><div class="stack-sm">${['Pedro Henrique Lima · Grupo Ferraz Alimentos · Diego','Pedro Antunes Filho · Mercadão Central · Carla'].map(t=>`<button class="btn btn-secondary" style="justify-content:flex-start" data-act="closeDialog">${esc(t)}</button>`).join('')}</div>` });

/* ---------- Modelos ---------- */
const sample = { name:'Marina Coelho', first:'Marina', cargo:'Gerente de Operações', company:'c1' };
SCREENS.modelos = {
  title:'Modelos de mensagem', sub:'Somente leitura. Mostra qual texto cada combinação usa e de onde ele vem. Só o LO edita, em Cadência e mensagens.',
  body: () => `<div class="grid" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:10px">
    <div class="field"><label for="m-s">Setor</label>${selectHtml('m-s', D.sectors.filter(s=>s.active).map(s=>s.name), 'Saúde')}</div>
    <div class="field"><label for="m-ss">Subsetor</label>${selectHtml('m-ss', ['Todos','Hospitais','Clínicas'], 'Hospitais')}</div>
    <div class="field"><label for="m-p">Persona</label>${selectHtml('m-p', D.personas.map(p=>p.name), 'Owner da Operação')}</div>
    <div class="field"><label for="m-st">Passo</label>${selectHtml('m-st', [['','Todos os passos'],...D.steps.filter(s=>s.active).map(s=>[s.id,s.name])], '')}</div></div>
    <p class="dense muted">Prévia com o contato de exemplo <b class="heading">Marina Coelho</b>, Gerente de Operações no Hospital Santa Aurora.</p>
    ${D.steps.filter(s=>s.active).map((s,i)=>{ const origin = ['subsetor','padrão','setor','padrão','padrão'][i]; return `<section class="panel"><div class="panel-head"><div class="row">${chBadge(s)}<span class="code" title="Código do modelo">${s.code}</span><span class="badge ${origin==='padrão'?'b-outline':'b-primary'}" title="De onde vem">vem de: ${origin}${origin!=='padrão'?' · Saúde'+(origin==='subsetor'?' › Hospitais':''):''}</span></div><span class="dense muted">v${[3,2,2,1,1][i]} · editada em ${['20/11','04/11','20/11','13/10','13/10'][i]}</span></div>
      <div class="grid g2"><div class="stack-sm"><span class="label">Texto com variáveis</span><div class="msg-preview">${rawMsg(s.code)}</div></div><div class="stack-sm"><span class="label">Prévia</span><div class="msg-preview">${renderMsg(s.code, sample)}</div></div></div></section>`; }).join('')}`
};
}
