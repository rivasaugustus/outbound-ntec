/* 5.0 Login e "Aguardando acesso" */
{
const { ic, esc, track, mascot, av } = UI;
let loginState = 'idle';
const gLogo = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;
const art = () => `<section class="panel auth-art">
  <div class="row" style="gap:12px">${mascot(48, true)}<div><b class="heading" style="font-size:17px">Outbound NTec</b><div class="dense muted">Núcleo de Tecnologia e Inovação · Poli Júnior</div></div></div>
  <div class="stack" style="gap:10px"><h1 style="font-size:34px;line-height:40px">Da conexão à AT,<br>um toque por vez.</h1><p class="muted" style="font-size:15px;line-height:22px;max-width:440px">Cadência do dia, conversas e as ATs da semana, num lugar só.</p></div>
  <div class="board" style="grid-auto-columns:minmax(0,1fr)">${[['Atrasado','Marina Coelho','Hospital Santa Aurora',['sent','late'],true],['Hoje','Rafael Duarte','Rede Bom Preço',['sent','sent','next'],false],['AT marcada','Lucas Ferreira','TransVale Logística',['sent','sent','sent','sent','sent'],false]]
    .map(([c,n,e,t,a])=>`<div class="col" style="min-height:0"><div class="kcard ${a?'attn':''}" style="cursor:default"><h3>${n}</h3><div class="meta">${e}</div>${track(t)}</div><div class="col-foot ${a?'attn':''}">${c}</div></div>`).join('')}</div>
  <p class="caption subtle">Dados de exemplo.</p></section>`;
SCREENS.login = { body: () => `<div class="auth"><div class="auth-card">${art()}<section class="panel auth-form">
  <div><h1>Entrar</h1><p class="muted" style="margin-top:6px">Entre com seu e-mail @polijunior.com.br</p></div>
  ${loginState==='error'?`<div class="banner danger" role="alert">${ic('circle-alert')}<span class="grow">Use um e-mail @polijunior.com.br. A conta <b>ana.ribeiro@gmail.com</b> não tem acesso.</span></div>`:''}
  <button class="gbtn" data-act="googleLogin" ${loginState==='loading'?'disabled':''}>${loginState==='loading'?`${ic('loader-circle')} Abrindo o Google…`:`${gLogo} Entrar com Google`}</button>
  <p class="caption subtle">Não há senha nem cadastro. O acesso de cada ciclo é liberado pelo GC.</p>
  <div class="row caption subtle" style="margin-top:auto">Protótipo, ver estado: <button class="linkbtn" data-act="loginState" data-v="idle">padrão</button>·<button class="linkbtn" data-act="loginState" data-v="loading">carregando</button>·<button class="linkbtn" data-act="loginState" data-v="error">erro</button></div>
</section></div></div>` };
ACT.loginState = el => { loginState = el.dataset.v; App.render(); };
ACT.googleLogin = () => { loginState='loading'; App.render(); setTimeout(()=>{ loginState='idle'; App.state.viewer='ana'; App.state.route='inicio'; location.hash='inicio'; App.render(); }, 900); };
SCREENS.aguardando = { body: ({person}) => `<div class="auth"><section class="panel" style="width:min(520px,100%);padding:32px;display:flex;flex-direction:column;gap:18px;align-items:flex-start">
  ${mascot(96)}<div><h1>Quase lá.</h1><p class="muted" style="margin-top:6px">Seu login funcionou, mas falta o GC liberar seu papel no ciclo ${D.cycle.code}.</p></div>
  <div class="card row" style="width:100%">${av(person.id,'lg')}<div><b class="heading">${esc(person.name)}</b><div class="dense muted">${esc(person.email)}</div></div></div>
  <div class="banner info" style="width:100%">${ic('lock')}<span class="grow"><b>Seu acesso ainda não foi liberado.</b> Fale com o GC (Igor Mendes).</span></div>
  <button class="btn btn-light" data-act="logout">${ic('log-out')}Sair</button></section></div>` };
}
