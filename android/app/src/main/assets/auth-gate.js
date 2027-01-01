'use strict';
(() => {
 const intro=document.getElementById('intro');
 const gate=document.createElement('section');
 gate.id='authGate';gate.className='auth-gate';gate.hidden=true;
 gate.innerHTML=`<div class="auth-card">
 <span class="auth-kicker">BARRACÃO · ASÉ KWE KESAN</span>
 <h1 id="authTitle">Entrar no aplicativo</h1>
 <p id="authDescription">Entre com sua conta ou crie um cadastro para continuar.</p>
 <form id="authForm">
 <label id="authNameWrap" hidden>Seu nome<input id="authName" autocomplete="name" maxlength="100"></label>
 <label>Nome de usuário<input id="authLogin" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="authLoginHint" required minlength="3" maxlength="32"></label><small id="authLoginHint">Use o usuário cadastrado, sem espaços. Seu nome completo pode ser diferente.</small>
 <label>Senha<input id="authPassword" type="password" autocomplete="current-password" required></label>
 <button id="authSubmit" type="submit">Entrar</button>
 </form>
 <button id="authSwitch" type="button">Criar conta</button>
 <button id="authRetry" type="button" hidden>Tentar novamente</button>
 <p id="authStatus" role="status" aria-live="polite"></p>
 </div>`;
 document.body.append(gate);
 const get=id=>document.getElementById(id);
 let locked=true,register=false,busy=false,checking=false,started=false;
 function mode(value){
  register=value;get('authNameWrap').hidden=!value;get('authName').required=value;
  get('authTitle').textContent=value?'Criar conta':'Entrar no aplicativo';
  get('authSubmit').textContent=value?'Criar conta':'Entrar';
  get('authSwitch').textContent=value?'Já tenho conta':'Criar conta';
  get('authPassword').autocomplete=value?'new-password':'current-password';
  get('authPassword').minLength=10;
  get('authStatus').textContent='';get('authPassword').value='';
 }
 function enable(value){
  busy=!value;get('authSubmit').disabled=!value;get('authSwitch').disabled=!value;
 }
 function show(){
  locked=true;document.body.classList.add('auth-locked');gate.hidden=false;
 }
 function unlock(){
  locked=false;checking=false;enable(true);gate.hidden=true;
  document.body.classList.remove('auth-locked');window.showPendingUpdate?.();get('authPassword').value='';
  get('authStatus').textContent='';get('authRetry').hidden=true;
  window.refreshAccountIndicator?.();if(typeof go==='function')go('home');
 }
 function begin(){
  if(!intro.hidden||!locked||started)return;
  started=true;show();mode(false);
  if(window.CloudSync?.configured()){
   checking=true;enable(false);get('authStatus').textContent='Validando sua sessão…';
   window.CloudSync.validateSession();
  }
 }
 const previous=window.cloudEvent;
 window.cloudEvent=e=>{
  previous?.(e);
  if((e.type==='sessionValid'||e.type==='sessionOffline')&&checking){unlock();return}
  if(e.type==='sessionRequired'&&checking){
   checking=false;enable(true);get('authStatus').textContent='Sua sessão expirou. Entre novamente.';return;
  }
  if(e.type==='sessionUnavailable'&&checking){
   checking=false;enable(true);get('authStatus').textContent='Não foi possível validar a sessão. Verifique a conexão e tente novamente.';
   get('authRetry').hidden=false;return;
  }
  if(e.type==='authenticated'&&locked){unlock();return}
  if(e.type==='loggedOut'&&!locked){
   checking=false;started=false;show();begin();return;
  }
  if(e.type==='error'&&locked&&busy&&!checking){
   enable(true);get('authStatus').textContent=e.message||'Não foi possível entrar.';
  }
 };
 get('authSwitch').onclick=()=>mode(!register);
 get('authForm').onsubmit=e=>{
  e.preventDefault();if(busy)return;
  const login=get('authLogin').value.trim();
  if(!/^[a-z0-9._-]{3,32}$/i.test(login)){
   get('authStatus').textContent='Informe o usuário cadastrado, com 3 a 32 letras sem acentos, números, ponto, traço ou sublinhado. Não use espaços.';
   get('authLogin').focus();return;
  }
  if(get('authPassword').value.length<10){get('authStatus').textContent='A senha deve ter pelo menos 10 caracteres.';get('authPassword').focus();return;}
  enable(false);get('authStatus').textContent=register?'Criando conta…':'Entrando…';
  window.CloudSync.authenticate(get('authLogin').value,get('authPassword').value,get('authName').value,register);
 };
 get('authRetry').onclick=()=>{
  checking=true;enable(false);get('authRetry').hidden=true;get('authStatus').textContent='Validando sua sessão…';
  window.CloudSync.validateSession();
 };
 const back=window.handleBack;
 window.handleBack=()=>locked&&intro.hidden?true:back?.()||false;
 new MutationObserver(begin).observe(intro,{attributes:true,attributeFilter:['hidden']});
 begin();
})();
