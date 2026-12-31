'use strict';
const $=id=>document.getElementById(id),main=$('main'),audio=$('audio');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const paths={
 mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/>',
 home:'<path d="m3 11 9-8 9 8v10h-6v-7H9v7H3z"/>',
 music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="19" rx="3" ry="2"/><ellipse cx="18" cy="17" rx="3" ry="2"/>',
 drum:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="m4 5 3 15q5 3 10 0l3-15M6 9l11 11M18 9 7 20"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
 candle:'<path d="M8 13h8v9H8zM12 11c-5-3 1-6 1-9 4 4 5 7-1 9z"/>',
 book:'<path d="M12 6q-5-4-10-2v14q5-2 10 3 5-5 10-3V4q-5-2-10 2zm0 0v15"/>',
 external:'<path d="M13 5h6v6m0-6-9 9M5 8v11h11"/>',
 update:'<path d="M12 3v12m-5-5 5 5 5-5M5 20h14"/>'
};
const ico=n=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+paths[n]+'</svg>';
const navs=[['home','Início','home'],['learning','Aprender','book'],['preceitos','Preceitos','candle'],['recordings','Gravar','mic'],['more','Mais','update']];
let page='home',section='',query='',songQueue=[],songIndex=-1,activeCantoRows=[],authPending=false;
function refreshAccountIndicator(){const bar=$('accountIndicator');if(!bar||!window.CloudSync)return;const active=CloudSync.configured();bar.hidden=!active;if(active)$('accountLabel').textContent=CloudSync.accountName()||'Conta'}
 const navRoot=$('nav');
 navRoot.addEventListener('click',event=>{
  const button=event.target.closest('button[data-page]');
  if(!button||!navRoot.contains(button))return;
  event.preventDefault();
  go(button.dataset.page);
 },true);
function nav(){
 $('nav').innerHTML=navs.filter(([p])=>p!=='contributions'||window.CloudSync?.configured()).map(([p,t,i])=>'<button data-page="'+p+'" class="'+(page===p?'active':'')+'">'+ico(i)+t+'</button>').join('');
}
function go(p,preserveIntro=false){
  if(p==='songs')p='learning';
  // A abertura pode ficar presa em aparelhos onde a decodificação do vídeo não avança.
  // A navegação precisa continuar acessível mesmo nesse estado.
  if(!preserveIntro)try{window.finishIntro?.()}catch(e){console.warn('Não foi possível encerrar a abertura',e)}
  try{window.stopToqueGuide?.()}catch(e){console.warn('Não foi possível parar o guia de toque',e)}
  const previousPage=page;
  page=p;section='';query='';document.body.dataset.page=p;nav();window.scrollTo(0,0);
  try{if((previousPage==='recordings'||previousPage==='local')&&p!==previousPage)window.leaveRecordings?.()}catch(e){console.warn('Limpeza da gravação falhou, navegação preservada',e)}
  try{window.Reader?.stop()}catch(e){console.warn('Não foi possível parar a leitura',e)}
  try{audio.pause();document.querySelectorAll('audio').forEach(a=>a.pause())}catch(e){console.warn('Não foi possível parar o áudio',e)}
 if(p==='home')home();
 else if(p==='learning'){window.learningScreen?.(main);if(window.CloudSync?.configured())window.CloudSync.sync();}
 else if(p==='preceitos')window.PreceptosScreen?.(main);
 else if(p==='more')window.learningMore?.(main);
 else if(p==='recordings'||p==='local')window.recordingsScreen?.();
 else if(p==='songs')songs();
 else if(p==='rhythms')browse('rhythms');
 else if(p==='calendar')window.calendarScreen?.();
 else if(p==='contributions'){
  if(window.CloudSync?.configured())window.renderContributions?.(main,window.contributionApi);
  else go('songs');
 }
 else if(p==='library')browse('library');
 else if(p==='updates')updateScreen();
}
function openLink(url){
 try{const u=new URL(url);if(u.protocol!=='https:')return;
  if(window.Links)Links.open(url);else window.open(url,'_blank','noopener');
 }catch(e){}
}
function linkButton(label,url){return '<button class="link" data-url="'+esc(url)+'">'+esc(label)+' '+ico('external')+'</button>'}
function bindLinks(){main.querySelectorAll('[data-url]').forEach(b=>b.onclick=()=>openLink(b.dataset.url))}
function home(){window.learningHome?.(main)}

