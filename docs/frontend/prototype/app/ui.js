/* Shared UI helpers, shell (icon rail + sections), router and prototype controls */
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
const av = (id, cls='') => { const p = P(id); if(!p) return `<span class="av ${cls}" style="background:#4a4a4e;color:#ddd">?</span>`; const ini = p.name.split(' ').map(w=>w[0]).slice(0,2).join(''); return `<span class="av ${cls}" style="background:${p.color}" title="${esc(p.name)}">${ini}</span>`; };
const chBadge = stepOrId => { const s = typeof stepOrId === 'string' ? S(stepOrId) : stepOrId; return `<span class="badge b-${s.ch}">${ic(D.channels[s.ch].icon)}${esc(s.name)}</span>`; };
const personaBadge = (name, ok=true) => ok ? `<span class="badge">${esc(name)}</span>` : `<span class="badge b-dashed" title="Sugerida pelo cargo, ainda não confirmada">${esc(name)} · sugerida</span>`;
const STATUS = { 'Aguardando início':['b-outline',''], 'Em cadência':['','var(--li)'], 'Em conversa':['','var(--ok)'], 'AT marcada':['b-primary',''], 'Concluído':['',''], 'Descartado':['b-danger',''],
  'Marcada':['','var(--li)'], 'Realizada':['b-ok',''], 'No-show':['b-danger',''], 'Remarcada':['b-warn',''], 'Cancelada':['','var(--subtle)'] };
