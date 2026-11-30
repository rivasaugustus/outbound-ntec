/* Shared UI helpers, shell, router and prototype controls */
window.SCREENS = {};
window.ACT = {};
{
const D = window.D;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic = (n, cls='') => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(window.ICONS||{})[n]||''}</svg>`;
const P = id => D.people[id];
const C = id => D.companies.find(c => c.id === id);
const S = id => D.steps.find(s => s.id === id);
const pctNum = (a,b) => b ? (a/b*100) : 0;
const pct = (a,b) => `${pctNum(a,b).toFixed(1).replace('.',',')}% <span class="muted">(${a} de ${b})</span>`;
const pctTxt = (a,b) => `${pctNum(a,b).toFixed(1).replace('.',',')}% (${a} de ${b})`;
const av = (id, cls='') => { const p = P(id); if(!p) return `<span class="av ${cls}" style="background:var(--control);color:var(--muted)">?</span>`; const ini = p.name.split(' ').map(w=>w[0]).slice(0,2).join(''); return `<span class="av ${cls}" style="background:${p.color}" title="${esc(p.name)}">${ini}</span>`; };
const chBadge = stepOrId => { const s = typeof stepOrId === 'string' ? S(stepOrId) : stepOrId; return `<span class="badge b-${s.ch}">${ic(D.channels[s.ch].icon)}${esc(s.name)}</span>`; };
const personaBadge = (name, ok=true) => ok ? `<span class="badge b-outline">${esc(name)}</span>` : `<span class="badge b-dashed" title="Sugerida pelo cargo, ainda não confirmada">${esc(name)} · sugerida</span>`;
const STATUS_CLS = { 'Aguardando início':'b-outline', 'Em cadência':'b-li', 'Em conversa':'b-ok', 'AT marcada':'b-primary', 'Concluído':'', 'Descartado':'b-danger',
  'Marcada':'b-li', 'Realizada':'b-ok', 'No-show':'b-danger', 'Remarcada':'b-warn', 'Cancelada':'' };
const statusBadge = s => `<span class="badge pill ${STATUS_CLS[s]??''}">${esc(s)}</span>`;
const flagBadge = f => `<span class="badge b-warn">${ic('circle-alert')}${esc(f)}</span>`;
const track = (trail, round=1, lg=false) => {
  const st = D.steps.filter(s=>s.active);
  const cells = st.map((s,i)=>{ const t = trail[i]||''; const lbl = {sent:'enviado',next:'próximo',late:'atrasado',skip:'pulado','':'pendente'}[t]; return `<i class="${t} ${s.ch}" title="${s.name}: ${lbl}"></i>`; }).join('');
  return `<span class="track ${lg?'lg':''}" aria-label="Cadência">${cells}${round>1?`<span class="rd" title="Rodada ${round}">R${round}</span>`:''}</span>`;
};
const SIG = { ok:['circle-check','Na meta'], near:['circle-minus','Perto'], low:['circle-alert','Abaixo'] };
const sigKind = (v,g) => v >= g ? 'ok' : v >= g*0.7 ? 'near' : 'low';
const signal = k => `<span class="signal ${k}">${ic(SIG[k][0])}${SIG[k][1]}</span>`;
const meter = (v,g,k) => `<div class="meter ${k||''}"><i style="width:${Math.min(100,pctNum(v,g))}%"></i></div>`;
const naEmpresa = c => c ? (c.art==='a'?'na ':c.art==='o'?'no ':'em ')+c.name : '';
const aEmpresa = c => c ? (c.art ? c.art+' ' : '')+c.name : '';

function msgValues(contact, hunterId='ana'){
  const c = contact.company ? C(contact.company) : null; const h = P(hunterId);
  return { '[FIRST NAME]':contact.first||contact.name?.split(' ')[0], '[EMPRESA]':c?.name, '[NA_EMPRESA]':naEmpresa(c), '[A_EMPRESA]':aEmpresa(c), '[CARGO]':contact.cargo ? contact.cargo.toLowerCase() : '',
    '[DOR_DO_SETOR]': c ? D.pains[c.sector] : '', '[NOME]':h.short, '[CONSULTOR]':h.consultor, '[SAUDACAO]':'Bom dia', '[DIA_SUGERIDO]':'terça-feira (02/12)',
    '[RAPPORT]': c ? `Acompanho o trabalho ${c.art==='a'?'da':c.art==='o'?'do':'de'} ${c.name} em ${c.sector.toLowerCase()} e achei muito interessante.` : '' };
}
const NEEDS = { '[EMPRESA]':'empresa','[NA_EMPRESA]':'empresa','[A_EMPRESA]':'empresa','[CARGO]':'cargo','[DOR_DO_SETOR]':'empresa','[RAPPORT]':'empresa' };
function missingFor(code, contact){ const t = D.templates[code]||''; const vals = msgValues(contact); const miss = new Set(); (t.match(/\[[A-Z_ ]+\]/g)||[]).forEach(v=>{ if(!vals[v] && NEEDS[v]) miss.add(NEEDS[v]); }); return [...miss]; }
function renderMsg(code, contact, mode='html'){
  const t = D.templates[code]||''; const vals = msgValues(contact);
  if(mode==='text') return t.replace(/\[[A-Z_ ]+\]/g, v => vals[v] ?? v);
  return esc(t).replace(/\[[A-Z_ ]+\]/g, v => vals[v] ? `<span class="fill">${esc(vals[v])}</span>` : `<mark class="miss">${v}</mark>`);
}
const rawMsg = code => esc(D.templates[code]||'').replace(/\[[A-Z_ ]+\]/g, v => `<mark>${v}</mark>`);

/* ---------- Toasts, dialogs, drawer, celebration ---------- */
function toast(msg, opts={}){
  const box = document.querySelector('.toasts'); const el = document.createElement('div');
  el.className = 'toast'+(opts.error?' err':''); el.setAttribute('role','status');
  el.innerHTML = `${ic(opts.error?'circle-alert':'circle-check')}<span>${msg}</span>${opts.undo?`<button class="btn btn-ghost btn-sm">${ic('undo-2')}Desfazer</button>`:''}`;
  if(opts.undo) el.querySelector('button').onclick = () => { opts.undo(); el.remove(); };
  box.appendChild(el); setTimeout(()=>el.remove(), opts.undo ? 6000 : 3500);
}
function openDialog({title, sub='', body='', foot='', wide=false, onMount}){
  closeDialog();
  const ov = document.createElement('div'); ov.className='overlay'; ov.id='dlg';
  ov.innerHTML = `<div class="dialog ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialog-head"><div><h2>${title}</h2>${sub?`<p>${sub}</p>`:''}</div><button class="btn btn-ghost btn-icon" data-act="closeDialog" aria-label="Fechar">${ic('x')}</button></div><div class="dialog-body">${body}</div>${foot?`<div class="dialog-foot">${foot}</div>`:''}</div>`;
  ov.addEventListener('mousedown', e => { if(e.target===ov) closeDialog(); });
  document.body.appendChild(ov); onMount && onMount(ov);
  const f = ov.querySelector('input,select,textarea,button.btn-primary'); f && f.focus();
}
function closeDialog(){ document.getElementById('dlg')?.remove(); }
function confirmDialog({title, text, word, confirmLabel='Confirmar', danger=true, onConfirm}){
  openDialog({ title, sub:'', body:`<p>${text}</p>${word?`<div class="field"><label for="cf-word">Digite <b class="mono">${word}</b> para confirmar</label><input class="input" id="cf-word" autocomplete="off"></div>`:''}`,
    foot:`<button class="btn btn-secondary" data-act="closeDialog">Voltar</button><button class="btn ${danger?'btn-danger':'btn-primary'}" id="cf-ok" ${word?'disabled':''}>${confirmLabel}</button>`,
    onMount: ov => { const ok = ov.querySelector('#cf-ok'); const inp = ov.querySelector('#cf-word');
      inp && inp.addEventListener('input', () => ok.disabled = inp.value.trim() !== word);
      ok.onclick = () => { closeDialog(); onConfirm && onConfirm(); }; } });
}
function openDrawer({title, sub='', body='', actions=''}){
  closeDrawer();
  const w = document.createElement('div'); w.id='drw';
  w.innerHTML = `<div class="drawer-ov" data-act="closeDrawer"></div><aside class="drawer" role="dialog" aria-label="${esc(title)}"><div class="drawer-head"><div><h2>${title}</h2>${sub?`<p class="muted dense" style="margin-top:4px">${sub}</p>`:''}</div><div class="row">${actions}<button class="btn btn-ghost btn-icon" data-act="closeDrawer" aria-label="Fechar">${ic('x')}</button></div></div><div class="drawer-body">${body}</div></aside>`;
  document.body.appendChild(w);
}
function closeDrawer(){ document.getElementById('drw')?.remove(); }
function celebrate(title, text){
  const colors = ['#8AB8F2','#03DAC6','#A5D6A7','#FFB74D','#C9A8F5'];
  const conf = Array.from({length:36},(_,i)=>`<i style="left:${(i*37)%100}%;background:${colors[i%5]};animation-delay:${(i%9)*40}ms"></i>`).join('');
  const el = document.createElement('div'); el.className='celebrate-pop';
  el.innerHTML = `<div class="celebrate-card"><div class="confetti">${conf}</div>${ic('party-popper')}<h2 style="margin:10px 0 6px">${title}</h2><p class="muted">${text}</p><button class="btn btn-primary" style="margin-top:18px">Continuar</button></div>`;
  el.querySelector('.celebrate-card .i').style.cssText='width:40px;height:40px;color:var(--success)';
  el.onclick = e => { if(e.target===el || e.target.closest('button')) el.remove(); };
  document.body.appendChild(el);
}
async function copyText(t){ try{ await navigator.clipboard.writeText(t); return true; }catch(e){ return false; } }

/* ---------- Common blocks ---------- */
const empty = (icon, title, text, action='') => `<div class="empty">${ic(icon)}<h3>${title}</h3><p>${text}</p>${action}</div>`;
const skeleton = (rows=5) => `<div class="stack" aria-busy="true"><p class="muted dense">Carregando…</p>${Array.from({length:rows},()=>`<div class="card"><div class="sk" style="height:14px;width:38%"></div><div class="sk" style="height:12px;width:62%;margin-top:10px"></div></div>`).join('')}</div>`;
const errorBox = () => `<div class="error-box">${ic('triangle-alert')}<div style="flex:1"><b>Não foi possível carregar.</b><p class="dense">A conexão com o servidor falhou. Seus dados não foram perdidos.</p></div><button class="btn btn-secondary" data-act="retry">${ic('refresh-cw')}Tentar de novo</button></div>`;
const pager = (shown, total, unit='itens') => `<div class="pager"><span>Mostrando ${shown} de ${total} ${unit}</span><div class="row"><button class="btn btn-secondary btn-sm" disabled>${ic('chevron-left')}Anterior</button><span>Página 1 de ${Math.ceil(total/50)}</span><button class="btn btn-secondary btn-sm">Próxima${ic('chevron-right')}</button></div></div>`;
const seg = (name, opts, on) => `<div class="seg" role="tablist">${opts.map(([v,l])=>`<button role="tab" aria-selected="${v===on}" class="${v===on?'on':''}" data-act="seg" data-name="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
const selectHtml = (id, opts, val, cls='') => `<select class="select ${cls}" id="${id}">${opts.map(o=>{ const [v,l] = Array.isArray(o)?o:[o,o]; return `<option value="${esc(v)}" ${v===val?'selected':''}>${esc(l)}</option>`; }).join('')}</select>`;

window.UI = { esc, ic, P, C, S, pct, pctTxt, pctNum, av, chBadge, personaBadge, statusBadge, flagBadge, track, signal, sigKind, meter, naEmpresa, aEmpresa,
  renderMsg, rawMsg, missingFor, msgValues, toast, openDialog, closeDialog, confirmDialog, openDrawer, closeDrawer, celebrate, copyText, empty, skeleton, errorBox, pager, seg, selectHtml };

/* ---------- Shell ---------- */
const VIEWERS = [
  ['ana','Ana Ribeiro · Hunter'], ['julia','Júlia Alves · Ingressante'], ['gabriel','Gabriel Lima · CN + LO'], ['helena','Helena Costa · CN'], ['igor','Igor Mendes · GC'],
  ['rafaela','Rafaela Pinto · sem papel'], ['logout','Deslogado (tela de login)'] ];
const NAV = [
  { label:'Prospecção', roles:['Hunter','Ingressante'], items:[['inicio','Início','house'],['envios','Envios de hoje','send','queue'],['conversas','Conversas','messages-square'],['contatos','Contatos','users'],['empresas','Empresas','building-2'],['importar','Importar','upload']] },
  { label:'Reuniões', roles:'*', items:[['ats','ATs','calendar-check']] },
  { label:'Referência', roles:'*', items:[['modelos','Modelos de mensagem','book-open']] },
  { label:'Liderança', roles:['CN','LO','GC'], items:[['painel','Painel semanal','layout-dashboard'],['hunters','Hunters','contact'],['contatos','Contatos','users'],['conciliacao','Conciliação de ATs','git-merge','rec'],['competicao','Competição','trophy'],['testes-ab','Testes A/B','flask-conical']] },
  { label:'Configuração', roles:['LO'], items:[['ciclos','Ciclos e semanas','calendar-range'],['alocacoes','Alocações','grid-3x3'],['cadencia','Cadência e mensagens','list-ordered'],['personas','Personas','id-card'],['setores','Setores e portes','layers'],['bloqueios','Bloqueios de empresa','ban']] },
  { label:'Pessoas', roles:['GC'], items:[['pessoas','Pessoas e papéis','shield-check']] },
];
const state = { viewer:'ana', route:'envios', pstate:'normal', collapsed:false, theme:'dark' };
try { const s = JSON.parse(localStorage.getItem('proto-state')||'{}'); Object.assign(state, s); } catch(e){}
const save = () => { try{ localStorage.setItem('proto-state', JSON.stringify({viewer:state.viewer, collapsed:state.collapsed, theme:state.theme})); }catch(e){} };
const roles = () => P(state.viewer)?.roles || [];
const isLeader = () => roles().some(r => ['CN','LO','GC'].includes(r));
const isHunter = () => roles().some(r => ['Hunter','Ingressante'].includes(r));
const navFor = () => NAV.filter(g => g.roles==='*' ? roles().length : g.roles.some(r => roles().includes(r)))
  .map(g => ({...g, items: g.items.filter(([id]) => !(g.label==='Liderança' && id==='contatos' && isHunter()))}));
const allowed = () => navFor().flatMap(g => g.items.map(i=>i[0]));
const homeFor = () => isHunter() ? 'inicio' : isLeader() ? 'painel' : 'ats';

function brandMark(){ return `<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="2" y="10.5" width="4.5" height="3" rx="1.5" fill="currentColor" opacity=".35"/><rect x="8" y="10.5" width="4.5" height="3" rx="1.5" fill="currentColor" opacity=".6"/><rect x="14" y="10.5" width="4.5" height="3" rx="1.5" fill="currentColor"/><path d="M19.5 7.5 23 12l-3.5 4.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`; }
function counts(){ return { queue: window.QUEUE_COUNT ? window.QUEUE_COUNT() : 9, rec: D.reconcile.length }; }

function sidebar(){
  const p = P(state.viewer); const cnt = counts();
  const groups = navFor().map(g => `<div><div class="nav-group-label">${g.label}</div>${g.items.map(([id,l,icn,c]) => `<a href="#${id}" class="${state.route===id?'active':''}" ${state.route===id?'aria-current="page"':''} title="${l}">${ic(icn)}<span>${l}</span>${c?`<b class="count ${c==='queue'&&cnt.queue>0?'':''}">${cnt[c]}</b>`:''}</a>`).join('')}</div>`).join('');
  return `<aside class="sidebar" aria-label="Navegação">
    <div class="brand">${brandMark()}<div class="brand-name">Outbound NTec<small>Cadência Outbound</small></div><button class="btn btn-ghost btn-icon btn-sm collapse-btn" data-act="collapse" aria-label="Recolher menu">${ic('panel-left')}</button></div>
    <button class="cycle-chip" ${isLeader()?'data-act="pickWeek"':'disabled'} title="${isLeader()?'Trocar ciclo ou semana':'Ciclo e semana atuais'}">${ic('calendar-range')}<span><b>${D.cycle.code}</b> · ${D.week.n} · ${D.week.dates}</span>${isLeader()?`<span style="margin-left:auto">${ic('chevron-down')}</span>`:''}</button>
    <nav class="nav">${groups}</nav>
    <div class="user">${av(p.id,'lg')}<div class="user-meta"><b>${esc(p.name)}</b><span>${p.roles.join(' · ')}</span></div>
      <button class="btn btn-ghost btn-icon btn-sm keep" data-act="theme" aria-label="Alternar tema" title="Tema ${state.theme==='dark'?'claro':'escuro'}">${ic(state.theme==='dark'?'sun':'moon')}</button>
      <button class="btn btn-ghost btn-icon btn-sm" data-act="logout" aria-label="Sair" title="Sair">${ic('log-out')}</button></div>
  </aside>`;
}
function protoBar(screen){
  const extra = (screen && screen.states) || [];
  const states = [['normal','Normal'],['vazio','Vazio'],['carregando','Carregando'],['erro','Erro'],...extra];
  return `<div class="proto" aria-label="Controles do protótipo"><b>Protótipo</b><label>Ver como <select data-chg="viewer">${VIEWERS.map(([v,l])=>`<option value="${v}" ${v===state.viewer?'selected':''}>${l}</option>`).join('')}</select></label>
  ${screen?`<label>Estado <select data-chg="pstate">${states.map(([v,l])=>`<option value="${v}" ${v===state.pstate?'selected':''}>${l}</option>`).join('')}</select></label>`:''}</div>`;
}
function head(sc, ctx){
  const h = sc.head ? sc.head(ctx) : null; if(h===null && !sc.title) return '';
  if(typeof h === 'string') return h;
  return `<div class="page-head"><div>${sc.eyebrow?`<div class="eyebrow">${sc.eyebrow(ctx)}</div>`:''}<h1>${sc.title}</h1>${sc.sub?`<p class="sub">${typeof sc.sub==='function'?sc.sub(ctx):sc.sub}</p>`:''}</div>${sc.actions?`<div class="head-actions">${sc.actions(ctx)}</div>`:''}</div>`;
}
function render(){
  document.documentElement.setAttribute('data-theme', state.theme);
  const root = document.getElementById('root');
  if(state.viewer==='logout'){ root.innerHTML = SCREENS.login.body({}) + protoBar(null); return; }
  if(!roles().length){ root.innerHTML = SCREENS.aguardando.body({person:P(state.viewer)}) + protoBar(null); return; }
  if(!allowed().includes(state.route)) state.route = homeFor();
  const sc = SCREENS[state.route]; const ctx = { viewer:state.viewer, person:P(state.viewer), roles:roles(), leader:isLeader(), hunter:isHunter(), st:state.pstate };
  let body;
  if(state.pstate==='carregando' && !sc.customLoading) body = skeleton(4);
  else if(state.pstate==='erro') body = errorBox();
  else body = sc.body(ctx);
  root.innerHTML = `<div class="app ${state.collapsed?'collapsed':''}">${sidebar()}<div><div class="mobile-bar"><button class="btn btn-ghost btn-icon" data-act="navOpen" aria-label="Abrir menu">${ic('list')}</button><b class="heading">Outbound NTec</b></div><main class="main"><div class="page">${head(sc, ctx)}${body}</div></main></div></div>${protoBar(sc)}`;
  sc.mount && sc.mount(ctx);
}
function route(){ const r = (location.hash||'').slice(1); const prev = state.route; state.route = r || state.route || homeFor(); if(prev!==state.route) state.pstate='normal'; closeDrawer(); closeDialog(); render(); window.scrollTo(0,0); }
window.App = { state, render, go: r => { location.hash = r; } };

ACT.closeDialog = closeDialog; ACT.closeDrawer = closeDrawer;
ACT.collapse = () => { state.collapsed = !state.collapsed; save(); render(); };
ACT.navOpen = () => document.querySelector('.app').classList.toggle('nav-open');
ACT.theme = () => { state.theme = state.theme==='dark'?'light':'dark'; save(); render(); };
ACT.logout = () => { state.viewer='logout'; save(); render(); };
ACT.retry = () => { state.pstate='normal'; render(); };
ACT.seg = el => { const sc = SCREENS[state.route]; sc.ui = sc.ui||{}; sc.ui[el.dataset.name] = el.dataset.v; render(); };
ACT.pickWeek = () => openDialog({ title:'Ciclo e semana', sub:'Muda o período de todas as telas de liderança.', body:`<div class="g2 grid"><div class="field"><label for="pw-c">Ciclo</label>${selectHtml('pw-c', D.cycles.map(c=>c.code), '26.2')}</div><div class="field"><label for="pw-w">Semana</label>${selectHtml('pw-w', D.weeks.map(w=>[w.n, `${w.n} · ${w.dates}${w.current?' (atual)':''}`]), 'S08')}</div></div>`, foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-primary" data-act="closeDialog">Aplicar</button>` });

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if(!el) return; const f = ACT[el.dataset.act]; if(f){ e.preventDefault(); f(el, e); } });
document.addEventListener('change', e => {
  const el = e.target.closest('[data-chg]'); if(!el) return;
  if(el.dataset.chg==='viewer'){ state.viewer = el.value; state.pstate='normal'; save(); if(roles().length){ state.route = homeFor(); location.hash = state.route; } render(); return; }
  if(el.dataset.chg==='pstate'){ state.pstate = el.value; render(); return; }
  const f = ACT[el.dataset.chg]; f && f(el, e);
});
document.addEventListener('input', e => { const el = e.target.closest('[data-inp]'); if(!el) return; const f = ACT[el.dataset.inp]; f && f(el, e); });
document.addEventListener('keydown', e => { if(e.key==='Escape'){ closeDialog(); closeDrawer(); document.querySelector('.celebrate-pop')?.remove(); } });
window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', () => { if(location.hash) state.route = location.hash.slice(1); route(); });
}
