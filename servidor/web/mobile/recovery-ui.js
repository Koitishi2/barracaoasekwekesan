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
 window.adminResetPassword=async id=>{
  const result=await open('Redefinir senha temporária',[newPass],v=>api('admin-reset',{id,password:v.password}));
  if(result)alert(result.message);return Boolean(result);
 };
})();