const statusBadge = s => { const [cls, dot] = STATUS[s]||['','']; return `<span class="badge ${cls}">${dot?`<i class="dot" style="background:${dot}"></i>`:''}${esc(s)}</span>`; };
const flagBadge = f => `<span class="badge b-warn">${esc(f)}</span>`;
const track = (trail, round=1, lg=false) => {
  const st = D.steps.filter(s=>s.active);
  const cells = st.map((s,i)=>{ const t = trail[i]||''; const lbl = {sent:'enviado',next:'próximo',late:'atrasado',skip:'pulado','':'pendente'}[t]; return `<i class="${t}" title="${s.name}: ${lbl}"></i>`; }).join('');
  return `<span class="track ${lg?'lg':''}" role="img" aria-label="Cadência: ${trail.filter(t=>t==='sent').length} de ${st.length} toques">${cells}${round>1?`<span class="rd" title="Rodada ${round}">R${round}</span>`:''}</span>`;
};
const dashbar = (v, total, cls='on') => `<div class="dashbar" role="img" aria-label="${v} de ${total}">${Array.from({length:total},(_,i)=>`<i class="${i<v?cls:''}"></i>`).join('')}</div>`;
const SIG = { ok:['circle-check','Na meta'], near:['circle-minus','Perto'], low:['circle-alert','Abaixo'] };
const sigKind = (v,g) => v >= g ? 'ok' : v >= g*0.7 ? 'near' : 'low';
const signal = k => `<span class="signal ${k}">${ic(SIG[k][0])}${SIG[k][1]}</span>`;
const meter = (v,g,k) => `<div class="meter ${k||''}"><i style="width:${Math.min(100,pctNum(v,g))}%"></i></div>`;
const stat = (v, label, cls='') => `<div class="stat ${cls}"><b>${v}</b><span>${label}</span></div>`;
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
  el.innerHTML = `${ic(opts.error?'circle-alert':'circle-check')}<span>${msg}</span>${opts.undo?`<button class="btn btn-ghost btn-sm">${ic('undo-2')}Desfazer</button>`:'<span style="width:6px"></span>'}`;
  if(opts.undo) el.querySelector('button').onclick = () => { opts.undo(); el.remove(); };
  box.appendChild(el); setTimeout(()=>el.remove(), opts.undo ? 6000 : 3500);
}
function openDialog({title, sub='', body='', foot='', wide=false, onMount}){
  closeDialog();
  const ov = document.createElement('div'); ov.className='overlay'; ov.id='dlg';
  ov.innerHTML = `<div class="dialog ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialog-head"><div><h2 style="font-size:19px">${title}</h2>${sub?`<p>${sub}</p>`:''}</div><button class="icon-btn" data-act="closeDialog" aria-label="Fechar">${ic('x')}</button></div><div class="dialog-body">${body}</div>${foot?`<div class="dialog-foot">${foot}</div>`:''}</div>`;
  ov.addEventListener('mousedown', e => { if(e.target===ov) closeDialog(); });
  document.body.appendChild(ov); onMount && onMount(ov);
  const f = ov.querySelector('input:not([type=checkbox]):not([type=radio]),select,textarea,button.btn-primary'); f && f.focus();
}
function closeDialog(){ document.getElementById('dlg')?.remove(); }
function confirmDialog({title, text, word, confirmLabel='Confirmar', danger=true, onConfirm}){
  openDialog({ title, body:`<p class="muted">${text}</p>${word?`<div class="field"><label for="cf-word">Digite <b class="mono heading">${word}</b> para confirmar</label><input class="input" id="cf-word" autocomplete="off"></div>`:''}`,
    foot:`<button class="btn btn-secondary" data-act="closeDialog">Voltar</button><button class="btn ${danger?'btn-danger':'btn-primary'}" id="cf-ok" ${word?'disabled':''}>${confirmLabel}</button>`,
    onMount: ov => { const ok = ov.querySelector('#cf-ok'); const inp = ov.querySelector('#cf-word');
      inp && inp.addEventListener('input', () => ok.disabled = inp.value.trim() !== word);
      ok.onclick = () => { closeDialog(); onConfirm && onConfirm(); }; } });
}
function openDrawer({title, sub='', body='', actions=''}){
  closeDrawer();
  const w = document.createElement('div'); w.id='drw';
  w.innerHTML = `<div class="drawer-ov" data-act="closeDrawer"></div><aside class="drawer" role="dialog" aria-label="${esc(title)}"><div class="drawer-head"><div><h2 style="font-size:20px">${title}</h2>${sub?`<p class="muted dense" style="margin-top:4px">${sub}</p>`:''}</div><div class="row">${actions}<button class="icon-btn" data-act="closeDrawer" aria-label="Fechar">${ic('x')}</button></div></div><div class="drawer-body">${body}</div></aside>`;
  document.body.appendChild(w);
}
function closeDrawer(){ document.getElementById('drw')?.remove(); }
function celebrate(title, text){
  const colors = ['#1A6CF0','#6AAEFF','#E8E8EA','#34D3C1','#F5B34D'];
  const conf = Array.from({length:36},(_,i)=>`<i style="left:${(i*37)%100}%;background:${colors[i%5]};animation-delay:${(i%9)*40}ms"></i>`).join('');
  const el = document.createElement('div'); el.className='celebrate-pop';
  el.innerHTML = `<div class="celebrate-card"><div class="confetti">${conf}</div><div style="display:grid;place-items:center">${mascot(72)}</div><h2 style="margin:12px 0 6px;font-size:22px">${title}</h2><p class="muted">${text}</p><button class="btn btn-light" style="margin-top:18px">Continuar</button></div>`;
  el.onclick = e => { if(e.target===el || e.target.closest('button')) el.remove(); };
  document.body.appendChild(el);
}
async function copyText(t){ try{ await navigator.clipboard.writeText(t); return true; }catch(e){ return false; } }

