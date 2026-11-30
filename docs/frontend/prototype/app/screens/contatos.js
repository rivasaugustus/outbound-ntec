/* 5.5 Contatos + ficha do contato (drawer, reused by Envios de hoje) */
{
const { ic, esc, C, P, av, personaBadge, statusBadge, flagBadge, track, toast, openDrawer, closeDrawer, confirmDialog, empty, selectHtml, pager } = UI;
const CT = { sel:new Set(), all:false, q:'', status:'', discarded:new Set() };
const HUNTER_OF = ['ana','ana','ana','ana','ana','ana','ana','ana','ana','ana','ana','ana'];
const LEAD_HUNTERS = ['ana','bruno','carla','ana','diego','ana','elisa','ana','felipe','bruno','carla','ana'];

window.contactDrawer = q => {
  const c = q.company ? C(q.company) : null;
  const tl = [
    ['link','li','Conexão aceita no LinkedIn', q.connected||'18/11', 'importada em S07'],
    ['send','li','LinkedIn 1 enviado', '19/11', 'modelo IN01 v3 · no dia'],
    ['send','wa','WhatsApp 1 enviado', '24/11', 'modelo WT01 v2 · cumprido atrasado (previsto 21/11)'],
    ['calendar-clock','warn','Retomada agendada', '24/11', '“pediu para falar depois das férias” · 12/01'],
    ['reply','ok','Respondeu positivo', '25/11', 'no WhatsApp 1'],
    ['square-check','','Follow-up feito', '26/11', 'Mandar horários para AT'],
  ];
  return { title:esc(q.name), sub:`${esc(q.cargo||q.headline||'sem cargo')} · ${c?esc(c.name):'sem empresa'}`, actions:'',
    body:`<section class="stack"><h3>Dados</h3>
      <div class="grid g2"><div class="field"><label for="cd-n">Nome</label><input class="input" id="cd-n" value="${esc(q.name)}"></div>
      <div class="field"><label for="cd-r">Cargo</label><input class="input" id="cd-r" value="${esc(q.cargo||'')}" placeholder="sem cargo"></div>
      <div class="field"><label for="cd-c">Empresa</label>${selectHtml('cd-c', [['','sem empresa'],...D.companies.map(x=>[x.id,x.name])], q.company||'')}</div>
      <div class="field"><label for="cd-p">Telefone</label><input class="input" id="cd-p" value="${esc(q.phone||'')}" placeholder="sem telefone"></div>
      <div class="field"><label for="cd-ps">Persona ${q.personaOk===false?'<span class="badge b-dashed">sugerida</span>':''}</label>${selectHtml('cd-ps', D.personas.map(x=>x.name), q.persona)}${q.personaOk===false?'<span class="hint">Sugerida pelo cargo. Ao salvar, fica confirmada e a análise passa a usar esta.</span>':''}</div>
      <div class="field"><span class="label">WhatsApp</span><label class="check"><input type="checkbox" ${q.noWa?'checked':''}> Sem WhatsApp (pula os toques de WhatsApp)</label></div></div>
      <div class="row" style="justify-content:flex-end"><button class="btn btn-secondary" data-act="closeDrawer">Cancelar</button><button class="btn btn-primary" data-act="saveContact">Salvar alterações</button></div></section>
      <div class="sep"></div>
      <section class="stack"><div class="row-between"><h3>Linha do tempo da abordagem</h3><span class="dense muted">Hunter: Ana Ribeiro · ciclo 26.2</span></div>
      <div class="timeline">${tl.map(([i,t,w,d,n])=>`<div class="tl-item"><span class="tl-ico ${t}">${ic(i)}</span><div><b class="heading dense">${w}</b><div class="caption muted">${n}</div></div><span class="caption subtle num">${d}</span></div>`).join('')}</div></section>
      <div class="sep"></div>
      <section class="stack-sm"><h3>Outras abordagens desta pessoa</h3>
      <div class="inset row-between"><div class="dense"><b class="heading">Ciclo 26.1 · Carla Nunes</b><div class="muted">LinkedIn 1 a LinkedIn 3 · sem resposta · concluído em 12/06</div></div><span class="badge pill">Concluído</span></div></section>` };
};
ACT.saveContact = () => { closeDrawer(); toast('Contato atualizado.'); };

const rows = ctx => D.contacts.map((c,i)=>({...c, idx:i, hunter: ctx.leader ? LEAD_HUNTERS[i] : HUNTER_OF[i]})).filter(c=>!CT.discarded.has(c.idx))
  .filter(c=>!CT.q || (c.name+' '+(c.company?C(c.company).name:'')).toLowerCase().includes(CT.q.toLowerCase()))
  .filter(c=>!CT.status || c.status===CT.status);
SCREENS.contatos = {
  title:'Contatos',
  sub: ctx => ctx.leader ? 'Todos os contatos do ciclo, de todos os hunters.' : 'Seus contatos e o andamento de cada abordagem. Contatos não são excluídos, só descartados.',
  actions: () => `<a class="btn btn-secondary" href="#importar">${ic('upload')}Importar conexões</a>`,
  body: ctx => {
    const list = rows(ctx); const total = ctx.leader ? 612 : D.contactTotal;
    const n = CT.all ? total : CT.sel.size;
    const filters = `<div class="filters">
      <div class="search"><span>${ic('search')}</span><input class="input" placeholder="Buscar por nome ou empresa" value="${esc(CT.q)}" data-inp="ctSearch" aria-label="Buscar"></div>
      ${selectHtml('f-st', [['','Situação: todas'],...D.contactStatus.map(s=>[s,s])], CT.status)}
      ${selectHtml('f-rs', [['','Resposta: todas'],['p','Positiva'],['n','Negativa'],['s','Sem resposta']], '')}
      ${selectHtml('f-pd', [['','Pendência: todas'],['e','Sem empresa'],['c','Sem cargo'],['t','Sem telefone']], '')}
      ${selectHtml('f-wk', [['','Importação: todas'],...D.weeks.slice(0,8).map(w=>[w.n,`Importados em ${w.n}`])], '')}
      ${ctx.leader?selectHtml('f-h', [['','Hunter: todos'],...D.hunters.map(h=>[h,P(h).name])], ''):''}
      <label class="check dense nowrap"><input type="checkbox"> Com retomada</label></div>`;
    const bulk = n ? `<div class="bulkbar" role="region" aria-label="Ações em lote"><b>${n} selecionados</b>${!CT.all?`<button class="linkbtn" data-act="ctAll">Selecionar todos os ${total} do filtro</button>`:`<span class="muted">todos do filtro</span><button class="linkbtn" data-act="ctNone">Limpar seleção</button>`}<span style="flex:1"></span>
      <button class="btn btn-secondary btn-sm" data-act="ctBulkLi1">${ic('linkedin')}Marcar LinkedIn 1 como enviado hoje</button><button class="btn btn-danger-ghost btn-sm" data-act="ctBulkDiscard">${ic('user-x')}Descartar</button></div>` : '';
    if(ctx.st==='vazio') return filters + empty('users','Nenhum contato ainda','Importe suas conexões do LinkedIn para começar.', '<a class="btn btn-primary" href="#importar">Importar conexões</a>');
    return `${filters}${bulk}<div class="table-wrap"><table class="t"><thead><tr><th><input type="checkbox" data-act="ctPage" ${CT.sel.size===list.length&&list.length?'checked':''} aria-label="Selecionar a página"></th><th class="sort">Contato ${ic('arrow-down-up')}</th><th>Empresa</th>${ctx.leader?'<th>Hunter</th>':''}<th>Persona</th><th>Cadência</th><th class="sort">Próximo envio ${ic('arrow-down-up')}</th><th>Situação</th><th>Resposta</th><th class="sort">Conexão</th></tr></thead><tbody>
      ${list.map(c=>{ const co = c.company?C(c.company):null; const sel = CT.all||CT.sel.has(c.idx); return `<tr class="click ${sel?'sel':''}" data-act="ctOpen" data-i="${c.idx}">
        <td data-act="ctSel" data-i="${c.idx}"><input type="checkbox" ${sel?'checked':''} aria-label="Selecionar ${esc(c.name)}"></td>
        <td><div class="name">${esc(c.name)}</div><div class="sub">${c.cargo?esc(c.cargo):'<span class="warn-text">sem cargo</span>'}</div>${c.flags.length?`<div class="row" style="gap:4px;margin-top:4px">${c.flags.filter(f=>f!=='sem cargo').map(flagBadge).join('')}</div>`:''}</td>
        <td>${co?esc(co.name):'<span class="warn-text">sem empresa</span>'}${co?`<div class="sub">${esc(co.sector)}</div>`:''}</td>${ctx.leader?`<td>${av(c.hunter)}</td>`:''}
        <td>${personaBadge(c.persona.replace(/Owner d[oa] /,''), c.personaOk)}</td><td>${track(c.trail, c.round||1)}</td>
        <td class="nowrap ${c.next.includes('atrasado')?'danger-text':''}">${c.retomada?`<span class="badge b-warn">${ic('rotate-ccw')}${c.next}</span>`:esc(c.next)}</td><td>${statusBadge(c.status)}</td>
        <td>${c.resp?`<span class="badge ${c.resp==='Positiva'?'b-ok':'b-danger'}">${c.resp}</span>`:'<span class="subtle">—</span>'}</td><td class="num">${c.connected}</td></tr>`; }).join('')}
    </tbody></table></div>${pager(list.length, total, 'contatos')}
    <p class="caption subtle">Cadência: ${track(['sent','next','late','skip',''])} enviado · próximo · atrasado · pulado · pendente. “R2” indica a rodada depois de uma retomada.</p>`;
  }
};
ACT.ctSearch = el => { CT.q = el.value; const pos = el.selectionStart; App.render(); const n = document.querySelector('[data-inp=ctSearch]'); n.focus(); n.setSelectionRange(pos,pos); };
ACT['f-st'] = el => { CT.status = el.value; App.render(); };
document.addEventListener('change', e => { if(e.target.id==='f-st'){ CT.status = e.target.value; App.render(); } });
ACT.ctSel = (el, e) => { e.stopPropagation(); const i = +el.dataset.i; CT.all=false; CT.sel.has(i)?CT.sel.delete(i):CT.sel.add(i); App.render(); };
ACT.ctPage = () => { const ids = D.contacts.map((_,i)=>i).filter(i=>!CT.discarded.has(i)); if(CT.sel.size===ids.length){ CT.sel.clear(); CT.all=false; } else ids.forEach(i=>CT.sel.add(i)); App.render(); };
ACT.ctAll = () => { CT.all = true; App.render(); };
ACT.ctNone = () => { CT.all = false; CT.sel.clear(); App.render(); };
ACT.ctOpen = (el, e) => { if(e.target.closest('[data-act=ctSel]')) return; const c = D.contacts[+el.dataset.i]; openDrawer(window.contactDrawer({...c, first:c.name.split(' ')[0], phone:c.flags.includes('sem telefone')?'':'(11) 98765-1020'})); };
ACT.ctBulkLi1 = () => { const n = CT.all ? D.contactTotal : CT.sel.size; confirmDialog({ title:`Marcar LinkedIn 1 como enviado em ${n} contatos?`, text:`Só os contatos que ainda estão em LinkedIn 1 serão marcados, com data de hoje (27/11). Os próximos toques serão calculados a partir de hoje.`, confirmLabel:'Marcar como enviado', danger:false, onConfirm:()=>{ CT.sel.clear(); CT.all=false; App.render(); toast(`LinkedIn 1 marcado em ${n} contatos.`); } }); };
ACT.ctBulkDiscard = () => { const ids = [...CT.sel]; const n = CT.all ? D.contactTotal : ids.length; ids.forEach(i=>CT.discarded.add(i)); CT.sel.clear(); CT.all=false; App.render(); toast(`${n} contatos descartados. Eles saem da fila.`, { undo:()=>{ ids.forEach(i=>CT.discarded.delete(i)); App.render(); } }); };
}
