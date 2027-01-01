'use strict';
/* Small, local-only additions that keep the existing recording and sync flow intact. */
(()=>{
 const get=()=>{try{return JSON.parse(localStorage.getItem('ak:favorites')||'[]')}catch(e){return []}};
 const set=xs=>localStorage.setItem('ak:favorites',JSON.stringify(xs));
 const favorite=id=>{const xs=get(),on=xs.includes(id);set(on?xs.filter(x=>x!==id):[...xs,id]);return !on};
 let filter='all',activePlayer=null,loopStart=null,loopEnd=null;
 const practiceGet=()=>{try{return JSON.parse(localStorage.getItem('ak:practice')||'[]')}catch(e){return []}};
 const practiceToggle=id=>{const xs=practiceGet(),on=xs.includes(id);localStorage.setItem('ak:practice',JSON.stringify(on?xs.filter(x=>x!==id):[...xs,id]));return !on};
 function rowEnhance(root){
  root.querySelectorAll('#cloudSongs .row[data-stream],#localSongs .row[data-local]').forEach(row=>{
   if(row.parentElement.classList.contains('enhanced-row'))return;
   const id=row.dataset.stream||row.dataset.local;if(!id)return;
   const wrap=document.createElement('div');wrap.className='enhanced-row';row.before(wrap);wrap.append(row);
   const btn=document.createElement('button');btn.className='favorite';btn.type='button';btn.setAttribute('aria-label','Adicionar aos favoritos');btn.textContent=get().includes(id)?'★':'☆';
   btn.onclick=()=>{btn.textContent=favorite(id)?'★':'☆';btn.setAttribute('aria-label',get().includes(id)?'Remover dos favoritos':'Adicionar aos favoritos');applyFilter()};wrap.append(btn);
  });
 }
 function applyFilter(){document.querySelectorAll('.enhanced-row').forEach(w=>{const row=w.querySelector('[data-stream],[data-local]'),id=row?.dataset.stream||row?.dataset.local;w.hidden=filter==='favorites'?!get().includes(id):filter==='practice'?!practiceGet().includes(id):false});const count=document.querySelector('#favoriteTotal');if(count)count.textContent=get().length;const pc=document.querySelector('#practiceTotal');if(pc)pc.textContent=practiceGet().length}
 function toolbar(){
  if(document.body.dataset.page!=='songs'||!document.querySelector('#cloudSongs')||document.querySelector('#songEnhancements'))return;
  const tools=document.createElement('section');tools.id='songEnhancements';tools.className='song-enhancements';tools.setAttribute('aria-label','Preferências de cantos');
  tools.innerHTML='<div class="enhance-filters"><button type="button" data-filter="all" class="active">Todos</button><button type="button" data-filter="favorites">♡ Favoritos <span id="favoriteTotal">'+get().length+'</span></button><button type="button" data-filter="practice">☷ Minha prática <span id="practiceTotal">'+practiceGet().length+'</span></button></div><label class="reading-size">Tamanho da letra <select id="readingSize"><option value="1">Padrão</option><option value="1.15">Grande</option><option value="1.3">Maior</option></select></label>';
  document.querySelector('#cloudSongs').before(tools);
  tools.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;tools.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));applyFilter()});
  const size=tools.querySelector('#readingSize');size.value=localStorage.getItem('ak:reading-size')||'1';document.documentElement.style.setProperty('--reading-scale',size.value);size.onchange=()=>{localStorage.setItem('ak:reading-size',size.value);document.documentElement.style.setProperty('--reading-scale',size.value)};
 }
 function uploadQueue(){if(document.body.dataset.page!=='songs'||!window.Recordings||!document.querySelector('#cloudStatus'))return;let pending=[];try{pending=JSON.parse(Recordings.list()).filter(x=>x.published&&x.syncState!=='synced')}catch(e){}let box=document.querySelector('#uploadQueue');if(!box){box=document.createElement('p');box.id='uploadQueue';box.className='upload-queue';document.querySelector('#cloudStatus').after(box)}const message=pending.length?pending.length+' gravação(ões) aguardando envio. A fila fica salva neste aparelho.':'Fila de envios vazia.';if(box.textContent!==message)box.textContent=message;box.dataset.count=String(pending.length)}
 function playerEnhance(){
  const player=document.querySelector('#cantoAudio'),actions=document.querySelector('.canto-actions');if(!player||!actions||player===activePlayer)return;activePlayer=player;loopStart=null;loopEnd=null;
  const saveTools=document.createElement('div');saveTools.className='player-save-tools';
  const makeSave=(isFavorite)=>{
   const button=document.createElement('button');button.type='button';button.className='player-save '+(isFavorite?'save-favorite':'save-practice');
   const contains=()=> (isFavorite?get():practiceGet()).includes(player.dataset.songId);
   const render=()=>{const on=contains();button.setAttribute('aria-pressed',String(on));button.textContent=isFavorite?(on?'★ Nos favoritos':'♡ Favoritar'):(on?'✓ Na minha prática':'＋ Adicionar à prática')};
   button.onclick=()=>{(isFavorite?favorite:practiceToggle)(player.dataset.songId);render();button.classList.remove('save-feedback');void button.offsetWidth;button.classList.add('save-feedback')};
   render();return button;
  };
  saveTools.append(makeSave(true),makeSave(false));
  const panel=player.closest('.canto-player');
  if(panel){
   const update=()=>panel.classList.toggle('is-playing',!player.paused&&!player.ended);
   player.addEventListener('play',update);player.addEventListener('pause',update);player.addEventListener('ended',update);update();
  }
  const loop=document.createElement('button');loop.type='button';loop.className='loop-ab';loop.textContent='A–B';loop.setAttribute('aria-label','Repetir um trecho da música');
  const status=document.createElement('p');status.className='loop-status';status.setAttribute('role','status');status.textContent='Toque em A–B para marcar o início e depois o fim.';
  const report=document.createElement('details');report.className='suggestion-box';report.innerHTML='<summary>Sugerir correção da letra</summary><p>Envie uma sugestão para a equipe revisar. Ela não altera o canto publicado automaticamente.</p><textarea maxlength="1000" aria-label="Sua sugestão de correção" placeholder="Escreva o verso e a correção sugerida"></textarea><button type="button" class="rec-btn">Enviar sugestão</button><span class="suggestion-status" role="status"></span>';
  const submit=report.querySelector('button'),field=report.querySelector('textarea'),reportStatus=report.querySelector('.suggestion-status');submit.onclick=()=>{const text=field.value.trim();if(text.length<4){reportStatus.textContent='Escreva uma sugestão com pelo menos 4 caracteres.';return}if(!window.CloudSync?.suggest){reportStatus.textContent='Envio de sugestões disponível no APK conectado.';return}submit.disabled=true;reportStatus.textContent='Enviando para revisão…';CloudSync.suggest(player.dataset.songId,text)};
  actions.before(saveTools);actions.append(loop);actions.after(status,report);
  const more=document.createElement('button');more.type='button';more.textContent='⋯';more.setAttribute('aria-expanded','false');more.className='player-more-trigger';more.setAttribute('aria-label','Opções do player');panel.querySelector('.player-head').append(more);
  more.onclick=()=>{const open=panel.classList.toggle('show-player-options');more.setAttribute('aria-expanded',String(open));more.textContent=open?'×':'⋯';more.setAttribute('aria-label',open?'Fechar opções do player':'Opções do player')};
  loop.onclick=()=>{if(loopStart===null){loopStart=player.currentTime;status.textContent='Início em '+fmt(loopStart)+'. Toque de novo no fim do trecho.';loop.classList.add('active')}else if(loopEnd===null){loopEnd=player.currentTime;if(loopEnd<=loopStart+0.5){loopStart=loopEnd=null;status.textContent='Trecho curto demais. Marque o início novamente.';loop.classList.remove('active')}else status.textContent='Repetindo '+fmt(loopStart)+'–'+fmt(loopEnd)+'. Toque novamente para limpar.'}else{loopStart=loopEnd=null;loop.classList.remove('active');status.textContent='Repetição de trecho desativada.'}};
  player.addEventListener('timeupdate',()=>{if(loopStart!==null&&loopEnd!==null&&player.currentTime>=loopEnd)player.currentTime=loopStart});
 }
 function fmt(s){s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
 const previous=window.cloudEvent;window.cloudEvent=e=>{previous?.(e);if(e.type==='progress'&&Number(e.bytesTotal)>0){let box=document.querySelector('#downloadProgress');if(!box){box=document.createElement('div');box.id='downloadProgress';box.className='download-progress';document.querySelector('#cloudStatus')?.after(box)}const pct=Math.max(0,Math.min(100,Number(e.percent)||0));box.innerHTML='<label>Download do canto <b>'+pct+'%</b></label><progress max="100" value="'+pct+'" aria-label="Progresso do download"></progress><small>'+Math.round(Number(e.bytesDone)/1024)+' KB de '+Math.round(Number(e.bytesTotal)/1024)+' KB</small>'}if(e.type==='done')document.querySelector('#downloadProgress')?.remove();if(e.type==='suggestionSent'){const box=document.querySelector('.suggestion-box[open]');if(box){box.querySelector('.suggestion-status').textContent=e.message;box.querySelector('button').disabled=false;box.querySelector('textarea').value=''}}if(e.type==='error'){document.querySelectorAll('.suggestion-box[open] button').forEach(b=>b.disabled=false);document.querySelectorAll('.suggestion-box[open] .suggestion-status').forEach(s=>s.textContent=e.message||'Não foi possível enviar agora.');if(document.querySelector('#cloudSync')){const status=document.querySelector('#cloudStatus');if(status&&!document.querySelector('#syncRetry')){const b=document.createElement('button');b.id='syncRetry';b.className='rec-btn';b.textContent='Tentar sincronizar novamente';b.onclick=()=>{b.remove();document.querySelector('#cloudSync')?.click()};status.after(b)}}}if(e.type==='done')document.querySelector('#syncRetry')?.remove()};
 let observerBusy=false, observerQueued=false;
 const observer=new MutationObserver(()=>{
  if(observerBusy||observerQueued)return;
  observerQueued=true;
  requestAnimationFrame(()=>{
   observerQueued=false;
   if(observerBusy)return;
   observerBusy=true;
   observer.disconnect();
   try{toolbar();rowEnhance(document);playerEnhance();applyFilter();uploadQueue()}
   finally{observer.observe(document.body,{childList:true,subtree:true});observerBusy=false}
  });
 });
 observer.observe(document.body,{childList:true,subtree:true});
})();

/* Keep advanced controls available without crowding the karaoke frame. */
