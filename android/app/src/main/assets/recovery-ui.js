'use strict';
(() => {
 let seq=0;const pending=new Map(), previous=window.contributionResponse;
 window.contributionResponse=(id,status,raw)=>{
  if(id>=0){previous?.(id,status,raw);return}
  const p=pending.get(id);if(!p)return;pending.delete(id);
  try{const data=JSON.parse(raw);status>=200&&status<300?p.resolve(data):p.reject(Error(data.error||'Falha na conexão.'))}catch(e){p.reject(e)}
 };
 async function api(route,body){
  const path='/api/recovery/'+route;
  if(window.ContributionsBridge)return new Promise((resolve,reject)=>{
   const id=--seq;pending.set(id,{resolve,reject});ContributionsBridge.request(id,path,JSON.stringify(body));
   setTimeout(()=>{if(pending.delete(id))reject(Error('Tempo de conexão esgotado.'))},35000);
  });
  if(window.ContributionWeb)return ContributionWeb(path,body);
  if(window.RecoveryWeb)return RecoveryWeb(path,body);
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json();if(!response.ok)throw Error(data.error||'Falha na conexão.');return data;

 }
 const dialog=document.createElement('dialog');dialog.className='recovery-dialog';
 document.body.append(dialog);
 function open(title,fields,action){
  return new Promise(resolve=>{
   dialog.replaceChildren();const form=document.createElement('form'),h=document.createElement('h2'),status=document.createElement('p');
   h.textContent=title;status.setAttribute('role','status');form.append(h);
   const inputs={};
   for(const [key,label,type,auto] of fields){
    const l=document.createElement('label'),i=document.createElement('input');l.textContent=label;i.type=type;i.required=true;i.autocomplete=auto||'off';l.append(i);form.append(l);inputs[key]=i;
    if(type==='password')i.minLength=10;
   }
   const submit=document.createElement('button'),cancel=document.createElement('button');
   submit.type='submit';submit.textContent='Continuar';cancel.type='button';cancel.textContent='Cancelar';
   form.append(submit,cancel,status);dialog.append(form);
   let done=false;
   function close(value){if(done)return;done=true;dialog.close();resolve(value)}
   cancel.onclick=()=>close(null);dialog.oncancel=e=>{e.preventDefault();close(null)};
   form.onsubmit=async e=>{
    e.preventDefault();submit.disabled=true;status.textContent='Aguarde…';
    try{const values=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]));const result=await action(values);close(result)}
    catch(err){status.textContent=err.message||'Falha na conexão.';submit.disabled=false}
   };
   dialog.showModal();
  });
 }
 const phone=['phone','Celular com DDD','tel','tel'],login=['login','Nome de usuário','text','username'],pass=['password','Senha atual','password','current-password'],code=['code','Código recebido por SMS','text','one-time-code'],newPass=['password','Nova senha (mínimo 10 caracteres)','password','new-password'];
 async function flow(purpose){
  const start=await open(purpose==='link'?'Vincular celular':'Recuperar senha',purpose==='link'?[phone,pass]:[login,phone],v=>api(purpose+'/start',v));
  if(!start)return;
  const result=await open('Confirmar código SMS',purpose==='reset'?[code,newPass]:[code],v=>api(purpose+'/finish',{...v,challenge:start.challenge}));
  if(result){if(purpose==='link'){++profileCheck;link.hidden=true;}alert(result.message);}
 }
 const reset=document.createElement('button');reset.type='button';reset.textContent='Esqueci minha senha';reset.id='recoverPassword';
 (document.querySelector('#authGate .auth-card')||document.querySelector('#loginForm'))?.append(reset);
 reset.onclick=()=>flow('reset');
 const link=document.createElement('button');link.type='button';link.textContent='Vincular celular';link.className='recovery-link';
 link.hidden=true;
 document.querySelector('header')?.append(link);link.onclick=()=>flow('link');
 let profileCheck=0;
 async function refreshLink(){
  const check=++profileCheck;link.hidden=true;
  if(!window.contributionApi)return;
  try{
   const profile=await window.contributionApi('/api/contributions/me');
   if(check===profileCheck && typeof profile.phoneLinked==='boolean')link.hidden=profile.phoneLinked;
  }catch(_){/* Keep hidden until a signed-in account can be verified. */}
 }
 const previousCloud=window.cloudEvent;
 window.cloudEvent=e=>{
  previousCloud?.(e);
  if(e.type==='authenticated'||e.type==='sessionValid')refreshLink();
  if(e.type==='loggedOut'||e.type==='sessionRequired'){++profileCheck;link.hidden=true;}
 };
 refreshLink();
 const repeat=['repeat','Repita a nova senha','password','new-password'];
 function matching(v){if(v.password!==v.repeat)throw Error('As senhas não coincidem.');}
 window.adminResetPassword=async id=>{
  const result=await open('Redefinir senha temporária',[newPass,repeat],v=>{matching(v);return api('admin-reset',{id,password:v.password})});
  return Boolean(result);
 };
 window.changeOwnPassword=async()=>{
  const result=await open('Alterar minha senha',[['current','Senha atual','password','current-password'],newPass,repeat],v=>{matching(v);return api('change',{current:v.password===undefined?'':v.current,password:v.password})});
  if(result){alert(result.message);if(window.CloudSync?.logout)CloudSync.logout();else document.getElementById('logout')?.click();}
 };
 window.renderSmsStatus=(root,request,send)=>{
  const make=(tag,text,cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
  const title=make('h2','Controle de SMS'),intro=make('p','Verifique a conexão do provedor e o último sinal dos aparelhos. Esta consulta não envia SMS.','contrib-muted');
  const button=make('button','Verificar conexão','contrib-secondary'),out=make('div','');button.type='button';out.setAttribute('role','status');root.replaceChildren(title,intro,button,out);
  async function check(){
   button.disabled=true;out.textContent='Consultando o servidor…';
   try{
    const d=await request();out.replaceChildren();
    const labels={online:'API conectada',invalid_key:'Chave recusada',unavailable:'API indisponível',unverified:'Conexão não verificada'};
    out.append(make('p',d.configured?(d.provider+' · '+(labels[d.api]||'Não verificado')):'SMS não configurado.'));
    for(const device of d.devices||[]){
     const state=!device.enabled?'Desativado':device.recent?'Online pelo último sinal':'Sem sinal recente';
     const date=device.lastHeartbeat?new Date(device.lastHeartbeat).toLocaleString('pt-BR'):'Indisponível';
     out.append(make('p',device.name+' · '+state+(device.default?' · Padrão':'')+' · Último sinal: '+date,'contrib-muted'));
    }
    if(d.api==='online'&&!d.devices?.length)out.append(make('p','Nenhum aparelho vinculado.'));
    out.append(make('p','Entrega de SMS não verificada por esta consulta.','contrib-muted'));
    if(d.provider==='TextBee'&&send){
     const form=make('form',''),label=make('label','Celular para um SMS de teste (DDD) '),phone=make('input',''),submit=make('button','Enviar um SMS de teste','contrib-secondary'),result=make('p','');
     phone.type='tel';phone.required=true;phone.autocomplete='tel';submit.type='submit';result.setAttribute('role','status');
     label.append(phone);form.append(label,submit,result);out.append(form);
     form.onsubmit=async e=>{e.preventDefault();if(!confirm('Enviar um SMS de teste para '+phone.value+'? Pode haver custo da operadora.'))return;
      submit.disabled=true;result.textContent='Solicitando envio…';
      try{const r=await send({phone:phone.value,confirm:true});result.textContent=r.message;phone.value=''}
      catch(err){result.textContent=err.message||'Falha no envio.'}finally{submit.disabled=false}
     };
    }
   }catch(e){out.textContent=e.message||'Falha na consulta.'}finally{button.disabled=false}
  }
  button.onclick=check;if(!root.hidden)check();
 };
 window.renderUserSecurity=(root,users,selfId)=>{
  const make=(tag,text,cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
  root.replaceChildren();
  root.append(make('h2','Usuários e senhas'),make('p','Redefina o acesso de outras contas. As sessões anteriores serão encerradas. Senhas existentes não são exibidas.','contrib-muted'));
  const own=make('button','Alterar minha senha','contrib-secondary');own.type='button';own.onclick=()=>window.changeOwnPassword();root.append(own);
  const search=make('input','');search.type='search';search.placeholder='Buscar nome ou usuário';search.setAttribute('aria-label','Buscar usuário');
  const list=make('div','','contrib-directory-list'),status=make('p','','contrib-muted');status.setAttribute('role','status');root.append(search,list,status);
  function draw(){
   list.replaceChildren();
   const q=search.value.trim().toLocaleLowerCase('pt-BR');
   const rows=(Array.isArray(users)?users:[]).filter(u=>u.id!=='admin'&&u.id!==selfId&&(u.name+' '+(u.login||'')).toLocaleLowerCase('pt-BR').includes(q));
   for(const u of rows){
    const row=make('article','','contrib-person');row.append(make('strong',u.name),make('p',(u.login||'Sem usuário cadastrado')+' · '+(u.active?'Ativo':'Suspenso'),'contrib-muted'));
    const b=make('button','Redefinir senha','contrib-secondary');b.type='button';b.disabled=!u.login;
    b.onclick=async()=>{b.disabled=true;try{if(await window.adminResetPassword(u.id))status.textContent='Senha redefinida. Compartilhe a nova senha por um canal seguro.'}catch(e){status.textContent=e.message}finally{b.disabled=!u.login}};
    row.append(b);list.append(row);
   }
   if(!rows.length)list.append(make('p','Nenhuma conta disponível para gestão.','contrib-muted'));
  }
  search.oninput=draw;draw();
 };
})();