/* Pixel mascot placeholder (swap for the official NTec mascot asset) */
function mascot(w=84){
  const G = ['....BBBBBBBB....','..BBBBBBBBBBBB..','.BBBBBBBBBBBBBB.','.BBKKKKBBKKKKBB.','LBBKWWKKKKWWKBBL','LBBKWKKBBKWKKBBL','.BBKKKKSSKKKKBB.','.BBSSSSSSSSSSBB.','..BSSSKSSKSSSB..','..BSSSSSSSSSSB..','...BSSKKKKSSB...','....BBSSSSBB....','...DDDDDDDDDD...','..DDDDWDDWDDDD..','.DDDDDWDDWDDDDD.','.DDDDDDDDDDDDDD.','DDDDDDDDDDDDDDDD','DDDDDDDDDDDDDDDD'];
  const COL = { B:'#1A6CF0', L:'#8DB5FF', K:'#0E0F14', W:'#FFFFFF', S:'#A9C6FF', D:'#34384A' };
  const rects = G.flatMap((r,y)=>[...r].map((c,x)=>c!=='.'?`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${COL[c]}"/>`:'')).join('');
  return `<svg viewBox="0 0 16 18" width="${w}" height="${w*18/16}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

/* Outbound flow guide (role-aware), inspired by the reference's validation guide */
const GUIDE = [
  { n:1, icon:'building-2', who:'Hunter · LO', t:'Empresas da semana', p:'O hunter cadastra as empresas que prospectou. O LO define a meta N e o setor de cada um.', foot:{ all:'Equipe · 51 de 60', hunter:'Suas · 8 de 10' }, href:{ all:'painel', hunter:'empresas' }, roles:['Hunter','Ingressante','LO'] },
  { n:2, icon:'upload', who:'Hunter', t:'Conexões', p:'Cola a página de conexões do LinkedIn. Só entram conexões aceitas.', foot:{ all:'S08 · 112 importadas', hunter:'Suas · 19 na semana' }, href:{ all:'contatos', hunter:'importar' }, roles:['Hunter','Ingressante'] },
  { n:3, icon:'send', who:'Hunter · LO', t:'Cadência', p:'Toques de LinkedIn e WhatsApp no dia previsto. O LO desenha a cadência e as mensagens.', foot:{ all:'Em cadência · 412', hunter:'Hoje · 9 de 23' }, href:{ all:'cadencia', hunter:'envios' }, roles:['Hunter','Ingressante','LO'] },
  { n:4, icon:'messages-square', who:'Hunter', t:'Conversa', p:'Respondeu positivo: follow-ups até marcar a AT.', foot:{ all:'Em conversa · 14', hunter:'Suas · 3 abertas' }, href:{ all:'contatos', hunter:'conversas' }, roles:['Hunter','Ingressante'] },
  { n:5, icon:'calendar-check', who:'Hunter · CN', t:'AT marcada', p:'Ficha de AT no WhatsApp; a skill cria o card. Sem contato, vai para a conciliação.', foot:{ all:'S08 · 9 de 12', hunter:'Suas · 2' }, href:{ all:'ats', hunter:'ats' }, roles:['Hunter','Ingressante','CN'] },
  { n:6, icon:'circle-check', who:'CN', t:'AT realizada', p:'O CN conduz a AT e o card. Daqui em diante o Pipedrive manda.', foot:{ all:'Realizadas · 2', hunter:'Realizadas · 1' }, href:{ all:'ats', hunter:'ats' }, roles:['CN'] },
  { n:7, icon:'layout-dashboard', who:'Liderança', t:'Reunião de Outbound', p:'Segunda: painel da semana, metas, alocações e o que muda na cadência.', foot:{ all:'Próxima · 01/12', hunter:'Próxima · 01/12' }, href:{ all:'painel', hunter:'inicio' }, roles:['CN','LO','GC'] },
];
const ROLE_TXT = { Hunter:'Como <b class="heading">hunter</b>, você age nos 5 primeiros passos.', Ingressante:'Como <b class="heading">ingressante</b>, você age nos 5 primeiros passos, como um hunter.', CN:'Como <b class="heading">CN</b>, você age nos passos em destaque: a AT e a reunião.', LO:'Como <b class="heading">LO</b>, você define metas, setores e cadência e conduz a reunião.', GC:'Como <b class="heading">GC</b>, você libera quem entra (Pessoas e papéis) e acompanha a reunião.' };
let guideHidden = false; try{ guideHidden = localStorage.getItem('guide-hidden')==='1'; }catch(e){}
function guide(role){
  const hunter = role==='Hunter' || role==='Ingressante';
  if(guideHidden) return `<div class="row-between panel" style="padding:10px 12px 10px 18px"><span class="dense muted">Guia “Como anda uma abordagem no NTec” escondido.</span><button class="btn btn-outline btn-sm" data-act="toggleGuide">Mostrar o guia</button></div>`;
  return `<section class="panel"><div class="panel-head" style="margin-bottom:12px"><div><h2>Como anda uma abordagem no NTec</h2><p>O fluxo do outbound, passo a passo, e onde cada um mora aqui. ${ROLE_TXT[role]||''}</p></div><button class="btn btn-secondary btn-sm" data-act="toggleGuide">Esconder o guia</button></div>
    <div class="guide-wrap"><div class="mascot">${mascot(84)}</div><div class="guide">${GUIDE.map(s=>`<a class="guide-step ${s.roles.includes(role)?'me':''}" href="#${hunter?s.href.hunter:s.href.all}"><div class="gs-top"><span class="gs-n">${s.n}</span>${ic(s.icon)}<span class="gs-who">${s.who}</span></div><h3>${s.t}</h3><p>${s.p}</p><div class="gs-foot">${hunter?s.foot.hunter:s.foot.all}</div></a>`).join('')}</div></div></section>`;
}
ACT.toggleGuide = () => { guideHidden = !guideHidden; try{ localStorage.setItem('guide-hidden', guideHidden?'1':'0'); }catch(e){} App.render(); };

/* ---------- Common blocks ---------- */
const empty = (icon, title, text, action='') => `<div class="empty">${ic(icon)}<h3>${title}</h3><p>${text}</p>${action}</div>`;
const skeleton = (rows=4) => `<div class="stack" aria-busy="true"><p class="muted dense">Carregando…</p>${Array.from({length:rows},()=>`<div class="card"><div class="sk" style="height:14px;width:38%"></div><div class="sk" style="height:12px;width:62%;margin-top:10px"></div><div class="sk" style="height:4px;width:30%;margin-top:14px"></div></div>`).join('')}</div>`;
const errorBox = () => `<div class="error-box">${ic('triangle-alert')}<div style="flex:1"><b>Não foi possível carregar.</b><p class="dense">A conexão com o servidor falhou. Seus dados não foram perdidos.</p></div><button class="btn btn-light btn-sm" data-act="retry">${ic('refresh-cw')}Tentar de novo</button></div>`;
const pager = (shown, total, unit='itens') => `<div class="pager"><span>Mostrando ${shown} de ${total} ${unit}</span><div class="row"><button class="btn btn-secondary btn-sm" disabled>${ic('chevron-left')}Anterior</button><span>Página 1 de ${Math.ceil(total/50)}</span><button class="btn btn-secondary btn-sm">Próxima${ic('chevron-right')}</button></div></div>`;
const seg = (name, opts, on) => `<div class="seg" role="tablist">${opts.map(([v,l])=>`<button role="tab" aria-selected="${v===on}" class="${v===on?'on':''}" data-act="seg" data-name="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
const selectHtml = (id, opts, val, cls='') => `<select class="select ${cls}" ${id?`id="${id}"`:''}>${opts.map(o=>{ const [v,l] = Array.isArray(o)?o:[o,o]; return `<option value="${esc(v)}" ${v===val?'selected':''}>${esc(l)}</option>`; }).join('')}</select>`;
const col = (label, count, cards, attn=false) => `<div class="col ${attn?'attn':''}">${cards || '<p class="dense subtle" style="padding:10px;text-align:center">Nada aqui.</p>'}<div class="col-foot ${attn?'attn':''}">${label}<b>${count}</b></div></div>`;

window.UI = { esc, ic, P, C, S, pct, pctTxt, pctNum, av, chBadge, personaBadge, statusBadge, flagBadge, track, dashbar, signal, sigKind, meter, stat, naEmpresa, aEmpresa,
  renderMsg, rawMsg, missingFor, msgValues, toast, openDialog, closeDialog, confirmDialog, openDrawer, closeDrawer, celebrate, copyText, empty, skeleton, errorBox, pager, seg, selectHtml, col, guide, mascot };

/* ---------- Shell ---------- */
const VIEWERS = [ ['ana','Hunter'], ['julia','Ingressante'], ['helena','CN'], ['gabriel','LO'], ['igor','GC'], ['rafaela',null], ['logout',null] ];
const H = ['Hunter','Ingressante'], L = ['CN','LO','GC'];
const SECTIONS = [
  { id:'inicio', label:'Início', icon:'house', roles:'*', routes:[['inicio','Início']] },
  { id:'envios', label:'Envios de hoje', icon:'send', roles:H, routes:[['envios','Envios de hoje']], count:'queue' },
  { id:'conversas', label:'Conversas', icon:'messages-square', roles:H, routes:[['conversas','Conversas']] },
  { id:'base', label:'Contatos e empresas', icon:'users', roles:'*', routes:[['contatos','Contatos'],['empresas','Empresas',H],['importar','Importar conexões',H]] },
  { id:'ats', label:'ATs', icon:'calendar-check', roles:'*', routes:[['ats','ATs'],['conciliacao','Conciliação',L]], count:'rec' },
  { id:'painel', label:'Painel', icon:'layout-dashboard', roles:L, routes:[['painel','Semana'],['hunters','Hunters'],['competicao','Competição'],['testes-ab','Testes A/B']] },
  { id:'modelos', label:'Modelos de mensagem', icon:'book-open', roles:'*', routes:[['modelos','Modelos de mensagem']] },
  { id:'config', label:'Configuração', icon:'sliders-horizontal', roles:['LO'], routes:[['ciclos','Ciclos e semanas'],['alocacoes','Alocações'],['cadencia','Cadência e mensagens'],['personas','Personas'],['setores','Setores e portes'],['bloqueios','Bloqueios']] },
  { id:'pessoas', label:'Pessoas e papéis', icon:'shield-check', roles:['GC'], routes:[['pessoas','Pessoas e papéis']] },
];
const state = { viewer:'ana', route:'inicio', pstate:'normal', expanded:false };
try { const s = JSON.parse(localStorage.getItem('proto-state')||'{}'); Object.assign(state, s); } catch(e){}
const save = () => { try{ localStorage.setItem('proto-state', JSON.stringify({viewer:state.viewer, expanded:state.expanded})); }catch(e){} };
const roles = () => P(state.viewer)?.roles || [];
const mainRole = () => (VIEWERS.find(v=>v[0]===state.viewer)||[])[1] || roles()[0];
const has = rs => rs==='*' ? roles().length>0 : rs.some(r => roles().includes(r));
const sectionsFor = () => SECTIONS.filter(s=>has(s.roles)).map(s=>({...s, routes:s.routes.filter(r=>!r[2] || has(r[2]))})).filter(s=>s.routes.length);
const allowed = () => sectionsFor().flatMap(s=>s.routes.map(r=>r[0]));
const sectionOf = r => sectionsFor().find(s=>s.routes.some(x=>x[0]===r));
const isLeader = () => has(L), isHunter = () => has(H);
function counts(){ return { queue: window.QUEUE_COUNT ? window.QUEUE_COUNT() : 9, rec: isLeader() ? D.reconcile.length : 0 }; }

function rail(){
  const p = P(state.viewer), cnt = counts(), secs = sectionsFor(), cur = sectionOf(state.route);
  const groups = [['inicio','envios','conversas','base','ats'],['painel','modelos'],['config','pessoas']];
  const items = groups.map(g => secs.filter(s=>g.includes(s.id)).map(s=>`<a href="#${s.routes[0][0]}" class="${cur&&cur.id===s.id?'active':''}" ${cur&&cur.id===s.id?'aria-current="page"':''} aria-label="${s.label}" data-tip="${s.label}">${ic(s.icon)}<span class="lbl">${s.label}</span>${s.count&&cnt[s.count]?`<span class="cnt ${s.count==='rec'?'alert':''}">${cnt[s.count]}</span>`:''}</a>`).join('')).filter(Boolean).join('<span class="rail-sep"></span>');
  return `<nav class="rail" aria-label="Navegação"><div class="rail-logo" title="Outbound NTec">${mascot(40)}</div>${items}
    <div class="rail-foot"><button class="me-btn" data-act="meMenu" aria-label="${esc(p.name)}: menu da conta">${av(p.id,'lg')}<span class="meta"><b>${esc(p.name)}</b><span>${p.roles.join(' · ')}</span></span></button></div></nav>`;
}
function viewAs(){
  return `<label class="viewas">Ver como <select class="select input-sm" data-chg="viewer">${VIEWERS.map(([v,r])=>{ const p = P(v); const l = v==='logout' ? 'Deslogado (tela de login)' : r ? `${p.name} (${r}${p.roles.length>1?' · também '+p.roles.filter(x=>x!==r).join(', '):''})` : `${p.name} (sem papel)`; return `<option value="${v}" ${v===state.viewer?'selected':''}>${l}</option>`; }).join('')}</select></label>`;
}
function protoBar(sc){
  const extra = (sc && sc.states) || [];
  const states = [['normal','Normal'],['vazio','Vazio'],['carregando','Carregando'],['erro','Erro'],...extra];
  return `<div class="proto" aria-label="Controles do protótipo"><b>Protótipo</b>${sc?'':viewAs()}${sc?`<label>Estado da tela <select data-chg="pstate">${states.map(([v,l])=>`<option value="${v}" ${v===state.pstate?'selected':''}>${l}</option>`).join('')}</select></label>`:''}</div>`;
}
function header(sc, ctx){
  const sec = sectionOf(state.route);
  const title = sec.routes.length>1 ? sec.label : sc.title ? (typeof sc.title==='function'?sc.title(ctx):sc.title) : sec.label;
  const sub = sc.sub ? (typeof sc.sub==='function'?sc.sub(ctx):sc.sub) : '';
  const tabs = sc.tabs ? sc.tabs(ctx) : (sec.routes.length>1 ? `<div class="seg" role="tablist">${sec.routes.map(([r,l])=>`<a href="#${r}" role="tab" class="${r===state.route?'on':''}" aria-selected="${r===state.route}">${l}${r==='conciliacao'&&D.reconcile.length?`<span class="cnt late">${D.reconcile.length}</span>`:''}</a>`).join('')}</div>` : '');
  return `<header class="top"><div class="title-row"><button class="icon-btn" data-act="expand" aria-label="${state.expanded?'Recolher':'Expandir'} a navegação" title="${state.expanded?'Recolher':'Expandir'} a navegação">${ic('panel-left')}</button>
    <div><h1>${title}</h1><p class="sub">${sub || `NTec · Ciclo ${D.cycle.code} · ${D.week.n} · ${D.week.dates}`}</p></div>${sc.stats?`<div class="right"><div class="stats">${sc.stats(ctx)}</div></div>`:''}</div>
    ${tabs?`<div>${tabs}</div>`:''}
    <div class="ctl-row">${viewAs()}<button class="badge" style="height:30px;padding:0 12px;border:0;cursor:${isLeader()?'pointer':'default'}" ${isLeader()?'data-act="pickWeek"':''} title="${isLeader()?'Trocar ciclo ou semana':'Ciclo e semana atuais'}">${ic('calendar-range')}Ciclo ${D.cycle.code} · ${D.week.n} · ${D.week.dates}${isLeader()?ic('chevron-down'):''}</button><span class="spacer"></span>${sc.actions?`<div class="row">${sc.actions(ctx)}</div>`:''}</div></header>`;
}
function render(){
  const root = document.getElementById('root');
  if(state.viewer==='logout'){ root.innerHTML = SCREENS.login.body({}) + protoBar(null); return; }
  if(!roles().length){ root.innerHTML = SCREENS.aguardando.body({person:P(state.viewer)}) + protoBar(null); return; }
  if(!allowed().includes(state.route)) state.route = 'inicio';
  const sc = SCREENS[state.route]; const ctx = { viewer:state.viewer, person:P(state.viewer), roles:roles(), role:mainRole(), leader:isLeader(), hunter:isHunter(), st:state.pstate };
  let body;
  if(state.pstate==='carregando' && !sc.customLoading) body = skeleton(4);
  else if(state.pstate==='erro') body = errorBox();
  else body = sc.body(ctx);
  root.innerHTML = `<div class="app ${state.expanded?'expanded':''}">${rail()}<div><div class="mobile-bar"><button class="icon-btn" data-act="navOpen" aria-label="Abrir menu">${ic('list')}</button><b class="heading">Outbound NTec</b></div><main class="main"><div class="page">${header(sc, ctx)}${body}</div></main></div></div>${protoBar(sc)}`;
  sc.mount && sc.mount(ctx);
}
function route(){ const r = (location.hash||'').slice(1); const prev = state.route; state.route = r || state.route || 'inicio'; if(prev!==state.route) state.pstate='normal'; closeDrawer(); closeDialog(); render(); window.scrollTo(0,0); }
window.App = { state, render, go: r => { location.hash = r; } };

ACT.closeDialog = closeDialog; ACT.closeDrawer = closeDrawer;
ACT.expand = () => { state.expanded = !state.expanded; save(); render(); };
ACT.navOpen = () => document.querySelector('.app').classList.toggle('nav-open');
ACT.logout = () => { closeDialog(); state.viewer='logout'; save(); render(); };
ACT.retry = () => { state.pstate='normal'; render(); };
ACT.seg = el => { const sc = SCREENS[state.route]; sc.ui = sc.ui||{}; sc.ui[el.dataset.name] = el.dataset.v; render(); };
ACT.meMenu = () => { const p = P(state.viewer); openDialog({ title:esc(p.name), sub:`${esc(p.email)} · ${p.roles.join(' · ')} no ciclo ${D.cycle.code}`, body:`<button class="btn btn-secondary" style="justify-content:flex-start" data-act="logout">${ic('log-out')}Sair</button>` }); };
ACT.pickWeek = () => openDialog({ title:'Ciclo e semana', sub:'Muda o período das telas de liderança.', body:`<div class="g2 grid"><div class="field"><label for="pw-c">Ciclo</label>${selectHtml('pw-c', D.cycles.map(c=>c.code), '26.2')}</div><div class="field"><label for="pw-w">Semana</label>${selectHtml('pw-w', D.weeks.map(w=>[w.n, `${w.n} · ${w.dates}${w.current?' (atual)':''}`]), 'S08')}</div></div>`, foot:`<button class="btn btn-secondary" data-act="closeDialog">Cancelar</button><button class="btn btn-light" data-act="closeDialog">Aplicar</button>` });

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if(!el) return; const f = ACT[el.dataset.act]; if(f){ e.preventDefault(); f(el, e); } });
document.addEventListener('change', e => {
  const el = e.target.closest('[data-chg]'); if(!el) return;
  if(el.dataset.chg==='viewer'){ state.viewer = el.value; state.pstate='normal'; save(); state.route='inicio'; if(location.hash!=='#inicio') location.hash = 'inicio'; render(); return; }
  if(el.dataset.chg==='pstate'){ state.pstate = el.value; render(); return; }
  const f = ACT[el.dataset.chg]; f && f(el, e);
});
document.addEventListener('input', e => { const el = e.target.closest('[data-inp]'); if(!el) return; const f = ACT[el.dataset.inp]; f && f(el, e); });
document.addEventListener('keydown', e => { if(e.key==='Escape'){ closeDialog(); closeDrawer(); document.querySelector('.celebrate-pop')?.remove(); } });
let tip; document.addEventListener('mouseover', e => { const a = e.target.closest('.rail a[data-tip]'); tip?.remove(); tip=null; if(!a || document.querySelector('.app.expanded')) return; const r = a.getBoundingClientRect(); tip = document.createElement('div'); tip.className='rail-tip'; tip.textContent = a.dataset.tip; tip.style.left = (r.right+10)+'px'; tip.style.top = (r.top+r.height/2-13)+'px'; document.body.appendChild(tip); });
window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', () => { if(location.hash) state.route = location.hash.slice(1); route(); });
}
