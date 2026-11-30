/* Evolução semanal (liderança) + chart helpers (column, line, sparkline) */
{
const { ic, esc, P, av, seg, stat, pctNum } = UI;
const T = D.trend;
const MARK = '#E2E0DC', GOAL = '#6AAEFF', GRID = 'rgba(255,248,235,.08)';
const nf = (v, d=0) => Number(v).toFixed(d).replace('.',',');

/* Static sparkline for stat tiles */
function spark(values, { w=96, h=30, goal=null }={}){
  const min = Math.min(...values, goal ?? Infinity), max = Math.max(...values, goal ?? -Infinity), r = max-min || 1;
  const x = i => 3 + i*(w-6)/(values.length-1), y = v => h-3 - (v-min)/r*(h-6);
  const pts = values.map((v,i)=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${goal!=null?`<line x1="0" x2="${w}" y1="${y(goal)}" y2="${y(goal)}" stroke="${GOAL}" stroke-width="1" opacity=".7"/>`:''}<polyline points="${pts}" fill="none" stroke="${MARK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(values.length-1)}" cy="${y(values.at(-1))}" r="3.5" fill="${GOAL}" stroke="#3A3834" stroke-width="2"/></svg>`;
}
function niceMax(v){ const p = Math.pow(10, Math.floor(Math.log10(v||1))); const n = v/p; return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p; }

/* Interactive chart: kind 'col' | 'line'. cfg: values, goal?, labels, fmt, tip(i), yMax?, partialLast */
function draw(el, cfg){
  const W = el.clientWidth, H = el.clientHeight; if(!W || !H) return;
  const m = { l:30, r:cfg.kind==='line'?44:14, t:14, b:24 };
  const n = cfg.values.length, vmax = cfg.yMax ?? niceMax(Math.max(...cfg.values, ...(cfg.goal||[0]))*1.1), vmin = cfg.yMin ?? 0;
  const iw = W-m.l-m.r, ih = H-m.t-m.b;
  const band = iw/n, cx = i => m.l + band*i + band/2;
  const y = v => m.t + ih - (v-vmin)/(vmax-vmin)*ih;
  const ticks = [vmin, vmin+(vmax-vmin)/2, vmax];
  let g = ticks.map(t=>`<line x1="${m.l}" x2="${W-m.r}" y1="${y(t)}" y2="${y(t)}" stroke="${GRID}"/><text x="${m.l-8}" y="${y(t)+4}" text-anchor="end">${cfg.tickFmt?cfg.tickFmt(t):nf(t, t%1?1:0)}</text>`).join('');
  g += cfg.labels.map((l,i)=>`<text x="${cx(i)}" y="${H-6}" text-anchor="middle" ${i===n-1?'class="lbl-strong"':''}>${l}${i===n-1&&cfg.partialLast?'*':''}</text>`).join('');
  if(cfg.kind==='col'){
    const bw = Math.min(24, band*.55);
    g += cfg.values.map((v,i)=>{ const x0 = cx(i)-bw/2, y0 = y(v), h0 = y(vmin)-y0, rr = Math.min(4,h0); const partial = cfg.partialLast && i===n-1;
      return `<path d="M${x0},${y(vmin)} V${y0+rr} Q${x0},${y0} ${x0+rr},${y0} H${x0+bw-rr} Q${x0+bw},${y0} ${x0+bw},${y0+rr} V${y(vmin)} Z" fill="${MARK}" opacity="${partial?.45:1}"/>`; }).join('');
    const best = cfg.values.indexOf(Math.max(...cfg.values));
    [best, n-1].filter((v,i,a)=>a.indexOf(v)===i).forEach(i=>{ g += `<text x="${cx(i)}" y="${y(cfg.values[i])-6}" text-anchor="middle" class="lbl-strong">${cfg.fmt(cfg.values[i])}</text>`; });
  } else {
    const pts = cfg.values.map((v,i)=>[cx(i), y(v)]);
    const solid = cfg.partialLast ? pts.slice(0,-1) : pts;
    g += `<path d="M${pts[0][0]},${y(vmin)} ${pts.map(p=>`L${p[0]},${p[1]}`).join(' ')} L${pts.at(-1)[0]},${y(vmin)} Z" fill="${MARK}" opacity=".06"/>`;
    g += `<polyline points="${solid.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${MARK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if(cfg.partialLast) g += `<polyline points="${pts.slice(-2).map(p=>p.join(',')).join(' ')}" fill="none" stroke="${MARK}" stroke-width="2" stroke-linecap="round" opacity=".45"/>`;
    const last = pts.at(-1); g += `<circle cx="${last[0]}" cy="${last[1]}" r="4.5" fill="${cfg.partialLast?'#25231F':MARK}" stroke="${MARK}" stroke-width="2"/>`;
    g += `<text x="${last[0]+10}" y="${last[1]+4}" class="lbl-strong">${cfg.fmt(cfg.values.at(-1))}</text>`;
  }
  if(cfg.goal){ const gp = cfg.goal.map((v,i)=>`${i?'L':'M'}${m.l+band*i},${y(v)} H${m.l+band*(i+1)}`).join(' '); g += `<path d="${gp}" fill="none" stroke="${GOAL}" stroke-width="1.5"/><text x="${W-m.r+(cfg.kind==='line'?4:-2)}" y="${y(cfg.goal.at(-1))-6}" text-anchor="${cfg.kind==='line'?'start':'end'}" fill="${GOAL}" style="fill:${GOAL}">meta</text>`; }
  g += `<line class="xh" x1="0" x2="0" y1="${m.t}" y2="${m.t+ih}" stroke="rgba(255,248,235,.35)" visibility="hidden"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.aria)}">${g}</svg><div class="hit" tabindex="0" style="position:absolute;inset:0" aria-label="${esc(cfg.aria)}. Use as setas para ler semana a semana."></div><div class="chart-tip" hidden></div>`;
  const hit = el.querySelector('.hit'), tip = el.querySelector('.chart-tip'), xh = el.querySelector('.xh');
  let cur = -1;
  const show = i => { cur = i; xh.setAttribute('x1', cx(i)); xh.setAttribute('x2', cx(i)); xh.setAttribute('visibility','visible'); tip.hidden = false; tip.innerHTML = cfg.tip(i); tip.style.left = Math.min(Math.max(cx(i), 70), W-70)+'px'; tip.style.top = (cfg.kind==='col' ? y(cfg.values[i]) : y(cfg.values[i]))+'px'; };
  const hide = () => { cur = -1; xh.setAttribute('visibility','hidden'); tip.hidden = true; };
  hit.onmousemove = e => { const r = el.getBoundingClientRect(); const i = Math.max(0, Math.min(n-1, Math.floor((e.clientX-r.left-m.l)/band))); if(i!==cur) show(i); };
  hit.onmouseleave = hide; hit.onblur = hide;
  hit.onkeydown = e => { if(e.key==='ArrowRight'||e.key==='ArrowLeft'){ e.preventDefault(); show(Math.max(0, Math.min(n-1, (cur<0?n-1:cur)+(e.key==='ArrowRight'?1:-1)))); } };
  hit.onfocus = () => show(n-1);
}
const charts = [];
function chart(id, cfg){ charts.push([id, cfg]); return `<div class="fig ${cfg.tall?'tall':''}" id="${id}"></div>`; }
let ro;
function mountCharts(){
  const list = charts.splice(0);
  ro && ro.disconnect();
  ro = new ResizeObserver(entries => entries.forEach(en => { const c = list.find(([id])=>id===en.target.id); c && draw(en.target, c[1]); }));
  list.forEach(([id, cfg]) => { const el = document.getElementById(id); if(el){ draw(el, cfg); ro.observe(el); } });
}
window.Charts = { spark, chart, mountCharts };

/* ---------- Screen ---------- */
const delta = (a, b, upGood=true, unit='', d=0) => { const df = a-b; if(Math.abs(df) < 1e-9) return `<span class="d">igual a S07</span>`; const good = upGood ? df>0 : df<0; return `<span class="d ${good?'ok-text':'danger-text'}">${df>0?'+':'−'}${nf(Math.abs(df), d)}${unit} vs. S07</span>`; };
const wk = T.weeks, last = wk.length-1, prev = last-1;
const respRate = T.resp.map((r,i)=>pctNum(r, T.sends[i])), posRate = T.posToAt.map(([a,p])=>pctNum(a,p));
function mini(id, title, sub, valueHtml, deltaHtml, cfg){
  return `<section class="panel" style="padding:16px 16px 12px"><div class="mini-head"><div><h3>${title}</h3><p class="caption muted" style="margin-top:2px">${sub}</p></div><div><div class="v">${valueHtml}</div>${deltaHtml}</div></div>${chart(id, cfg)}</section>`;
}
function teamView(){
  const hit = T.ats.slice(0,-1).filter((v,i)=>v>=T.atGoal[i]).length;
  const base = { labels:wk, partialLast:true };
  return `<section class="panel"><div class="panel-head"><div><h2>ATs por semana: meta batida em ${hit} de ${last} semanas fechadas</h2><p>Uma AT conta na semana em que foi registrada. A meta da equipe subiu de 8 para 12 em S04. * S08 parcial, até 27/11.</p></div>
      <div class="legend"><span class="k"><i class="sw bar"></i>ATs marcadas</span><span class="k"><i class="sw" style="background:${GOAL}"></i>Meta da equipe</span></div></div>
    ${chart('c-ats', { ...base, kind:'col', tall:true, values:T.ats, goal:T.atGoal, yMax:15, fmt:v=>v, aria:`ATs por semana de S01 a S08: ${T.ats.join(', ')}`, tip:i=>`<b>${wk[i]} · ${T.ats[i]} ATs</b>meta ${T.atGoal[i]}${i===last?' · parcial':''}${T.ats[i]>=T.atGoal[i]?' · meta batida':''}` })}</section>
  <div class="grid g3">
    ${mini('c-emp','Empresas por hunter','Média da equipe vs. meta N', nf(T.empAvg[last],1), delta(T.empAvg[last], T.empAvg[prev], true, '', 1),
      { ...base, kind:'line', values:T.empAvg, goal:T.empGoal, yMin:0, yMax:12, fmt:v=>nf(v,1), aria:'Empresas por hunter por semana', tip:i=>`<b>${wk[i]} · ${nf(T.empAvg[i],1)} empresas</b>meta ${T.empGoal[i]} por hunter` })}
    ${mini('c-ontime','Toques feitos no dia','% dos toques previstos feitos na data', `${T.onTime[last]}%`, delta(T.onTime[last], T.onTime[prev], true, ' p.p.'),
      { ...base, kind:'line', values:T.onTime, yMin:50, yMax:100, fmt:v=>v+'%', tickFmt:v=>v+'%', aria:'Percentual de toques no dia por semana', tip:i=>`<b>${wk[i]} · ${T.onTime[i]}%</b>dos toques feitos no dia previsto` })}
    ${mini('c-late','Toques atrasados','Em aberto no fim da semana', T.late[last], delta(T.late[last], T.late[prev], false),
      { ...base, kind:'line', values:T.late, yMin:0, yMax:20, fmt:v=>v, aria:'Toques atrasados por semana', tip:i=>`<b>${wk[i]} · ${T.late[i]} atrasados</b>no fim da semana` })}
    ${mini('c-resp','Taxa de resposta','Respostas sobre toques enviados', `${nf(respRate[last],1)}%`, delta(respRate[last], respRate[prev], true, ' p.p.', 1),
      { ...base, kind:'line', values:respRate, yMin:0, yMax:20, fmt:v=>nf(v,1)+'%', tickFmt:v=>v+'%', aria:'Taxa de resposta por semana', tip:i=>`<b>${wk[i]} · ${nf(respRate[i],1)}%</b>${T.resp[i]} de ${T.sends[i]} toques` })}
    ${mini('c-pos','Positiva → AT','ATs sobre respostas positivas', `${nf(posRate[last],1)}%`, delta(posRate[last], posRate[prev], true, ' p.p.', 1),
      { ...base, kind:'line', values:posRate, yMin:0, yMax:100, fmt:v=>nf(v,0)+'%', tickFmt:v=>v+'%', aria:'Conversão de resposta positiva em AT por semana', tip:i=>`<b>${wk[i]} · ${nf(posRate[i],1)}%</b>${T.posToAt[i][0]} ATs de ${T.posToAt[i][1]} positivas` })}
    ${mini('c-adv','ATs que avançaram','Aprofundamento ou Proposta no Pipedrive', T.adv[last], delta(T.adv[last], T.adv[prev], true),
      { ...base, kind:'col', values:T.adv, yMin:0, yMax:5, fmt:v=>v, aria:'ATs que avançaram por semana', tip:i=>`<b>${wk[i]} · ${T.adv[i]} avançaram</b>de ${T.ats[i]} ATs da semana` })}
  </div>
  <details class="panel"><summary class="row-between" style="cursor:pointer;list-style:none"><b class="heading">Ver tabela</b><span class="dense muted">Todos os números por semana</span></summary>
    <div class="table-wrap" style="margin-top:12px"><table class="t"><thead><tr><th>Métrica</th>${wk.map((w,i)=>`<th class="r">${w}${i===last?'*':''}</th>`).join('')}</tr></thead><tbody>
    ${[['ATs marcadas',T.ats],['Meta de ATs',T.atGoal],['Empresas por hunter',T.empAvg.map(v=>nf(v,1))],['Toques no dia',T.onTime.map(v=>v+'%')],['Atrasados',T.late],['Taxa de resposta',T.resp.map((r,i)=>`${nf(respRate[i],1)}% (${r}/${T.sends[i]})`)],['Positiva → AT',T.posToAt.map(([a,p],i)=>`${nf(posRate[i],0)}% (${a}/${p})`)],['Avançaram',T.adv]].map(([k,vals])=>`<tr><td class="name">${k}</td>${vals.map(v=>`<td class="r num nowrap">${v}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div></details>`;
}
const HMET = { ats:['ATs por semana', 'byHunter', v=>v, 0, 4, null, 'ATs'], emp:['Empresas por semana', 'empByHunter', v=>v, 0, 14, T.empGoal, 'empresas'], ontime:['% de toques no dia', 'onTimeByHunter', v=>v+'%', 50, 100, null, 'no dia'] };
function huntersView(){
  const k = (SCREENS.evolucao.ui||{}).metric || 'ontime'; const [title, key, fmt, lo, hi, goal, unit] = HMET[k];
  const finding = { ontime:'Diego e Felipe caíram nas últimas 3 semanas; o resto está estável acima de 85%.', emp:'Felipe ficou abaixo da meta em todas as semanas desde S04.', ats:'Bruno e Ana marcaram 2 ATs por semana desde S06.' }[k];
  return `<section class="panel"><div class="panel-head"><div><h2>${finding}</h2><p>${title}, um gráfico por hunter, na mesma escala. * S08 parcial.</p></div>${seg('metric',[['ontime','% no dia'],['emp','Empresas'],['ats','ATs']], k)}</div>
    <div class="grid g3">${D.hunters.map(h=>{ const vals = T[key][h]; return `<div class="card" style="padding:12px 14px 6px"><div class="mini-head"><span class="row" style="gap:8px">${av(h)}<b class="heading">${P(h).name}</b></span><div class="v" style="font-size:18px">${fmt(vals.at(-1))}</div></div>${chart('h-'+h, { kind:'line', labels:wk, values:vals, goal, yMin:lo, yMax:hi, partialLast:true, fmt, tickFmt:v=>k==='ontime'?v+'%':nf(v), aria:`${title} de ${P(h).name}`, tip:i=>`<b>${wk[i]} · ${fmt(vals[i])} ${k==='ats'?'ATs':k==='emp'?'empresas':''}</b>${P(h).short}${goal?` · meta ${goal[i]}`:''}` })}</div>`; }).join('')}</div></section>`;
}
SCREENS.evolucao = {
  title:'Evolução',
  sub: () => `NTec · Ciclo ${D.cycle.code}, de S01 a S08 · como as métricas andam semana a semana`,
  stats: () => stat(T.ats.reduce((a,b)=>a+b),'ATs no ciclo','lead') + stat(nf(T.ats.reduce((a,b)=>a+b)/T.ats.length,1),'ATs por semana (média)') + stat('S06','melhor semana · 12 ATs'),
  actions: () => seg('scope',[['equipe','Equipe'],['hunters','Por hunter']], (SCREENS.evolucao.ui||{}).scope||'equipe'),
  body: ctx => ctx.st==='vazio' ? UI.empty('chart-line','Ainda não há semanas fechadas','A evolução aparece a partir da segunda semana do ciclo.') : ((SCREENS.evolucao.ui||{}).scope==='hunters' ? huntersView() : teamView()),
  mount: () => mountCharts()
};
}
