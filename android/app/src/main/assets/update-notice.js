'use strict';
(() => {
 if(!window.Updater)return;
 let notified='',pending='',lastCheck=0;
 const display=()=>{
  if(!pending||pending===notified)return;
  const intro=document.getElementById('intro');
  if((intro&&!intro.hidden)||document.body.classList?.contains('auth-locked')){return}
  notified=pending;
  const overlay=document.createElement('div');
  overlay.className='update-notice-overlay';
  overlay.innerHTML='<section class="update-notice-card" role="dialog" aria-modal="true" aria-labelledby="updateNoticeTitle"><h2 id="updateNoticeTitle">Nova atualização disponível</h2><p id="updateNoticeMessage"></p><div class="rec-actions"><button class="rec-btn" id="noticeDownload">Atualizar</button><button class="account-link" id="noticeLater">Mais tarde</button></div></section>';
  overlay.querySelector('#updateNoticeMessage').textContent=pending;
  if(window.WebUpdates)overlay.querySelector('#noticeDownload').textContent='Atualizar e recarregar';
  else overlay.querySelector('#noticeDownload').textContent='Baixar no aplicativo';
  document.body.append(overlay);
  const close=()=>overlay.remove();
  overlay.querySelector('#noticeLater').onclick=close;
  overlay.querySelector('#noticeDownload').onclick=()=>{close();Updater.download()};
  overlay.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  overlay.querySelector('#noticeDownload').focus();
 };
 const previous=window.updateEvent;
 let downloadBox=null;
 function downloadState(e){
  if(!['progress','ready','downloadError'].includes(e.type))return;
  if(!downloadBox){
   downloadBox=document.createElement('div');downloadBox.className='update-notice-overlay';
   downloadBox.innerHTML='<section class="update-notice-card" role="dialog" aria-modal="true" aria-labelledby="downloadTitle"><h2 id="downloadTitle">Atualização do aplicativo</h2><p class="download-message" role="status"></p><div class="update-progress-wrap"><progress class="update-progress" max="100" value="0" aria-label="Progresso do download"></progress><span class="update-progress-label">0%</span></div><div class="rec-actions"><button class="rec-btn" id="downloadInstall" hidden>Instalar atualização</button><button class="account-link" id="downloadClose" hidden>Fechar</button></div></section>';
   document.body.append(downloadBox);
   downloadBox.querySelector('#downloadInstall').onclick=()=>Updater.install();
   downloadBox.querySelector('#downloadClose').onclick=()=>{downloadBox.remove();downloadBox=null};
  }
  const bar=downloadBox.querySelector('progress'),label=downloadBox.querySelector('.update-progress-label');
  if(typeof e.percent==='number'&&e.percent>=0){bar.value=Math.min(100,e.percent);label.textContent=bar.value+'%'}
  else if(e.type==='progress'){bar.removeAttribute('value');label.textContent='…'}
  if(e.type==='downloadError'){bar.value=0;label.textContent='Falha no download'}
  downloadBox.querySelector('.download-message').textContent=e.message||'';
  downloadBox.querySelector('#downloadInstall').hidden=e.type!=='ready';
  downloadBox.querySelector('#downloadClose').hidden=e.type==='progress';
  if(e.type==='ready')downloadBox.querySelector('#downloadInstall').focus();
 }
 window.updateEvent=e=>{
  previous?.(e);
  downloadState(e);
  if(e.type==='available'){pending=e.message||'Uma nova versão está disponível.';display()}
 };
 const check=()=>{lastCheck=Date.now();Updater.check()};
 const intro=document.getElementById('intro');
 // Observe only the intro's hidden attribute, then disconnect when it closes.
 if(intro&&!intro.hidden){
  const observer=new MutationObserver(()=>{if(intro.hidden){observer.disconnect();display()}});
  observer.observe(intro,{attributes:true,attributeFilter:['hidden']});
 }
 window.showPendingUpdate=display;
 window.addEventListener('DOMContentLoaded',check,{once:true});
 const resume=window.resumeFromBackground;
 window.resumeFromBackground=()=>{resume?.();if(Date.now()-lastCheck>15*60*1000)check()};
})();