function songs(){
 const local=(window.Recordings?JSON.parse(Recordings.list()):[]).filter(x=>x.published);
 const signedIn=!!window.CloudSync?.configured();main.innerHTML='<h1 class="page-title">Pontos</h1><section class="panel"><h2 class="section">Cantos publicados no servidor</h2><p class="note">Ouça os pontos publicados ou baixe-os para ouvir sem conexão. Sua conta conectada permite publicar suas gravações.</p><div id="cloudSongs"><p class="note">Carregando cantos publicados…</p></div><div class="rec-actions"><button class="rec-btn" id="cloudSync">Baixar para ouvir sem internet</button></div><p class="rec-status" id="cloudStatus" role="status">'+(signedIn?'Logado como '+esc(window.CloudSync.accountName()||'conta conectada')+'.':'')+'</p><details class="account-details" id="accountDetails"><summary>'+(signedIn?'Conta conectada · '+esc(window.CloudSync.accountName()||''):'Conta para publicar gravações')+'</summary><p class="note">Sua conta permite enviar gravações e acompanhar os pontos salvos.</p><div class="rec-actions"><button class="account-link" id="cloudConnect" '+(signedIn?'hidden':'')+'>Entrar ou criar conta</button></div><div id="cloudForm"></div></details></section><h2 class="section">Cantos disponíveis neste aparelho</h2><div id="songPlayer"></div><div id="localSongs">'+(local.length?local.map(x=>'<button class="row" data-local="'+esc(x.id)+'"><span class="mark">'+ico('music')+'</span><span><b>'+esc(x.title)+'</b><small>'+esc(x.category)+' · '+esc(x.singer)+(x.syncState==='synced'?' · sincronizado':' · somente neste aparelho')+'</small></span><span class="arr">›</span></button>').join(''):'<p class="note">Após editar uma gravação, escolha Adicionar aos cantos.</p>')+'</div><h2 class="section">Referências externas</h2><p class="note">Referências para escuta. Algumas fontes identificam voz e atabaque. As versões e os fundamentos podem variar conforme a casa. Abra a fonte para ouvir.</p><input class="search" id="songSearch" placeholder="Buscar referência"><div id="songRefs"></div>';
 $('cloudConnect').onclick=()=>{if($('cloudForm').innerHTML){$('cloudForm').innerHTML='';$('accountDetails').open=false;return}$('accountDetails').open=true;$('cloudForm').innerHTML='<label for="cloudLogin">Nome de usuário</label><input id="cloudLogin" class="rec-field" maxlength="32" autocomplete="username"><label for="cloudPassword">Senha</label><input id="cloudPassword" class="rec-field" type="password" autocomplete="current-password"><div id="cloudNameWrap" hidden><label for="cloudName">Seu nome</label><input id="cloudName" class="rec-field" maxlength="100" autocomplete="name"></div><div class="rec-actions"><button class="rec-btn" id="cloudSignIn">Entrar</button><button class="account-link" id="cloudRegister">Criar conta</button></div><button class="account-link" id="cloudModeBack" hidden>Voltar para entrar</button>';$('cloudSignIn').onclick=()=>{authPending=true;$('cloudSignIn').disabled=true;CloudSync.authenticate($('cloudLogin').value,$('cloudPassword').value,'',false)};$('cloudRegister').onclick=()=>{const wrap=$('cloudNameWrap'),back=$('cloudModeBack'),sign=$('cloudSignIn');if(wrap.hidden){wrap.hidden=false;back.hidden=false;sign.hidden=true;$('cloudRegister').textContent='Confirmar criação da conta'}else{authPending=true;$('cloudRegister').disabled=true;CloudSync.authenticate($('cloudLogin').value,$('cloudPassword').value,$('cloudName').value,true)}};$('cloudModeBack').onclick=()=>{$('cloudNameWrap').hidden=true;$('cloudModeBack').hidden=true;$('cloudSignIn').hidden=false;$('cloudRegister').textContent='Criar conta'}};
 $('cloudSync').onclick=()=>{if(window.CloudSync){$('cloudSync').disabled=true;$('cloudStatus').textContent='Conferindo cantos publicados…';CloudSync.sync()}};if(window.CloudSync)CloudSync.browse();
 main.querySelectorAll('[data-local]').forEach(b=>b.onclick=()=>{const item=JSON.parse(Recordings.get(b.dataset.local));openCantoPlayer(item,true,local,item.id)});
 function render(){
  const q=norm($('songSearch').value);
  const list=EXTERNAL_CANTOS.filter(x=>norm(x.title+' '+x.category+' '+x.artist).includes(q));
  $('songRefs').innerHTML=list.map(x=>'<section class="panel"><b>'+esc(x.title)+'</b><p class="note">'+esc(x.category)+' · '+esc(x.artist)+'</p>'+(x.youtube?linkButton('YouTube',x.youtube):'')+(x.source?linkButton('Fonte',x.source):'')+'</section>').join('')||'<p class="note">Nenhum resultado.</p>';bindLinks();
 }
 $('songSearch').oninput=render;render();if(window.CloudSync?.configured())CloudSync.sync();if(window.Updater)Updater.check();
}
function updateScreen(){
 if(window.WebUpdates){WebUpdates.render(main);return}
 main.innerHTML='<h1 class="page-title">Atualização do aplicativo</h1><section class="panel"><p class="note">Confira se há uma nova versão de Asé Kwe Kesan. O download abre no navegador do aparelho.</p><p class="rec-status" id="updateStatus" role="status" aria-live="polite">Verificando versão…</p><div class="rec-actions"><button class="rec-btn" id="updateCheck">Verificar atualização</button><button class="rec-btn" id="updateInstall" hidden>Baixar atualização</button></div><p class="note">Após o download verificado, confirme a instalação no Android. O Play Protect continuará verificando o arquivo. As versões precisam manter a mesma assinatura.</p></section>';
 $('updateCheck').onclick=()=>window.Updater?.check();$('updateInstall').onclick=()=>window.Updater?.download();if(window.Updater)Updater.check();
}
function refreshLocalCantoCards(){const box=$('localSongs');if(!box)return;const items=(window.Recordings?JSON.parse(Recordings.list()):[]).filter(x=>x.published);box.innerHTML=items.length?items.map(x=>'<button class="row" data-local="'+esc(x.id)+'"><span class="mark">'+ico('music')+'</span><span><b>'+esc(x.title)+'</b><small>'+esc(x.category)+' · '+esc(x.singer)+(x.syncState==='synced'?' · sincronizado':' · somente neste aparelho')+'</small></span><span class="arr">›</span></button>').join(''):'<p class="note">Nenhum canto salvo neste aparelho.</p>';box.querySelectorAll('[data-local]').forEach(b=>b.onclick=()=>{const x=JSON.parse(Recordings.get(b.dataset.local));openCantoPlayer(x,true,items,x.id)})}
function formatSongTime(seconds){if(!Number.isFinite(seconds))return '0:00';seconds=Math.max(0,Math.floor(seconds));return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
function cantoWords(row){
 const text=String(row?.text||'').trim(), given=Array.isArray(row?.words)?row.words:[];
 if(given.length&&(!text||norm(given.map(w=>w.word||w.text||'').join(' ').replace(/\s+/g,' ').trim())===norm(text)))return given;
 const words=text.split(/\s+/).filter(Boolean), start=Number(row?.start||0), end=Number(row?.end||start);
 return words.map((word,i)=>({word,start:start+(end-start)*i/words.length,end:start+(end-start)*(i+1)/words.length}));
}
function cantoHasWordTiming(row){
 if(!row||row.timing!=='word'||!Array.isArray(row.words)||!row.words.length)return false;
 const words=row.words;if(norm(words.map(w=>w.word||w.text||'').join(' '))!==norm(String(row.text||'')))return false;
 let last=Number(row.start);return words.every(w=>{const a=Number(w.start),b=Number(w.end);if(!Number.isFinite(a)||!Number.isFinite(b)||a<last-.05||b<a||b>Number(row.end)+.05)return false;last=b;return true});
}
function cantoWordsMarkup(row){return cantoWords(row).map((w,i)=>'<span class="karaoke-word" data-word="'+i+'">'+esc(w.word||w.text||'')+'</span>').join(' ')}
function renderCantoLyrics(target,rows){target.innerHTML=rows.map((row,i)=>'<div class="karaoke-line" data-line="'+i+'">'+cantoWordsMarkup(row)+'</div>').join('')||'<div class="karaoke-empty">A letra deste canto ainda não está cadastrada.</div>'}
function updateCantoKaraoke(rows,time){let active=rows.findIndex((row,i)=>time>=Number(row.start||0)&&time<Number(row.end||Infinity));const stage=$('cantoStageText'),label=$('cantoStageLabel'),full=$('cantoLyricsText');if(!stage)return;const row=rows[active];if(active<0||!row){stage.innerHTML='<span class="canto-stage-hint">♪</span>';stage.dataset.row='';if(label)label.textContent=time<(Number(rows[0]?.start||0))?'INTRODUÇÃO':'INTERLÚDIO';}else{if(stage.dataset.row!==String(active)){stage.innerHTML=cantoWordsMarkup(row);stage.dataset.row=String(active);if(label)label.textContent='VERSO '+(active+1)+' DE '+rows.length+(row.timing==='needs-review'?' - SINCRONIA EM REVISAO':row.timing==='estimated-verse'?' - TEMPO ESTIMADO':'');}const words=cantoWords(row),timed=cantoHasWordTiming(row);stage.querySelectorAll('.karaoke-word').forEach((el,i)=>{const word=words[i]||{},start=Number(word.start??row.start??0),end=Number(word.end??row.end??start);el.classList.toggle('is-verse-current',!timed);el.classList.toggle('is-spoken',timed&&time>=end);el.classList.toggle('is-current',timed&&time>=start&&time<end);});}if(full&&!full.hidden)full.querySelectorAll('.karaoke-line').forEach((line,i)=>{const current=i===active,words=cantoWords(rows[i]),timed=cantoHasWordTiming(rows[i]);line.classList.toggle('current',current);line.querySelectorAll('.karaoke-word').forEach((el,j)=>{const w=words[j]||{},start=Number(w.start??rows[i]?.start??0),end=Number(w.end??rows[i]?.end??start);el.classList.toggle('is-verse-current',!timed);el.classList.toggle('is-spoken',timed&&time>=end);el.classList.toggle('is-current',timed&&current&&time>=start&&time<end);});});}
function openCantoPlayer(item,isLocal,queue,id,options={}){
 try{const stored=JSON.parse(window.Recordings?.get(item.id)||'{}');if(stored.id===item.id&&stored.syncState==='synced'){item={...stored,...item};isLocal=true}}catch(_){}
 songQueue=queue||[];songIndex=songQueue.findIndex(x=>x.id===id);const box=$('songPlayer');if(!box)return;let rows=Array.isArray(item.rows)?item.rows:[];activeCantoRows=rows;const src=isLocal?'https://recordings.local/audio/'+encodeURIComponent(item.id)+'.wav':CloudSync.streamUrl(item.id);if(!src){box.innerHTML='<p class="note">Não foi possível abrir este áudio.</p>';return}
 const bars=Array.from({length:56},(_,i)=>'<i style="height:'+((18+(Math.abs(Math.sin(i*4.73)*Math.cos(i*.37))*76)|0))+'%"></i>').join('');
 box.innerHTML='<section class="canto-player"><div class="player-head"><span class="eyebrow">'+esc(item.category||'CANTO')+' · '+esc(item.singer||'')+'</span><h2>'+esc(item.title||'Canto')+'</h2><span class="subtitle">'+(isLocal?'Disponível neste aparelho':'Canto publicado')+'</span></div><div class="canto-immersive-stage"><span class="canto-stage-label" id="cantoStageLabel">INTRODUÇÃO</span><div class="canto-stage-lyric" id="cantoStageText">♪</div></div><div class="wave" id="cantoWave">'+bars+'</div><div class="canto-timeline"><span id="cantoCurrent">0:00</span><input id="cantoSeek" type="range" min="0" max="1000" value="0" aria-label="Posição do áudio"><span id="cantoDuration">0:00</span></div><audio id="cantoAudio" preload="metadata" src="'+esc(src)+'"></audio><div class="canto-controls"><button id="cantoRepeat" aria-label="Repetir">↻</button><button id="cantoPrev" aria-label="Canto anterior">|◀</button><button id="cantoPlay" class="canto-play" aria-label="Reproduzir">▶</button><button id="cantoNext" aria-label="Próximo canto">▶|</button><button id="cantoShuffle" aria-label="Ordem aleatória">⤨</button></div><div class="canto-actions"><button id="cantoLyrics">Ver letra</button><label>Velocidade <select id="cantoSpeed"><option value="1">1,0×</option><option value="0.8">0,8×</option><option value="0.9">0,9×</option><option value="1.1">1,1×</option></select></label></div><div id="cantoLyricsText" class="canto-lyrics" hidden></div><p id="cantoPlayStatus" class="rec-status" role="status"></p></section>';
 let announcedNext=null;const player=$('cantoAudio'),play=$('cantoPlay'),seek=$('cantoSeek'),lyrics=$('cantoLyricsText');player.dataset.songId=item.id;window.PracticeTools?.attach(box.querySelector('.canto-player'),player,rows);window.LessonListening?.attach(player,item.id,{track:!isLocal||item.syncState==='synced',next:(continuous=false)=>step(1,continuous),continuous:()=>Boolean(options.continuous),nextInfo:()=>songQueue[announcedNext],nextTitle:()=>{announcedNext=$('cantoShuffle').classList.contains('active')?songIndex+1+Math.floor(Math.random()*(songQueue.length-songIndex-1)):songIndex+1;return songQueue[announcedNext]?.title||''},hasNext:()=>songIndex>=0&&songIndex<songQueue.length-1});player.load();const renderLyrics=()=>renderCantoLyrics(lyrics,activeCantoRows);player.onloadedmetadata=()=>{$('cantoDuration').textContent=formatSongTime(player.duration);$('cantoPlayStatus').textContent=''};player.ontimeupdate=()=>{const t=player.currentTime||0;$('cantoCurrent').textContent=formatSongTime(t);if(Number.isFinite(player.duration)&&player.duration>0)seek.value=String(Math.round(t/player.duration*1000));$('cantoWave').querySelectorAll('i').forEach((bar,i)=>bar.classList.toggle('played',i/56<(player.currentTime/(player.duration||1))));let active=-1;activeCantoRows.forEach((r,i)=>{if(t>=Number(r.start||0))active=i});updateCantoKaraoke(activeCantoRows,t)};player.onplay=()=>{play.textContent='❚❚';play.setAttribute('aria-label','Pausar')};player.onpause=()=>{play.textContent='▶';play.setAttribute('aria-label','Reproduzir')};player.onerror=()=>{$('cantoPlayStatus').textContent='Não foi possível reproduzir este áudio. Confira a conexão ou baixe novamente.'};play.onclick=()=>{if(player.paused)player.play().catch(()=>{$('cantoPlayStatus').textContent='Não foi possível iniciar o áudio.'});else player.pause()};seek.oninput=()=>{if(Number.isFinite(player.duration))player.currentTime=Number(seek.value)/1000*player.duration};$('cantoSpeed').onchange=e=>player.playbackRate=Number(e.target.value);$('cantoRepeat').onclick=e=>{player.loop=!player.loop;e.currentTarget.classList.toggle('active',player.loop)};$('cantoShuffle').onclick=e=>e.currentTarget.classList.toggle('active');const step=(delta,continuous=Boolean(options.continuous))=>{if(songQueue.length<2)return;let next=(songIndex+delta+songQueue.length)%songQueue.length;if(delta===1&&announcedNext!==null){next=announcedNext;announcedNext=null}else if($('cantoShuffle').classList.contains('active'))next=Math.floor(Math.random()*songQueue.length);const selected=songQueue[next];openCantoPlayer(selected,isLocal,songQueue,selected.id,{continuous});window.learningSongChanged?.(selected);$('cantoAudio').play().catch(()=>{const status=$('cantoPlayStatus');if(status)status.textContent='Toque em reproduzir para continuar.'})};$('cantoPrev').onclick=()=>step(-1);$('cantoNext').onclick=()=>step(1);player.onended=()=>{};$('cantoLyrics').onclick=()=>{const visible=lyrics.hidden;lyrics.hidden=!visible;if(visible){renderLyrics();highlightKaraokeLine()}};if((!isLocal||item.syncState==='synced')&&window.CloudSync)CloudSync.details(item.id);window.scrollTo({top:Math.max(0,box.offsetTop-12),behavior:'smooth'})}
window.openLearningPlayer=(item,queue,options={})=>openCantoPlayer(item,false,queue,item.id,options);
function showAccountAlert(message){let box=$('accountMessage');if(!box){box=document.createElement('div');box.id='accountMessage';box.className='app-alert-backdrop';box.hidden=true;box.innerHTML='<section class="app-alert" role="alertdialog" aria-modal="true" aria-labelledby="accountMessageTitle"><h2 id="accountMessageTitle">Não foi possível entrar</h2><p id="accountMessageText"></p><button class="rec-btn" id="accountMessageOk" type="button">OK</button></section>';document.body.append(box);$('accountMessageOk').onclick=()=>{box.hidden=true;$('cloudPassword')?.focus()}}$('accountMessageText').textContent=message;box.hidden=false;$('accountMessageOk').focus()}
window.cloudEvent=e=>{if(page==='learning'&&(e.type==='done'||e.type==='error')){const sync=document.querySelector('.learn-sync');if(sync)sync.textContent=e.message||'Catálogo conferido.'}if(e.type==='authenticated'||e.type==='loggedOut'){nav();if(e.type==='loggedOut'&&page==='contributions')go('home')}if(e.type==='authenticated')authPending=false;if(e.type==='error'&&authPending){authPending=false;const raw=e.message||'';const invalid=/invalid|inválid|senha|credencial|password/i.test(raw);showAccountAlert(invalid?'Senha inválida. Confira os dados e tente novamente.':('Não foi possível entrar. '+raw));if($('cloudSignIn'))$('cloudSignIn').disabled=false;if($('cloudRegister'))$('cloudRegister').disabled=false}const el=$('cloudStatus');if(el&&e.message)el.textContent=e.message;refreshAccountIndicator();if(e.type==='authenticated'&&page==='songs'){$('cloudStatus').textContent='Logado como '+CloudSync.accountName()+' · publicação habilitada.';$('accountDetails').open=false;$('cloudForm').innerHTML=''}if((e.type==='done'||e.type==='error')&&$('cloudSync'))$('cloudSync').disabled=false;if(e.type==='catalog'&&page==='songs'){const box=$('cloudSongs'),list=e.songs||[];if(box){songQueue=list;box.innerHTML=list.length?list.map(x=>'<button class="row" data-stream="'+esc(x.id)+'"><span class="mark">'+ico('music')+'</span><span><b>'+esc(x.title)+'</b><small>'+esc(x.category)+' · '+esc(x.singer)+'</small></span><span class="arr">▶</span></button>').join(''):'<p class="note">Ainda não há cantos publicados no servidor.</p>';box.querySelectorAll('[data-stream]').forEach(b=>b.onclick=()=>{const item=list.find(x=>x.id===b.dataset.stream);if(item)openCantoPlayer(item,false,list,item.id)})}}if(e.type==='songDetails'&&$('cantoAudio')?.dataset.songId===e.songId){activeCantoRows=e.song.rows||[];
 const playerBox=$('songPlayer')?.querySelector('.canto-player');
 if(playerBox){playerBox.querySelector('.practice-panel')?.remove();window.PracticeTools?.attach(playerBox,$('cantoAudio'),activeCantoRows)}
 const lyrics=$('cantoLyricsText');if(!lyrics.hidden)renderCantoLyrics(lyrics,activeCantoRows)}if(e.type==='loggedOut'){refreshAccountIndicator();if(page==='songs'){songs();const status=$('cloudStatus');if(status)status.textContent='Sessão encerrada. Ouvir e baixar cantos continua disponível.'}else{const old=$('logoutNotice');if(old)old.remove();const notice=document.createElement('div');notice.id='logoutNotice';notice.className='logout-notice';notice.setAttribute('role','status');notice.textContent='Sessão encerrada. Para publicar gravações, entre novamente em Cantos.';main.prepend(notice);setTimeout(()=>notice.remove(),4500)}}if(e.type==='done'&&page==='songs'){refreshLocalCantoCards();const s=$('cloudStatus');if(s)s.textContent=e.message||'Seus cantos estão atualizados.'}if(e.type==='done'&&(page==='recordings'||page==='local'))window.refreshCurrentRecording?.()};
function highlightKaraokeLine(){const player=$('cantoAudio');if(!player)return;updateCantoKaraoke(activeCantoRows,player.currentTime||0)}
const cloudEventWithKaraoke=window.cloudEvent;window.cloudEvent=e=>{cloudEventWithKaraoke(e);if(e.type==='songDetails')highlightKaraokeLine()};
window.updateEvent=e=>{const el=$('updateStatus');if(el)el.textContent=e.message||'';const check=$('updateCheck'),button=$('updateInstall');if(check)check.hidden=e.type==='available'||e.type==='opened';if(button)button.hidden=e.type!=='available'};

function browse(kind){
 if(kind==='rhythms'&&window.renderToquesTraining){window.renderToquesTraining();return}
 const isRh=kind==='rhythms'||kind==='rhythmReferences',items=isRh?RHYTHMS:KNOWLEDGE,cats=[...new Set(items.map(x=>x.category))];
 main.innerHTML='<h1 class="page-title">'+(isRh?'Toques de atabaque':'Acervo de estudos')+'</h1><p class="note">'+(isRh?'Referências por tradição. As variações são definidas pela casa.':'Leituras públicas para estudo. As tradições e as classificações variam entre casas.')+'</p><input class="search" id="knowledgeSearch" placeholder="Buscar por nome"><div class="chips" id="knowledgeChips"></div><div id="knowledgeList"></div>';
 section='Todos';
 function render(){
  $('knowledgeChips').innerHTML=['Todos',...cats].map(c=>'<button class="pill '+(section===c?'active':'')+'" data-cat="'+esc(c)+'">'+esc(c)+'</button>').join('');
  $('knowledgeChips').querySelectorAll('button').forEach(b=>b.onclick=()=>{section=b.dataset.cat;render()});
  const q=norm($('knowledgeSearch').value),list=items.filter(x=>(section==='Todos'||x.category===section)&&norm(x.title+' '+x.category+' '+x.text).includes(q));
  $('knowledgeList').innerHTML=list.map(x=>'<button class="row" data-entry="'+items.indexOf(x)+'"><span class="mark">'+ico(isRh?'drum':'book')+'</span><span><b>'+esc(x.title)+'</b><small>'+esc(x.category)+'</small></span><span class="arr">›</span></button>').join('')||'<p class="note">Nenhum resultado.</p>';
  $('knowledgeList').querySelectorAll('button').forEach(b=>b.onclick=()=>detail(items[Number(b.dataset.entry)],()=>browse(kind)));
 }
 $('knowledgeSearch').oninput=render;render();
}
function detail(item,back){
 window.Reader?.stop();
 main.innerHTML='<button class="link" id="knowledgeBack">‹ Voltar à lista</button><article class="panel"><div class="eyebrow">'+esc(item.category)+'</div><h1 class="page-title">'+esc(item.title)+'</h1><p class="reading-text" id="readingText">'+esc(item.text)+'</p><div class="rec-actions"><button class="rec-btn" id="readAloud">▶ Ouvir texto</button><button class="rec-btn" id="stopReading">■ Parar áudio</button></div><p class="rec-status" id="readerStatus" role="status"></p><h2 class="section">Fontes para leitura</h2>'+item.sources.map(s=>'<p>'+linkButton(s.label,s.url)+'</p>').join('')+'</article>';
 $('knowledgeBack').onclick=()=>{window.Reader?.stop();back()};bindLinks();
 $('readAloud').onclick=()=>{if(!window.Reader){$('readerStatus').textContent='Narração disponível no APK Android.';return}const err=Reader.read(item.title+'. '+item.text);$('readerStatus').textContent=err||'Preparando narração…'};
 $('stopReading').onclick=()=>{window.Reader?.stop();$('readerStatus').textContent='Áudio interrompido.'};
}
window.readerEvent=e=>{if($('readerStatus'))$('readerStatus').textContent=e.message||''};
function fmt(t){return Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00'}
window.handleBack=()=>{if(!$('intro').hidden){window.finishIntro();return true}if(page!=='home'){go('home');return true}return false};
window.pauseForBackground=()=>{audio.pause();document.querySelectorAll('audio,video').forEach(m=>m.pause());window.stopToqueGuide?.();window.Reader?.stop();window.pauseIntro?.()};
window.resumeFromBackground=()=>window.resumeIntro?.();
refreshAccountIndicator();$('accountLogout').onclick=()=>{if(!window.CloudSync)return;const button=$('accountLogout');button.disabled=true;button.textContent='Saindo…';const notice=document.createElement('div');notice.id='logoutNotice';notice.className='logout-notice';notice.setAttribute('role','status');notice.textContent='Encerrando sessão…';main.prepend(notice);CloudSync.logout();refreshAccountIndicator();setTimeout(()=>{button.disabled=false;button.textContent='Sair'},500)};go('home',true);

