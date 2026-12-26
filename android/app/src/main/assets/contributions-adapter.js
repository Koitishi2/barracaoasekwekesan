'use strict';
(() => {
 let next=0;const pending=new Map();
 window.contributionResponse=(id,status,raw)=>{
  const p=pending.get(id);if(!p)return;pending.delete(id);
  let data;try{data=JSON.parse(raw)}catch(e){p.reject(Error('Resposta inválida.'));return}
  if(status>=200&&status<300)p.resolve(data);else p.reject(Error(data.error||'Falha na conexão.'));
 };
 window.contributionApi=(path,body)=>{
  if(window.ContributionsBridge)return new Promise((resolve,reject)=>{
   const id=++next;pending.set(id,{resolve,reject});
   ContributionsBridge.request(id,path,body===undefined?'':JSON.stringify(body));
   setTimeout(()=>{if(pending.delete(id))reject(Error('Tempo de conexão esgotado.'))},35000);
  });
  if(window.ContributionWeb)return ContributionWeb(path,body);
  return Promise.reject(Error('Entre na sua conta.'));
 };
 window.copyContributionPix=async value=>{
  if(window.ContributionsBridge){ContributionsBridge.copy(value);return}
  if(!navigator.clipboard)throw Error('Cópia indisponível neste navegador.');
  await navigator.clipboard.writeText(value);
 };
})();
