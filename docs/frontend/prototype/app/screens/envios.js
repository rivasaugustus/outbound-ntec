/* 5.2 Envios de hoje + 5.4 Registrar resposta / Retomar depois */
{
const { ic, esc, C, S, chBadge, personaBadge, flagBadge, track, renderMsg, missingFor, toast, openDialog, closeDialog, openDrawer, closeDrawer, celebrate, copyText, empty, selectHtml } = UI;
const Q = { items: D.queue.map(q=>({...q})), done: D.doneToday, total: D.doneToday + D.queue.length, tab:null, open:new Set(), fixing:new Set(), sent:new Set(), ret: D.retomadas.map(r=>({...r})), day:0, celebrated:false };
window.QUEUE_COUNT = () => Q.items.length;
const ACTIVE = D.steps.filter(s=>s.active);
const ordered = list => [...list].sort((a,b)=> (b.late-a.late) || a.planned.localeCompare(b.planned));
const lateCount = () => Q.items.filter(q=>q.late).length;
const missingCount = () => Q.items.filter(q=>missingFor(S(q.step).code, q).length).length;
const tabs = () => [...ACTIVE.map(s=>({ id:s.id, label:s.name, ch:s.ch, n:Q.items.filter(q=>q.step===s.id).length, late:Q.items.filter(q=>q.step===s.id&&q.late).length })), { id:'ret', label:'Retomadas', ch:'ret', n:Q.ret.length, late:Q.ret.filter(r=>r.lateDays).length }];
const currentTab = () => { if(Q.tab) return Q.tab; const t = tabs().find(t=>t.late) || tabs().find(t=>t.n); return t ? t.id : 'li1'; };
const DAYS = { '-1':['Quarta-feira, 26 de novembro','26/11'], '0':[D.today.long, D.today.short], '1':['Sexta-feira, 28 de novembro','28/11'] };

function card(q){
  const s = S(q.step), c = q.company ? C(q.company) : null, miss = missingFor(s.code, q), blocked = miss.length>0;
  const isWa = s.ch==='wa', validPhone = !!q.phone;
  const flags = [...(!c?['sem empresa']:[]), ...(!q.cargo?['sem cargo']:[]), ...(!q.phone?['sem telefone']:[])];
  const sent = Q.sent.has(q.id), open = Q.open.has(q.id), fixing = Q.fixing.has(q.id);
  const firstLine = renderMsg(s.code, q, 'text').replace(/\s*\n\s*/g,' ');
  return `<article class="qcard ${q.late?'late':''}" id="qc-${q.id}" aria-label="${esc(q.name)}">
  <div>
    <div class="q-name"><h3>${esc(q.name)}</h3>
      ${q.late?`<span class="badge b-danger">${ic('clock')}Atrasado · previsto ${q.planned}</span>`:''}
      ${q.round>1?`<span class="badge b-warn">${ic('rotate-ccw')}Rodada ${q.round}</span>`:''}
      ${flags.map(flagBadge).join('')}</div>
    <div class="q-role">${q.cargo?esc(q.cargo):`<span class="subtle">${esc(q.headline||'sem cargo')}</span>`} · ${c?esc(c.name):'<span class="warn-text">sem empresa</span>'}</div>
    <div class="q-meta">${chBadge(s)}${c?`<span>${esc(c.sector)}${c.sub?' › '+esc(c.sub):''}</span>`:''}
      <span class="code" title="${D.templateOrigin[s.code]==='cadência do setor'?'Cadência do setor':'Modelo padrão'} · ${s.code}">${s.code}</span>
      ${personaBadge(q.persona, q.personaOk)}<span class="nowrap">previsto ${q.planned}</span>${track(q.trail, q.round)}</div>
  </div>
  <div class="q-actions">
    <div class="row">
      ${isWa ? `<a class="btn btn-wa ${blocked||!validPhone?'disabled':''}" ${blocked||!validPhone?'aria-disabled="true" tabindex="-1" style="opacity:.45;pointer-events:none"':`href="https://wa.me/55${q.phone.replace(/\D/g,'')}?text=${encodeURIComponent(renderMsg(s.code,q,'text'))}" target="_blank" rel="noopener"`} title="${!validPhone?'Sem telefone válido':blocked?'Complete os dados antes':'Abre o WhatsApp com o texto'}">${ic('message-circle')}Abrir WhatsApp</a>
                <button class="btn btn-secondary btn-icon" data-act="copyMsg" data-id="${q.id}" ${blocked?'disabled':''} aria-label="Copiar mensagem" title="Copiar mensagem">${ic('copy')}</button>`
             : `<button class="btn btn-secondary" data-act="copyMsg" data-id="${q.id}" ${blocked?'disabled title="Complete os dados antes de copiar"':''}>${ic('copy')}Copiar mensagem</button>`}
      ${sent?`<button class="btn btn-done" disabled style="opacity:1">${ic('check')}Enviado</button>`:`<button class="btn btn-primary" data-act="markSent" data-id="${q.id}">${ic('check')}Marcar como enviado</button>`}
    </div>
    <div class="row">
      <button class="btn btn-ghost btn-sm" data-act="toggleMsg" data-id="${q.id}" aria-expanded="${open}">${ic(open?'eye-off':'eye')}${open?'Esconder':'Ver mensagem'}</button>
      <button class="btn btn-ghost btn-sm" data-act="replied" data-id="${q.id}">${ic('reply')}Respondeu</button>
      <button class="btn btn-ghost btn-sm" data-act="moreMenu" data-id="${q.id}" aria-label="Mais ações">${ic('ellipsis')}</button>
    </div>
  </div>
  ${blocked && !fixing ? `<div class="q-full missing-strip" role="note">${ic('triangle-alert')}<span class="grow">A mensagem usa ${miss.join(' e ')}. Complete antes de copiar.</span><button class="btn btn-secondary btn-sm" data-act="fixData" data-id="${q.id}">${ic('pencil')}Completar dados</button></div>`:''}
  ${fixing ? fixForm(q, miss) : ''}
  ${open ? `<div class="q-full msg-preview">${renderMsg(s.code, q)}</div>` : (!blocked ? `<p class="q-full dense subtle" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:-2px">“${esc(firstLine)}”</p>` : '')}
  </article>`;
}
function fixForm(q, miss){
  return `<form class="q-full inset grid" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:start" data-id="${q.id}" id="fix-${q.id}">
    ${miss.includes('empresa')?`<div class="field" style="grid-column:span 2"><label for="fx-c-${q.id}">Empresa</label>${selectHtml('fx-c-'+q.id, [['','Escolha uma empresa cadastrada'],...D.companies.map(c=>[c.id,c.name])], '', 'input-sm')}<span class="hint">Headline: “${esc(q.headline||'')}”</span></div>`:''}
    ${miss.includes('cargo')?`<div class="field" style="grid-column:span 2"><label for="fx-r-${q.id}">Cargo</label><input class="input input-sm" id="fx-r-${q.id}" placeholder="Ex.: Gerente de Operações"></div>`:''}
    <div class="row" style="grid-column:1/-1;justify-content:flex-end"><button type="button" class="btn btn-ghost btn-sm" data-act="cancelFix" data-id="${q.id}">Cancelar</button><button type="button" class="btn btn-primary btn-sm" data-act="saveFix" data-id="${q.id}">Salvar dados</button></div></form>`;
}
function retCard(r){
  const c = C(r.company);
  return `<article class="qcard ${r.lateDays?'late':''}"><div>
    <div class="q-name"><h3>${esc(r.name)}</h3>${r.lateDays?`<span class="badge b-danger">${ic('clock')}Retomar: atrasada ${r.lateDays} dias</span>`:`<span class="badge b-warn">${ic('rotate-ccw')}Retomar hoje</span>`}</div>
    <div class="q-role">${esc(r.cargo)} · ${esc(c.name)}</div>
    <div class="q-meta"><span>${esc(c.sector)}${c.sub?' › '+esc(c.sub):''}</span>${personaBadge(r.persona, r.personaOk)}<span>último toque: ${r.lastStep}</span><span>retomada marcada para ${r.due}</span></div>
    <p class="inset dense" style="margin-top:10px">${ic('info')} <b class="heading">Motivo:</b> ${esc(r.reason)}</p>
  </div><div class="q-actions"><button class="btn btn-primary" data-act="restart" data-id="${r.id}">${ic('rotate-ccw')}Recomeçar cadência (rodada 2)</button>
    <div class="row"><button class="btn btn-ghost btn-sm" data-act="oneOff" data-id="${r.id}">${ic('send')}Registrar contato avulso</button><button class="btn btn-ghost btn-sm" data-act="retDate" data-id="${r.id}">${ic('calendar')}Trocar a data</button><button class="btn btn-danger-ghost btn-sm" data-act="retClose" data-id="${r.id}">Encerrar</button></div></div></article>`;
}
function progress(){
  const pct = Math.round(Q.done/Q.total*100);
  return `<div class="row" style="gap:12px;flex-wrap:nowrap"><div class="progress-big" style="flex:1" role="progressbar" aria-valuenow="${Q.done}" aria-valuemax="${Q.total}" aria-label="Envios feitos"><i style="width:${pct}%"></i></div><span class="dense muted nowrap">${Q.done} de ${Q.total} feitos · atrasados primeiro, depois pela data prevista</span></div>`;
}
function boardCard(q){
  const s = S(q.step), c = q.company?C(q.company):null, miss = missingFor(s.code, q);
  return `<div class="kcard ${q.late?'attn':''}" id="qc-${q.id}"><div class="row-between"><span class="row" style="gap:6px">${q.round>1?'<span class="badge b-warn">Rodada 2</span>':''}${miss.length?'<span class="badge b-warn">dados faltando</span>':''}</span><span class="caption ${q.late?'danger-text':'muted'}">${q.late?'atrasado · ':''}previsto ${q.planned}</span></div>
    <h3>${esc(q.name)}</h3><div class="meta">${esc(q.cargo||q.headline||'sem cargo')}<span class="pipe"></span>${c?esc(c.name):'sem empresa'}</div>${track(q.trail,q.round)}
    <div class="foot"><span class="code" title="${D.templateOrigin[s.code]}">${s.code}</span>${Q.sent.has(q.id)?`<span class="badge b-ok">${ic('check')}Enviado</span>`:`<button class="btn btn-primary btn-sm" data-act="markSent" data-id="${q.id}" ${miss.length?'disabled title="Complete os dados na Fila"':''}>${ic('check')}Enviado</button>`}</div></div>`;
}
SCREENS.envios = {
  title:'Envios de hoje',
  sub: () => `NTec · ${DAYS[Q.day][0]} · ${D.week.n}`,
  states:[['lote','Lote grande (LinkedIn 1)'],['dia-feito','Fila do dia terminada']],
  stats: ctx => (ctx.st==='dia-feito'||ctx.st==='vazio') ? UI.stat(`${Q.total}<small> de ${Q.total}</small>`,'envios feitos','lead') : UI.stat(`${Q.done}<small> de ${Q.total}</small>`,'envios feitos','lead') + UI.stat(lateCount(),'atrasados','alert') + UI.stat(missingCount(),'com dados faltando'),
  tabs: () => { const v = (SCREENS.envios.ui||{}).view||'fila'; return UI.seg('view', [['fila','Fila'],['quadro','Quadro']], v); },
  actions: () => `<div class="seg"><button data-act="day" data-d="-1" aria-label="Dia anterior">${ic('chevron-left')}</button><button class="${Q.day===0?'on':''}" data-act="day" data-d="0">Hoje</button><button data-act="day" data-d="1" aria-label="Próximo dia">${ic('chevron-right')}</button></div>
    <input type="date" class="input input-sm" style="width:150px;border-radius:999px" value="2025-11-${DAYS[Q.day][1].slice(0,2)}" data-chg="pickDay" aria-label="Escolher data">`,
  body: ctx => {
    if(Q.day!==0) return Q.day>0
      ? `<div class="banner info">${ic('calendar')}<span class="grow">Previsão para ${DAYS[1][1]}: 8 envios. Eles entram na fila no dia previsto, e os atrasados de hoje que você não fizer passam para lá.</span><button class="btn btn-light btn-sm" data-act="day" data-d="0">Voltar para hoje</button></div>${tableDay([['LinkedIn 1',3],['WhatsApp 1',2],['LinkedIn 2',1],['WhatsApp 2',1],['LinkedIn 3',1]])}`
      : `<div class="banner neutral">${ic('history')}<span class="grow">Histórico de ${DAYS[-1][1]}: 19 de 21 envios feitos; 2 ficaram atrasados e estão na fila de hoje.</span><button class="btn btn-light btn-sm" data-act="day" data-d="0">Voltar para hoje</button></div>${tableDay([['LinkedIn 1',7],['WhatsApp 1',5],['LinkedIn 2',4],['WhatsApp 2',2],['LinkedIn 3',1]])}`;
    const isEmpty = ctx.st==='vazio' || ctx.st==='dia-feito' || (Q.items.length===0 && Q.ret.length===0);
    if(isEmpty) return `<section class="panel"><div class="empty celebrate" style="border:0;background:none">${UI.mascot(72)}<h2>Fila em dia</h2><p>Você fez todos os ${Q.total} envios previstos para hoje. Amanhã tem 8 na fila.</p><a class="btn btn-light" href="#conversas">${ic('messages-square')}Ver conversas</a></div></section>`;
    const view = (SCREENS.envios.ui||{}).view||'fila';
    if(view==='quadro'){
      const cols = tabs().map(x => { const list = x.id==='ret' ? [] : ordered(Q.items.filter(q=>q.step===x.id)); const late = x.late>0;
        const cards = x.id==='ret' ? Q.ret.map(r=>`<div class="kcard ${r.lateDays?'attn':''}"><span class="badge ${r.lateDays?'b-danger':'b-warn'}" style="align-self:flex-start">${r.lateDays?`atrasada ${r.lateDays} dias`:'Retomar hoje'}</span><h3>${esc(r.name)}</h3><div class="meta">${esc(C(r.company).name)}</div><p class="note">“${esc(r.reason)}”</p><button class="btn btn-secondary btn-sm" data-act="restart" data-id="${r.id}">${ic('rotate-ccw')}Recomeçar (rodada 2)</button></div>`).join('') : list.map(boardCard).join('');
        return UI.col(x.label, ctx.st==='lote'&&x.id==='li1'?'1.284':x.n, cards, late); }).join('');
      return `<section class="panel"><div class="panel-head"><div><h2>Quadro do dia</h2><p>Uma coluna por passo da cadência. Para copiar a mensagem ou completar dados, use a Fila.</p></div></div>${progress()}<div class="board" style="margin-top:14px">${cols}</div></section>`;
    }
    const t = currentTab(), list = t==='ret' ? Q.ret : ordered(Q.items.filter(q=>q.step===t));
    const big = ctx.st==='lote' && t==='li1';
    const tabsHtml = `<div class="tabs" role="tablist">${tabs().map(x=>`<button role="tab" class="tab ${x.id===t?'on':''}" aria-selected="${x.id===t}" data-act="qtab" data-t="${x.id}"><span class="dot ${x.ch}"></span>${x.label}<span class="count ${x.late?'late':''}" title="${x.late?x.late+' atrasados':''}">${ctx.st==='lote'&&x.id==='li1'?'1.284':x.n}</span></button>`).join('')}</div>`;
    const stepName = t==='ret' ? 'Retomadas' : S(t).name;
    const cards = list.length ? list.map(t==='ret'?retCard:card).join('') : empty('circle-check', `Nada em ${stepName} para hoje`, t==='ret'?'Nenhuma retomada vence hoje.':'Os próximos toques deste passo aparecem aqui no dia previsto.');
    const foot = list.length ? `<div class="pager"><span>Mostrando ${big?50:list.length} de ${big?'1.284':list.length}</span>${big?`<button class="btn btn-secondary btn-sm">${ic('chevron-down')}Mostrar mais 50</button>`:''}</div>` : '';
    return `<section class="panel"><div class="stack">${tabsHtml}${progress()}${big?`<div class="banner info">${ic('info')}<span class="grow">LinkedIn 1 tem 1.284 contatos importados esperando o primeiro toque. Para registrar em lote, use <b>Contatos › Marcar LinkedIn 1 como enviado hoje</b>.</span><a class="btn btn-light btn-sm" href="#contatos">Abrir Contatos</a></div>`:''}${cards}${foot}</div></section>
    <details class="panel" style="padding:14px 18px"><summary class="row-between" style="cursor:pointer;list-style:none"><b class="heading">Feitos hoje (${Q.done})</b><span class="muted dense">Desfazer fica disponível até o fim do dia</span></summary>
    <div class="table-wrap" style="margin-top:12px;max-height:240px"><table class="t"><thead><tr><th>Contato</th><th>Toque</th><th>Hora</th><th></th></tr></thead><tbody>
    ${[['Luana Reis','LinkedIn 1','08:41'],['Caio Nogueira','WhatsApp 1','08:52'],['Débora Lins','LinkedIn 2','09:05'],['Fábio Prado','LinkedIn 1','09:07']].map(([n,s,h])=>`<tr><td class="name">${n}</td><td>${chBadge(D.steps.find(x=>x.name===s))}</td><td class="num">${h}</td><td class="r"><button class="btn btn-ghost btn-sm">${ic('undo-2')}Desfazer</button></td></tr>`).join('')}</tbody></table></div></details>`;
  }
};
function tableDay(rows){ return `<div class="table-wrap"><table class="t"><thead><tr><th>Passo</th><th class="r">Envios</th></tr></thead><tbody>${rows.map(([s,n])=>`<tr><td>${chBadge(D.steps.find(x=>x.name===s))}</td><td class="r num">${n}</td></tr>`).join('')}</tbody></table></div>`; }

const find = id => Q.items.find(q=>q.id===id);
ACT.qtab = el => { Q.tab = el.dataset.t; App.render(); };
ACT.day = el => { Q.day = +el.dataset.d; App.render(); };
ACT.pickDay = el => { const d = +el.value.slice(-2); Q.day = d<27?-1:d>27?1:0; App.render(); };
ACT.toggleMsg = el => { const id = el.dataset.id; Q.open.has(id)?Q.open.delete(id):Q.open.add(id); App.render(); };
ACT.fixData = el => { Q.fixing.add(el.dataset.id); App.render(); document.querySelector(`#fix-${el.dataset.id} select, #fix-${el.dataset.id} input`)?.focus(); };
ACT.cancelFix = el => { Q.fixing.delete(el.dataset.id); App.render(); };
ACT.saveFix = el => { const q = find(el.dataset.id); const c = document.getElementById('fx-c-'+q.id), r = document.getElementById('fx-r-'+q.id);
  if(c && !c.value){ c.focus(); toast('Escolha a empresa para continuar.', {error:true}); return; } if(r && !r.value.trim()){ r.focus(); toast('Preencha o cargo para continuar.', {error:true}); return; }
  if(c) q.company = c.value; if(r) q.cargo = r.value.trim(); Q.fixing.delete(q.id); App.render(); toast(`Dados de ${esc(q.first)} atualizados.`); };
ACT.copyMsg = async el => { const q = find(el.dataset.id); const ok = await copyText(renderMsg(S(q.step).code, q, 'text')); toast(ok ? `Mensagem de ${S(q.step).name} copiada.` : 'Não deu para copiar aqui. Use “Ver mensagem” e copie o texto.', {error:!ok}); };
ACT.markSent = el => {
  const q = find(el.dataset.id); const idx = Q.items.indexOf(q); Q.sent.add(q.id); App.render();
  setTimeout(()=>{ const n = document.getElementById('qc-'+q.id); n && n.classList.add('leaving');
    setTimeout(()=>{ Q.items = Q.items.filter(x=>x!==q); Q.sent.delete(q.id); Q.done++; App.render();
      toast(`${S(q.step).name} registrado para ${esc(q.first)}${q.late?' (cumprido atrasado). Os próximos toques andaram junto':''}.`, { undo:()=>{ Q.items.splice(idx,0,q); Q.done--; App.render(); } });
      if(!Q.items.length && !Q.celebrated){ Q.celebrated = true; celebrate('Fila em dia', `Todos os ${Q.total} envios de hoje foram feitos.`); }
    }, 160); }, 380);
};
ACT.moreMenu = el => { const q = find(el.dataset.id); const hasWa = D.steps.some(s=>s.ch==='wa');
  openDialog({ title:esc(q.name), sub:'Mais ações para este contato', body:`<div class="stack-sm">
    <button class="btn btn-secondary" style="justify-content:flex-start" data-act="editData" data-id="${q.id}">${ic('pencil')}Editar dados</button>
    <button class="btn btn-secondary" style="justify-content:flex-start" data-act="later" data-id="${q.id}">${ic('calendar-clock')}Retomar depois</button>
    ${hasWa?`<button class="btn btn-secondary" style="justify-content:flex-start" data-act="noWa" data-id="${q.id}">${ic('phone-off')}Sem WhatsApp (pula os toques de WhatsApp)</button>`:''}
    <button class="btn btn-danger-ghost" style="justify-content:flex-start" data-act="discard" data-id="${q.id}">${ic('user-x')}Descartar contato</button></div>` }); };
ACT.noWa = el => { const q = find(el.dataset.id); closeDialog(); const before = Q.items.slice();
  if(S(q.step).ch==='wa'){ Q.items = Q.items.filter(x=>x!==q); Q.total--; } App.render();
  toast(`Toques de WhatsApp de ${esc(q.first)} pulados. Não contam como pendentes.`, { undo:()=>{ Q.items = before; if(S(q.step).ch==='wa') Q.total++; App.render(); } }); };
ACT.discard = el => { const q = find(el.dataset.id); closeDialog(); const before = Q.items.slice(); Q.items = Q.items.filter(x=>x!==q); Q.total--; App.render();
  toast(`${esc(q.first)} descartado. Saiu da fila.`, { undo:()=>{ Q.items = before; Q.total++; App.render(); } }); };
ACT.editData = el => { const q = find(el.dataset.id) || D.queue.find(x=>x.id===el.dataset.id); closeDialog(); openDrawer(window.contactDrawer(q)); };
ACT.replied = el => { const q = find(el.dataset.id); const sentSteps = D.steps.filter((s,i)=>q.trail[i]==='sent');
  const last = sentSteps[sentSteps.length-1];
  openDialog({ title:'Registrar resposta', sub:`${esc(q.name)} · ${esc(q.cargo||q.headline||'')}`, body:`
    <div class="field"><span class="label">Como foi a resposta?</span><div class="radio-cards" role="radiogroup">
      <label class="radio-card on" data-act="pickResp" data-v="pos">${ic('circle-check')}<span>Positiva<br><span class="caption muted" style="font-weight:600">Vai para Conversas</span></span><input type="radio" name="resp" value="pos" checked hidden></label>
      <label class="radio-card" data-act="pickResp" data-v="neg">${ic('circle-x')}<span>Negativa<br><span class="caption muted" style="font-weight:600">Encerra a abordagem</span></span><input type="radio" name="resp" value="neg" hidden></label></div></div>
    <div class="grid g2"><div class="field"><label for="rs-d">Data</label><input type="date" class="input" id="rs-d" value="2025-11-27"></div>
    <div class="field"><label for="rs-s">Em qual toque veio a resposta</label>${selectHtml('rs-s', [['antes','Antes do primeiro toque'],...sentSteps.map(s=>[s.id,s.name])], last?last.id:'antes')}<span class="hint">Pré-selecionado com o último toque enviado.</span></div></div>`,
    foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-primary" data-act="saveResp" data-id="${q.id}">Registrar resposta</button>` }); };
ACT.pickResp = el => { el.parentElement.querySelectorAll('.radio-card').forEach(x=>x.classList.remove('on','neg')); el.classList.add('on'); if(el.dataset.v==='neg') el.classList.add('neg'); el.querySelector('input').checked = true; };
ACT.saveResp = el => { const q = find(el.dataset.id); const pos = document.querySelector('input[name=resp]:checked').value==='pos'; closeDialog();
  const before = Q.items.slice(); Q.items = Q.items.filter(x=>x!==q); Q.total--; App.render();
  toast(pos?`Resposta positiva registrada. ${esc(q.first)} foi para Conversas.`:`Resposta negativa registrada. Abordagem de ${esc(q.first)} encerrada.`, { undo:()=>{ Q.items = before; Q.total++; App.render(); } }); };
ACT.later = el => { const q = find(el.dataset.id); closeDialog();
  openDialog({ title:'Retomar depois', sub:`${esc(q.name)} sai da fila e volta na aba Retomadas na data escolhida.`, body:`<div class="field"><label for="lt-d">Retomar em</label><input type="date" class="input" id="lt-d" value="2026-01-12"></div>
    <div class="field"><label for="lt-r">Motivo <span class="subtle">(opcional)</span></label><textarea class="textarea" id="lt-r" maxlength="300" rows="3" placeholder="Ex.: pediu para falar depois das férias" data-inp="countChars"></textarea><span class="hint" id="lt-c">0 de 300 caracteres</span></div>`,
    foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-primary" data-act="saveLater" data-id="${q.id}">Agendar retomada</button>` }); };
ACT.countChars = el => { document.getElementById('lt-c').textContent = `${el.value.length} de 300 caracteres`; };
ACT.saveLater = el => { const q = find(el.dataset.id); closeDialog(); Q.items = Q.items.filter(x=>x!==q); Q.total--; App.render(); toast(`Retomada de ${esc(q.first)} agendada para 12/01.`); };
ACT.restart = el => { const r = Q.ret.find(x=>x.id===el.dataset.id); Q.ret = Q.ret.filter(x=>x!==r); App.render(); toast(`${esc(r.first)} recomeçou a cadência (rodada 2). LinkedIn 1 entra na fila hoje.`); };
ACT.oneOff = el => { const r = Q.ret.find(x=>x.id===el.dataset.id); openDialog({ title:'Registrar contato avulso', sub:`Uma mensagem fora da cadência para ${esc(r.name)}.`, body:`<div class="grid g2"><div class="field"><label for="oo-c">Canal</label>${selectHtml('oo-c',['LinkedIn','WhatsApp','Ligação'],'WhatsApp')}</div><div class="field"><label for="oo-d">Data</label><input type="date" class="input" id="oo-d" value="2025-11-27"></div></div><div class="field"><label for="oo-n">Anotação</label><textarea class="textarea" id="oo-n" rows="3"></textarea></div>`, foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-primary" data-act="closeDialog">Registrar</button>` }); };
ACT.retDate = el => { const r = Q.ret.find(x=>x.id===el.dataset.id); openDialog({ title:'Trocar a data da retomada', sub:esc(r.name), body:`<div class="field"><label for="rd-d">Nova data</label><input type="date" class="input" id="rd-d" value="2025-12-08"></div>`, foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-primary" data-act="saveRetDate" data-id="${r.id}">Salvar data</button>` }); };
ACT.saveRetDate = el => { closeDialog(); Q.ret = Q.ret.filter(x=>x.id!==el.dataset.id); App.render(); toast('Retomada movida para 08/12.'); };
ACT.retClose = el => { const r = Q.ret.find(x=>x.id===el.dataset.id); const before = Q.ret.slice(); Q.ret = Q.ret.filter(x=>x!==r); App.render(); toast(`Abordagem de ${esc(r.first)} encerrada.`, { undo:()=>{ Q.ret = before; App.render(); } }); };
}
