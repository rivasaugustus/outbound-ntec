/* 5.0 Login e "Aguardando acesso" */
{
const { ic, esc, track } = UI;
let loginState = 'idle';
const gLogo = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;
const art = () => `<div class="auth-art">
  <div class="row"><span class="brand-mark"><svg viewBox="0 0 24 24" width="20" height="20"><rect x="2" y="10.5" width="4.5" height="3" rx="1.5" fill="currentColor" opacity=".35"/><rect x="8" y="10.5" width="4.5" height="3" rx="1.5" fill="currentColor" opacity=".6"/><rect x="14" y="10.5" width="4.5" height="3" rx="1.5" fill="currentColor"/><path d="M19.5 7.5 23 12l-3.5 4.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg></span><b class="heading" style="font-family:var(--font-display);font-size:18px">Outbound NTec</b></div>
  <div class="stack" style="gap:18px;max-width:460px">
    <h1 style="font-size:40px;line-height:44px">Da conexão à AT, um toque por vez.</h1>
    <p class="muted" style="font-size:16px;line-height:24px">A operação do outbound do Núcleo de Tecnologia e Inovação da Poli Júnior: cadência do dia, conversas e ATs da semana.</p>
    <div class="stack" style="gap:10px;margin-top:8px">
      ${[['Marina Coelho','Hospital Santa Aurora',['sent','late'],'Atrasado'],['Rafael Duarte','Rede Bom Preço',['sent','sent','next'],'Hoje'],['Lucas Ferreira','TransVale Logística',['sent','sent','sent','sent','sent'],'AT marcada']]
        .map(([n,c,t,s])=>`<div class="card row-between"><div><b class="heading">${n}</b><div class="dense muted">${c}</div></div><div class="row">${track(t,1,true)}<span class="badge ${s==='Atrasado'?'b-danger':s==='Hoje'?'b-li':'b-ok'}">${s}</span></div></div>`).join('')}
    </div>
  </div>
  <p class="caption subtle">Dados de exemplo.</p></div>`;
SCREENS.login = { body: () => `<div class="auth">${art()}<div class="auth-form"><div class="auth-box">
  <div><h1>Entrar</h1><p class="muted" style="margin-top:6px">Entre com seu e-mail @polijunior.com.br</p></div>
  ${loginState==='error'?`<div class="banner danger" role="alert">${ic('circle-alert')}<span class="grow">Use um e-mail @polijunior.com.br. A conta <b>ana.ribeiro@gmail.com</b> não tem acesso.</span></div>`:''}
  <button class="gbtn" data-act="googleLogin" ${loginState==='loading'?'disabled':''}>${loginState==='loading'?`${ic('loader-circle')} Abrindo o Google…`:`${gLogo} Entrar com Google`}</button>
  <p class="caption subtle">Não há senha nem cadastro. O acesso é liberado pelo GC para cada ciclo.</p>
  <div class="row caption subtle">Ver estado: <button class="linkbtn" data-act="loginState" data-v="idle">padrão</button>·<button class="linkbtn" data-act="loginState" data-v="loading">carregando</button>·<button class="linkbtn" data-act="loginState" data-v="error">erro</button></div>
</div></div></div>` };
ACT.loginState = el => { loginState = el.dataset.v; App.render(); };
ACT.googleLogin = () => { loginState='loading'; App.render(); setTimeout(()=>{ loginState='idle'; App.state.viewer='ana'; App.state.route='inicio'; location.hash='inicio'; App.render(); }, 900); };
SCREENS.aguardando = { body: ({person}) => `<div class="auth"><div class="auth-art" style="justify-content:center"><div class="stack" style="max-width:420px">${ic('hourglass')}<h1 style="font-size:34px;line-height:40px">Quase lá.</h1><p class="muted">Seu login funcionou. Falta o GC liberar seu papel no ciclo ${D.cycle.code}.</p></div></div>
  <div class="auth-form"><div class="auth-box"><div class="row">${UI.av(person.id,'lg')}<div><b class="heading">${esc(person.name)}</b><div class="dense muted">${esc(person.email)}</div></div></div>
  <div class="banner info">${ic('lock')}<span class="grow"><b>Seu acesso ainda não foi liberado.</b> Fale com o GC (Igor Mendes).</span></div>
  <button class="btn btn-secondary btn-lg" data-act="logout">${ic('log-out')}Sair</button></div></div></div>` };
}
