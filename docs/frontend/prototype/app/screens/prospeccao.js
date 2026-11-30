/* 5.6 Empresas · 5.7 Importar conexões · 5.3 Conversas */
{
const { ic, esc, C, P, av, signal, sigKind, meter, toast, openDialog, closeDialog, confirmDialog, empty, selectHtml, seg, personaBadge, pager, chBadge } = UI;
const W = D.week;
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\b(ltda|s\.?\s?a\.?|eireli|me|epp)\b\.?/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const KNOWN = [...D.companies.map(c=>({name:c.name, own:true})), ...D.autoBlocks.map(b=>({name:b.company, block:`Bloqueada · ${P(b.hunter).short} prospectou em ${b.last} · libera em ${b.frees}`})), ...D.blocks.map(b=>({name:b.company, block:`Bloqueada · ${b.reason.toLowerCase()}${b.until?' até '+b.until:''}`}))];
function classify(line){
  const n = norm(line); if(!n) return null;
  const hit = KNOWN.find(k=>norm(k.name)===n);
  if(hit) return hit.block ? { line, kind:'block', text:hit.block } : { line, kind:'dup', text:`Já cadastrada (${hit.name})` };
  const words = n.split(' ').filter(w=>w.length>3);
  const sim = KNOWN.find(k=>{ const kn = norm(k.name); return words.filter(w=>kn.includes(w)).length>=2 || (words.length===1 && kn.includes(words[0])); });
  return sim ? { line, kind:'similar', text:`Nova · parecida com: ${sim.name}` } : { line, kind:'new', text:'Nova' };
}
const EMP = { text:'Padaria Real\nMetalúrgica Tanaka Ltda\nRede Bom Preco S.A.\nConstrutora Alvorada\nHospital Bandeirantes\nSupermercado Bom Preço Express\nClínica Vida Plena', art:'a', editing:null };
const KIND = { new:['b-ok','circle-check'], similar:['b-warn','circle-alert'], dup:['b-outline','circle-minus'], block:['b-danger','ban'] };
function preview(){
  const rows = EMP.text.split('\n').map(classify).filter(Boolean);
  const n = k => rows.filter(r=>k.includes(r.kind)).length;
  return { rows, newN:n(['new','similar']), dupN:n(['dup']), blockN:n(['block']) };
}
function previewHtml(){
  const p = preview();
  return `<div class="row" style="gap:6px"><span class="badge b-ok">${p.newN} novas</span><span class="badge b-outline">${p.dupN} já cadastradas</span><span class="badge b-danger">${p.blockN} bloqueadas</span></div>
  <div class="stack-sm" style="margin-top:10px;max-height:260px;overflow:auto">${p.rows.map(r=>`<div class="row-between inset" style="padding:8px 10px"><b class="heading dense">${esc(r.line)}</b><span class="badge ${KIND[r.kind][0]}" title="${esc(r.text)}">${ic(KIND[r.kind][1])}${esc(r.text)}</span></div>`).join('')||'<p class="muted dense">Digite uma empresa por linha.</p>'}</div>`;
}
SCREENS.empresas = {
  title:'Empresas', sub:'Cadastre as empresas prospectadas na semana. É isso que mede a obrigação de prospecção.',
  actions: () => { const k = sigKind(8, W.empGoal); return `<div class="card" style="min-width:260px;padding:10px 14px"><div class="row-between"><span class="dense"><b class="heading">8 de ${W.empGoal}</b> empresas nesta semana</span>${signal(k)}</div><div style="margin-top:8px">${meter(8,W.empGoal,k)}</div></div>`; },
  body: ctx => {
    const p = preview();
    const groups = ['S08','S07'].map(w=>[w, D.companies.filter(c=>c.week===w)]);
    return `<section class="panel"><div class="panel-head"><div><h2>Cadastrar em lote</h2><p>Uma empresa por linha. O reconhecimento ignora acento, maiúscula e sufixos como Ltda ou S.A.</p></div></div>
      <div class="grid g2" style="align-items:start"><div class="field"><label for="emp-text">Empresas</label><textarea class="textarea mono" style="font-size:13px;min-height:236px" id="emp-text" data-inp="empText">${esc(EMP.text)}</textarea></div>
      <div class="field"><span class="label">Prévia</span><div id="emp-prev">${previewHtml()}</div></div></div>
      <div class="sep" style="margin:16px 0"></div>
      <div class="grid" style="grid-template-columns:repeat(5,minmax(0,1fr));align-items:end">
        <div class="field"><label for="emp-s">Setor</label>${selectHtml('emp-s', D.sectors.filter(s=>s.active).map(s=>s.name), 'Saúde')}</div>
        <div class="field"><label for="emp-ss">Subsetor</label>${selectHtml('emp-ss', ['Sem subsetor','Hospitais','Clínicas'], 'Hospitais')}</div>
        <div class="field"><label for="emp-p">Porte</label>${selectHtml('emp-p', D.sizes, '51–200')}</div>
        <div class="field"><span class="label">Artigo <span class="subtle" title="Usado nas mensagens: “na Acme”, “no Grupo X”">${ic('info')}</span></span>${seg('art', [['a','a'],['o','o'],['-','sem']], (SCREENS.empresas.ui||{}).art||EMP.art)}</div>
        <div class="field"><label for="emp-w">Semana da prospecção</label>${selectHtml('emp-w', D.weeks.slice(5,9).map(w=>[w.n, `${w.n} · ${w.dates}`]), 'S08')}</div>
      </div>
      <div class="row-between" style="margin-top:16px"><span class="dense muted">As bloqueadas e as já cadastradas são ignoradas. As parecidas entram como novas: confira antes.</span><button class="btn btn-primary" data-act="saveCompanies" ${p.newN?'':'disabled'}>${ic('plus')}Cadastrar ${p.newN} empresas</button></div></section>
    ${ctx.st==='vazio' ? empty('building-2','Nenhuma empresa nesta semana','Cadastre as empresas que você prospectou no Sales Navigator.') : groups.map(([w,list])=>`<section class="stack-sm"><div class="row-between"><h2>${w} · ${D.weeks.find(x=>x.n===w).dates}</h2><span class="dense muted">${list.length} empresas${w==='S08'?` · meta ${W.empGoal}`:''}</span></div>
      <div class="table-wrap"><table class="t"><thead><tr><th class="sort">Empresa ${ic('arrow-down-up')}</th><th>Setor › subsetor</th><th>Porte</th><th>Artigo</th><th class="r">Contatos</th><th>Pendências</th><th></th></tr></thead><tbody>
      ${list.map(c=> EMP.editing===c.id ? `<tr class="sel"><td><input class="input input-sm" value="${esc(c.name)}" aria-label="Nome"></td><td>${selectHtml('ed-s', D.sectors.filter(s=>s.active).map(s=>s.name), c.sector, 'input-sm')}</td><td>${selectHtml('ed-p', D.sizes, c.size, 'input-sm')}</td><td>${selectHtml('ed-a', [['a','a'],['o','o'],['','sem']], c.art, 'input-sm')}</td><td class="r num">${c.contacts}</td><td></td><td class="r nowrap"><button class="btn btn-ghost btn-sm" data-act="editCo" data-id="">Cancelar</button><button class="btn btn-primary btn-sm" data-act="saveCo">Salvar</button></td></tr>`
      : `<tr><td class="name">${esc(c.name)}</td><td>${esc(c.sector)}${c.sub?` › ${esc(c.sub)}`:''}</td><td class="num">${c.size}</td><td>${c.art||'sem'}</td><td class="r num">${c.contacts}</td><td><div class="row" style="gap:4px">${!c.contacts?'<span class="badge b-warn">sem contatos</span>':''}${!c.cadenceOk?'<span class="badge b-warn" title="Falta texto em algum passo da cadência deste setor">cadência do setor incompleta</span>':''}</div></td><td class="r"><button class="btn btn-ghost btn-icon btn-sm" data-act="editCo" data-id="${c.id}" aria-label="Editar ${esc(c.name)}">${ic('pencil')}</button></td></tr>`).join('')}
      </tbody></table></div></section>`).join('')}`;
  }
};
ACT.empText = el => { EMP.text = el.value; document.getElementById('emp-prev').innerHTML = previewHtml(); const n = preview().newN; const b = document.querySelector('[data-act=saveCompanies]'); b.disabled = !n; b.lastChild.textContent = `Cadastrar ${n} empresas`; };
ACT.saveCompanies = () => { const n = preview().newN; EMP.text=''; App.render(); toast(`${n} empresas cadastradas em S08. Agora são ${8+n} de ${W.empGoal}.`); };
ACT.editCo = el => { EMP.editing = el.dataset.id || null; App.render(); };
ACT.saveCo = () => { EMP.editing = null; App.render(); toast('Empresa atualizada.'); };

/* ---------- Importar ---------- */
const IMP = { step:1, text:'' };
const SAMPLE = `Marcos Vieira\nDiretor Industrial na Laticínios Serra Azul\nConectado em 26 de novembro de 2025\nMensagem\n\nLeticia Moraes\nGerente de Operações na Hospital São Lucas do Vale\nConectado em 26 de novembro de 2025\nMensagem\n…`;
const ROWS = [
  ['Leticia Moraes','Gerente de Operações na Hospital São Lucas do Vale','26/11','Hospital São Lucas do Vale','Owner da Operação','Novo'],
  ['Roberto Kenji','CTO | Laticínios Serra Azul','26/11','Laticínios Serra Azul','Owner da Tecnologia','Novo'],
  ['Amanda Furtado','Analista de Melhoria Contínua na Química Paulista','25/11','Química Paulista','Owner do Processo','Novo'],
  ['Pedro Antunes Filho','Sócio-diretor na Mercadão Central Ltda','25/11','Mercadão Central','Patrocinador Executivo','Bloqueada'],
  ['Thiago Rocha','Consultor independente','26/11','','Owner da Operação','Novo'],
  ['Marina Coelho','Gerente de Operações no Hospital Santa Aurora','18/11','Hospital Santa Aurora','Owner da Operação','Já cadastrado'],
  ['Caroline Dias','Coordenadora de Qualidade na Clínica Vida Plena','14/11','Clínica Vida Plena','Owner do Processo','Antes da data escolhida'],
  ['Felipe Arantes','Estudante de Engenharia','—','','Owner da Operação','Sem data'],
];
const SIT = { 'Novo':'b-ok','Bloqueada':'b-danger','Já cadastrado':'b-outline','Antes da data escolhida':'b-outline','Sem data':'b-warn' };
SCREENS.importar = {
  title:'Importar conexões', sub:'Só entram conexões aceitas no LinkedIn. O preenchimento automático só completa campos vazios e, na dúvida, deixa em branco.',
  states:[['nada','Nada reconhecido'],['parcial','Importação parcial']],
  body: ctx => {
    const stepper = `<ol class="row" style="list-style:none;margin:0;padding:0;gap:8px">${['Colar','Conferir a prévia','Pronto'].map((l,i)=>`<li class="badge pill ${IMP.step===i+1?'b-primary':IMP.step>i+1?'b-ok':'b-outline'}">${IMP.step>i+1?ic('check'):`${i+1}.`} ${l}</li>`).join('<li class="subtle">'+ic('chevron-right')+'</li>')}</ol>`;
    if(ctx.st==='parcial' || IMP.step===3) return `${stepper}<section class="panel stack" style="align-items:flex-start">${ctx.st==='parcial'
      ? `<div class="banner" style="width:100%">${ic('triangle-alert')}<span class="grow"><b>35 de 37 contatos importados.</b> 2 ficaram de fora porque a empresa foi bloqueada durante a importação (Mercadão Central). Eles estão listados abaixo.</span></div><ul class="dense" style="margin:0"><li>Pedro Antunes Filho · Mercadão Central</li><li>Sandra Prado · Mercadão Central</li></ul>`
      : `<div class="row">${ic('circle-check','ok-text')}<h2>37 contatos importados</h2></div><p class="muted">35 entram em LinkedIn 1 hoje. 2 estão sem empresa: complete os dados pela fila ou por Contatos.</p>`}
      <div class="row"><a class="btn btn-primary" href="#envios">${ic('send')}Ir para Envios de hoje</a><a class="btn btn-secondary" href="#contatos">${ic('users')}Ver em Contatos</a><button class="btn btn-ghost" data-act="impReset">Importar mais</button></div></section>`;
    if(IMP.step===1) return `${stepper}<div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);align-items:start">
      <section class="panel stack"><div class="field"><label for="imp-t">Conteúdo da página de conexões</label><textarea class="textarea" id="imp-t" rows="14" placeholder="Abra linkedin.com/mynetwork/invite-connect/connections, aperte Ctrl+A, Ctrl+C e cole aqui (Ctrl+V)." data-inp="impText">${esc(IMP.text)}</textarea><span class="hint">Funciona com o LinkedIn em português ou inglês.</span></div>
        ${ctx.st==='nada'?`<div class="banner danger" role="alert">${ic('circle-alert')}<span class="grow"><b>Nenhuma conexão reconhecida.</b> O texto colado não tem o formato da página de conexões. Confira se copiou a página certa (veja o passo a passo ao lado) e se a lista carregou antes do Ctrl+A.</span></div>`:''}
        <div class="row-between"><label class="row dense">Importar só conexões a partir de <input type="date" class="input input-sm" style="width:150px" value="2025-11-17" aria-label="Data mínima de conexão"></label>
          <div class="row"><button class="btn btn-ghost" data-act="impSample">${ic('clipboard-paste')}Colar exemplo</button><button class="btn btn-primary" data-act="impRead" ${IMP.text?'':'disabled'}>Ler conexões${ic('arrow-right')}</button></div></div></section>
      <aside class="panel stack"><h3>Como copiar</h3><ol class="dense muted stack-sm" style="margin:0;padding-left:18px"><li>No LinkedIn, abra <b class="heading">Minha rede › Conexões</b>.</li><li>Role até carregar as conexões que quer importar.</li><li>Aperte <span class="code">Ctrl+A</span> e depois <span class="code">Ctrl+C</span>.</li><li>Cole aqui com <span class="code">Ctrl+V</span>.</li></ol><p class="caption subtle">Cadastre as empresas antes: a empresa sugerida só é reconhecida se já existir.</p></aside></div>`;
    const counts = [['Novos',37,'b-ok'],['Já cadastrados',6,'b-outline'],['Fora do filtro',4,'b-outline'],['Com empresa bloqueada',1,'b-danger']];
    return `${stepper}<div class="kpi-strip" style="grid-template-columns:repeat(4,minmax(0,1fr))">${counts.map(([l,n])=>`<div class="${l.includes('bloq')?'alert':''}"><div class="v">${n}</div><div class="l">${l}</div></div>`).join('')}</div>
    <div class="table-wrap"><table class="t"><thead><tr><th><input type="checkbox" checked aria-label="Selecionar todos"></th><th>Nome</th><th>Headline</th><th>Conexão</th><th>Empresa sugerida</th><th>Persona sugerida</th><th>Situação</th></tr></thead><tbody>
    ${ROWS.map(([n,h,d,c,p,s])=>{ const blocked = s==='Bloqueada', off = s!=='Novo'; return `<tr class="${blocked?'':''}"><td><input type="checkbox" ${off?'disabled':'checked'} aria-label="Importar ${esc(n)}"></td><td class="name nowrap">${esc(n)}</td><td class="sub" style="max-width:240px">${esc(h)}</td><td class="num">${d}</td>
      <td><input class="input input-sm" style="min-width:170px" value="${esc(c)}" placeholder="sem empresa" ${off&&!blocked?'disabled':''} aria-label="Empresa de ${esc(n)}">${blocked?`<div class="caption danger-text" style="margin-top:4px">Bloqueada · Carla prospectou em 21/11</div>`:''}</td>
      <td>${selectHtml('', D.personas.map(x=>x.name), p, 'input-sm')}</td><td><span class="badge ${SIT[s]}">${blocked?'Empresa bloqueada':s}</span></td></tr>`; }).join('')}
    </tbody></table></div>${pager(8, 48, 'conexões')}
    <div class="row-between"><button class="btn btn-ghost" data-act="impBack">${ic('chevron-left')}Voltar e colar de novo</button><button class="btn btn-primary btn-lg" data-act="impDo">${ic('upload')}Importar 37 novos contatos</button></div>`;
  }
};
ACT.impText = el => { IMP.text = el.value; document.querySelector('[data-act=impRead]').disabled = !el.value; };
ACT.impSample = () => { IMP.text = SAMPLE; App.render(); };
ACT.impRead = () => { IMP.step = 2; App.render(); };
ACT.impBack = () => { IMP.step = 1; App.render(); };
ACT.impDo = () => { IMP.step = 3; App.render(); toast('37 contatos importados.'); };
ACT.impReset = () => { IMP.step = 1; IMP.text=''; App.state.pstate='normal'; App.render(); };

/* ---------- Conversas ---------- */
const CV = { items: D.conversations.map(v=>({...v, followup: v.followup ? {...v.followup} : null})) };
function convRow(v){
  const c = C(v.company), f = v.followup;
  return `<article class="card" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px 20px;align-items:center">
    <div><div class="row"><h3>${esc(v.name)}</h3>${personaBadge(v.persona)}${v.stage==='at'?'<span class="badge pill b-primary">AT marcada</span>':''}</div>
      <div class="muted dense" style="margin-top:2px">${esc(v.cargo)} · ${esc(c.name)} · respondeu ${v.daysAgo===0?'hoje':`há ${v.daysAgo} dia${v.daysAgo>1?'s':''}`} no ${chBadge(D.steps.find(s=>s.name===v.via))}</div>
      ${f?`<div class="row dense" style="margin-top:8px"><button class="btn btn-ghost btn-icon btn-sm" data-act="cvDone" data-id="${v.id}" aria-label="${f.done?'Reabrir':'Marcar como feita'}" title="${f.done?'Feita':'Marcar como feita'}">${ic(f.done?'square-check':'square')}</button><span class="${f.done?'subtle':'heading'}" style="${f.done?'text-decoration:line-through':''}">${esc(f.title)}</span>${f.done?'':f.late?`<span class="badge b-danger">${ic('clock')}${f.when}</span>`:`<span class="badge ${f.when==='hoje'?'b-li':'b-outline'}">${f.when} · ${f.date}</span>`}</div>`
        :`<div class="row dense warn-text" style="margin-top:8px">${ic('circle-alert')}Sem próximo follow-up</div>`}</div>
    <div class="row"><button class="btn btn-ghost btn-sm" data-act="cvTask" data-id="${v.id}">${ic('plus')}Tarefa de follow-up</button><button class="btn btn-ghost btn-sm" data-act="cvClose" data-id="${v.id}">Encerrar</button>${v.stage!=='at'?`<button class="btn btn-primary btn-sm" data-act="cvAT" data-id="${v.id}">${ic('calendar-check')}Registrar AT</button>`:''}</div></article>`;
}
SCREENS.conversas = {
  title:'Conversas', sub:'Quem respondeu positivo e ainda não marcou AT. O objetivo aqui é chegar na AT.',
  actions: () => seg('layout', [['lista',`${UI.ic('list')}Lista`],['quadro',`${UI.ic('kanban')}Quadro`]], (SCREENS.conversas.ui||{}).layout||'lista'),
  body: ctx => {
    const ui = SCREENS.conversas.ui || {}; const view = ui.view||'todas', layout = ui.layout||'lista';
    if(ctx.st==='vazio') return empty('messages-square','Nenhuma conversa aberta','Quando alguém responder positivo, registre a resposta na fila e a conversa aparece aqui.', '<a class="btn btn-secondary" href="#envios">Ir para Envios de hoje</a>');
    let list = CV.items;
    if(view==='hoje') list = list.filter(v=>v.followup && !v.followup.done && v.followup.when==='hoje');
    if(view==='atrasados') list = list.filter(v=>v.followup && v.followup.late && !v.followup.done);
    const filters = seg('view', [['hoje','Follow-ups de hoje · 1'],['atrasados','Atrasados · 1'],['todas',`Todas · ${CV.items.length}`]], view);
    if(layout==='quadro'){
      const cols = [['respondeu','Respondeu'],['followup','Follow-up'],['at','AT marcada']];
      return `<div class="board">${cols.map(([k,l])=>{ const items = CV.items.filter(v=>v.stage===k); return `<div class="col">${items.map(v=>`<div class="kcard ${v.followup?.late?'alert':''}"><b class="heading">${esc(v.name)}</b><span class="dense muted">${esc(C(v.company).name)} · ${esc(v.cargo)}</span>${v.followup&&!v.followup.done?`<span class="row dense" style="gap:6px">${ic('calendar')}${esc(v.followup.title)}</span><span>${v.followup.late?`<span class="badge b-danger">${v.followup.when}</span>`:`<span class="badge b-outline">${v.followup.when}</span>`}</span>`:''}</div>`).join('')||'<p class="dense subtle" style="padding:8px">Nada aqui.</p>'}<div class="col-foot">${l} · ${items.length}</div></div>`; }).join('')}</div>
      <p class="caption subtle">O card só muda de coluna pelas ações (registrar follow-up, registrar AT). Não há arrastar.</p>`;
    }
    return `<div>${filters}</div><div class="stack">${list.map(convRow).join('') || empty('circle-check','Nada por aqui','Nenhum follow-up nesta visão.')}</div>`;
  }
};
const findV = id => CV.items.find(v=>v.id===id);
ACT.cvDone = el => { const v = findV(el.dataset.id); v.followup.done = !v.followup.done; App.render(); if(v.followup.done) toast('Follow-up marcado como feito.', { undo:()=>{ v.followup.done=false; App.render(); } }); };
ACT.cvTask = el => { const v = findV(el.dataset.id); openDialog({ title:'Nova tarefa de follow-up', sub:esc(v.name), body:`<div class="field"><label for="tk-t">Título</label><input class="input" id="tk-t" placeholder="Ex.: Mandar horários para a AT"></div><div class="field"><label for="tk-d">Data</label><input type="date" class="input" id="tk-d" value="2025-11-28"></div>`, foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-primary" data-act="cvTaskSave" data-id="${v.id}">Criar tarefa</button>` }); };
ACT.cvTaskSave = el => { const v = findV(el.dataset.id); const t = document.getElementById('tk-t').value.trim() || 'Follow-up'; v.followup = { title:t, date:'28/11', when:'amanhã', done:false }; v.stage = 'followup'; closeDialog(); App.render(); toast('Tarefa criada para 28/11.'); };
ACT.cvClose = el => { const v = findV(el.dataset.id); const before = CV.items.slice(); CV.items = CV.items.filter(x=>x!==v); App.render(); toast(`Conversa com ${esc(v.name.split(' ')[0])} encerrada (concluído).`, { undo:()=>{ CV.items = before; App.render(); } }); };
ACT.cvAT = el => { const v = findV(el.dataset.id); window.openRegisterAT({ name:v.name, company:C(v.company).name, onSaved:()=>{ v.stage='at'; App.render(); } }); };
}
