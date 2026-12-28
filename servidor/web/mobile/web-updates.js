'use strict';
(() => {
  let latest=null, checking=null;
  const emit=(type,message)=>window.updateEvent?.({type,message});
  async function check(){
    if(checking)return checking;
    checking=(async()=>{
      try{
        const response=await fetch('./release.json?check='+Date.now(),{cache:'no-store'});
        if(!response.ok)throw Error('Manifesto indisponível.');
        latest=await response.json();
        if(!Number.isInteger(latest.versionCode))throw Error('Versão inválida.');
        let waiting=false;
        if('serviceWorker' in navigator){
          const registration=await navigator.serviceWorker.getRegistration('./');
          if(registration){
            await registration.update().catch(()=>{});
            const installing=registration.installing;
            if(installing&&installing.state==='installing')await new Promise(resolve=>{
              const timer=setTimeout(resolve,10000);
              installing.addEventListener('statechange',()=>{if(installing.state!=='installing'){clearTimeout(timer);resolve()}});
            });
            waiting=Boolean(registration.waiting);
          }
        }
        const current=window.ASE_WEB_VERSION?.versionCode||0;
        if(latest.versionCode>current||waiting){
          emit('available','Versão web '+latest.versionName+' disponível.');
          return true;
        }
        emit('current','Versão web '+(window.ASE_WEB_VERSION?.versionName||'')+' atualizada.');
        return false;
      }catch(_){emit('error','Não foi possível verificar a versão web. Confira a conexão.');return null}
      finally{checking=null}
    })();
    return checking;
  }
  async function apply(){
    try{
      if('serviceWorker' in navigator){
        const registration=await navigator.serviceWorker.getRegistration('./');
        if(registration){
          await registration.update().catch(()=>{});
          const worker=registration.waiting||registration.installing;
          if(worker){
            if(worker.state==='installing')await new Promise(resolve=>{
              const timer=setTimeout(resolve,10000);
              worker.addEventListener('statechange',()=>{if(worker.state!=='installing'){clearTimeout(timer);resolve()}});
            });
            if(registration.waiting){
              await new Promise(resolve=>{
                const timer=setTimeout(resolve,3000);
                navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve()},{once:true});
                registration.waiting.postMessage({type:'ACTIVATE_UPDATE'});
              });
            }
          }
        }
      }
    }finally{
      const url=new URL(location.href);url.searchParams.set('release',String(latest?.versionCode||Date.now()));location.replace(url);
    }
  }
  function render(main){
    main.innerHTML='<h1 class="page-title">Atualização do aplicativo</h1><section class="panel"><p class="note">A versão web recebe as mesmas funções do APK. A atualização é aplicada ao recarregar o aplicativo.</p><p id="webUpdateStatus" class="rec-status" role="status">Versão instalada · '+String(window.ASE_WEB_VERSION?.versionName||'')+'</p><div class="rec-actions"><button id="webCheck" class="rec-btn">Verificar atualização</button><button id="webApply" class="rec-btn" hidden>Atualizar e recarregar</button></div></section>';
    document.getElementById('webCheck').onclick=async()=>{
      const status=document.getElementById('webUpdateStatus');status.textContent='Verificando…';
      const available=await check();
      if(!status.isConnected)return;
      status.textContent=available===null?'Não foi possível verificar. Confira a conexão.':available?'Versão '+latest.versionName+' disponível.':'Versão web atualizada.';
      document.getElementById('webApply').hidden=!available;
    };
    document.getElementById('webApply').onclick=apply;
  }
  window.WebUpdates={check,apply,render};
  window.Updater={check,download:apply};
})();

