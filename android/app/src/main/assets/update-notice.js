'use strict';
(() => {
 if(!window.Updater)return;
 let notified='',pending='',lastCheck=0;
 const display=()=>{
  if(!pending||pending===notified)return;
  const intro=document.getElementById('intro');
  if(intro&&!intro.hidden){return}
  notified=pending;
  const overlay=document.createElement('div');
  overlay.className='update-notice-overlay';
  overlay.innerHTML='<section class="update-notice-card" role="dialog" aria-modal="true" aria-labelledby="updateNoticeTitle"><h2 id="updateNoticeTitle">Nova atualização disponível</h2><p id="updateNoticeMessage"></p><div class="rec-actions"><button class="rec-btn" id="noticeDownload">Baixar atualização</button><button class="account-link" id="noticeLater">Mais tarde</button></div></section>';
  overlay.querySelector('#updateNoticeMessage').textContent=pending;
  document.body.append(overlay);
  const close=()=>overlay.remove();
  overlay.querySelector('#noticeLater').onclick=close;
  overlay.querySelector('#noticeDownload').onclick=()=>{close();Updater.download()};
  overlay.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  overlay.querySelector('#noticeDownload').focus();
 };
 const previous=window.updateEvent;
 window.updateEvent=e=>{
  previous?.(e);
  if(e.type==='available'){pending=e.message||'Uma nova versão está disponível.';display()}
 };
 const check=()=>{lastCheck=Date.now();Updater.check()};
 const intro=document.getElementById('intro');
 // Observe only the intro's hidden attribute, then disconnect when it closes.
 if(intro&&!intro.hidden){
  const observer=new MutationObserver(()=>{if(intro.hidden){observer.disconnect();display()}});
  observer.observe(intro,{attributes:true,attributeFilter:['hidden']});
 }
 window.addEventListener('DOMContentLoaded',check,{once:true});
 const resume=window.resumeFromBackground;
 window.resumeFromBackground=()=>{resume?.();if(Date.now()-lastCheck>15*60*1000)check()};
})();
