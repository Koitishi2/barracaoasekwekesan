'use strict';
let recView='list',recId=null,recBusy=false,recMessage='',recConfirm='',recAudio=null,recDisplayedStatus='',recFrame=0;
function nativeRec(){return window.Recordings||null}
function getRec(id){try{return JSON.parse(nativeRec().get(id))}catch(e){return {}}}
function listRec(){try{return JSON.parse(nativeRec().list())}catch(e){return []}}
function recStopPlayback(){cancelAnimationFrame(recFrame);if(recAudio){recAudio.pause();recAudio.removeAttribute('src');recAudio.load();recAudio=null}}
window.leaveRecordings=()=>{
 recStopPlayback();
 if(nativeRec()?.isRecording())nativeRec().stop();
 recView='list';recId=null;recConfirm='';
};
window.recordingsScreen=()=>{
 recStopPlayback();recView='list';recId=null;recConfirm='';showRecList();
};
function showRecList(){
 recView='list';recStopPlayback();
 const bridge=nativeRec(),list=listRec(),active=bridge?.isRecording();
  main.innerHTML='<h1 class="page-title">Gravar canto</h1><section class="panel"><p class="note">O servidor encaminha o áudio ao Gemini para transcrição aprimorada. O áudio não é publicado automaticamente. Se o servidor estiver indisponível, o áudio permanece salvo para tentar novamente. Revise o texto, especialmente em cantos e idiomas litúrgicos. Para ajudar o reconhecimento, aproxime o celular de quem canta e evite gravar perto de caixas de som. O aparelho usa captura sem processamento de voz quando disponível e uma conversão de áudio com filtro antialias para importações.</p>'+
 '<div class="recording-level"><div><b>Nível do microfone</b><span id="levelLabel">Pronto para gravar</span></div><progress id="recordingLevel" max="100" value="0" aria-label="Nível do microfone"></progress><small>Se ficar no vermelho, afaste o aparelho da caixa de som.</small></div>'+
 '<div class="rec-actions"><button id="recStart" class="rec-btn" '+(!bridge||active||recBusy?'disabled':'')+'>● Iniciar gravação</button><button id="recStop" class="rec-btn danger" '+(!active?'disabled':'')+'>■ Parar e transcrever</button></div>'+
 '<div class="rec-actions"><button id="recImport" class="rec-btn" '+(!bridge||active||recBusy?'disabled':'')+'>Importar áudio e transcrever</button></div>'+
  '<div id="recStatus" class="rec-status" role="status">'+esc(!bridge?'Gravação disponível no APK Android.':active?'Gravando…':recMessage)+'</div><p class="note">Gravações de até 10 minutos. Importações de até 30 minutos, conforme os formatos suportados pelo aparelho. Grave com autorização das pessoas e da casa.</p></section>'+
  '<section class="panel backup-panel"><h2 class="section">Backup seguro</h2><p class="note">Exporte suas gravações em um arquivo protegido por senha. A senha não fica salva no aplicativo. Guarde o arquivo e a senha em local seguro.</p><label for="backupPassword">Senha do backup · mínimo 10 caracteres</label><input id="backupPassword" class="rec-field" type="password" minlength="10" autocomplete="new-password"><div class="rec-actions"><button type="button" class="rec-btn" id="backupExport">Criar backup criptografado</button><button type="button" class="account-link" id="backupRestore">Restaurar backup</button></div><p id="backupStatus" class="rec-status" role="status"></p></section>'+
  '<h2 class="section">Minhas gravações</h2><div id="recList">'+(list.length?list.map(x=>'<button class="row" data-rec="'+esc(x.id)+'"><span class="mark">'+ico('music')+'</span><span><b>'+esc(x.title)+'</b><small>'+fmt(x.duration)+' · '+esc(statusLabel(x.status,x.transcriptionEngine))+'</small></span><span class="arr">›</span></button>').join(''):'<p class="note">Nenhuma gravação salva neste aparelho.</p>')+'</div>';
  $('backupExport').onclick=()=>{const input=$('backupPassword'),password=input.value;if(password.length<10){$('backupStatus').textContent='Use uma senha com pelo menos 10 caracteres.';return}if(!window.Backup){$('backupStatus').textContent='Backup seguro disponível no APK Android.';return}$('backupStatus').textContent='Preparando arquivo criptografado…';Backup.exportBackup(password);input.value=''};
  $('backupRestore').onclick=()=>{const input=$('backupPassword'),password=input.value;if(password.length<10){$('backupStatus').textContent='Digite a senha usada na criação do backup.';return}if(!window.Backup){$('backupStatus').textContent='Restauração disponível no APK Android.';return}$('backupStatus').textContent='Escolha o arquivo de backup…';Backup.chooseRestore(password);input.value=''};
 $('recImport').onclick=()=>{if(!bridge)return;audio.pause();bridge.pickAudio()};
 $('recStart').onclick=()=>{if(!bridge)return;audio.pause();recBusy=true;recMessage='Solicitando microfone…';$('recStatus').textContent=recMessage;$('recStart').disabled=true;bridge.start()};
 $('recStop').onclick=()=>{recBusy=true;bridge.stop();$('recStatus').textContent='Salvando áudio…';$('recStop').disabled=true};
 main.querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>{if(bridge?.isRecording()){recMessage='Pare a gravação antes de abrir outra.';$('recStatus').textContent=recMessage;return}showRecDetail(b.dataset.rec)});
}
function statusLabel(s,engine){if(s==='ready'&&engine==='gemini-transcribe-1')return 'Gemini · revisar versos';return ({transcribing:'Transcrevendo',ready:'Versos disponíveis',pending:'Revisão pendente'})[s]||'Pendente'}
window.recordingEvent=e=>{
 if(e.type?.startsWith('rhythm')){window.rhythmEvent?.(e);return}
 if(e.type==='trainingLevel'){window.toqueLevelEvent?.(e);window.rhythmEvent?.({type:'rhythmLevel',percent:e.percent});return}
 if(e.type==='trainingStatus'){window.toqueStatusEvent?.(e);return}
 if(e.type==='level'){const meter=$('recordingLevel'),label=$('levelLabel');if(meter)meter.value=Number(e.percent)||0;if(label){const level=Number(e.percent)||0;label.textContent=level<8?'Som baixo · aproxime o aparelho':level>88?'Som alto · afaste do microfone':'Som captado'}return}
 if(e.type==='importing'){recBusy=true;recMessage=e.message||'Importando áudio…'}
 else if(e.type==='recording'){recBusy=false;recMessage='Gravando…'}
 else if(e.type==='saved'){window.learningRecorded?.(e.id);recBusy=false;recMessage='Áudio salvo. Transcrição em andamento.'}
 else if(e.type==='transcribing'){recMessage='Transcrevendo no servidor com Gemini…'}
 else {recBusy=false;recMessage=e.message||''}
 if(page!=='recordings'&&page!=='library')return;
 if(e.type==='saved'&&e.id&&recView==='list'){const x=getRec(e.id);if(x.id){recId=x.id;renameRec(x);return}}
 if(recView==='list')showRecList();
 else if(recView==='detail'&&e.type!=='recording'&&getRec(recId).status!==recDisplayedStatus)showRecDetail(recId);
};
function showRecDetail(id){
 const x=getRec(id);if(!x.id){showRecList();return}
 recStopPlayback();recView='detail';recId=id;recConfirm='';recDisplayedStatus=x.status;
 const rows=Array.isArray(x.rows)?x.rows:[];
 const locked=x.published&&x.syncState==='synced';
 main.innerHTML='<button class="link" id="recBack">‹ Minhas gravações</button><section class="panel"><div class="eyebrow">GRAVAÇÃO LOCAL</div><h1 class="page-title">'+esc(x.title)+'</h1><p class="note">'+esc(statusLabel(x.status,x.transcriptionEngine))+' · '+fmt(x.duration)+'</p>'+
 (x.error?'<p class="note">'+esc(x.error)+'</p>':'')+
 '<div class="stage"><div class="lyric"><div class="near" id="recPrev"></div><div class="current" id="recLine">♪</div><div class="near" id="recNext"></div></div></div>'+
 '<audio id="recAudio" class="rec-player" controls preload="metadata" src="https://recordings.local/audio/'+esc(id)+'.wav"></audio>'+
 (locked?'<p class="note">Canto sincronizado. Edição e remoção são feitas pelo administrador no painel do site.</p>':'<div class="rec-actions"><button class="rec-btn" id="recPublish" '+(x.status==='transcribing'?'disabled':'')+'> '+(x.published?'Dados do canto':'Adicionar aos cantos')+'</button><button class="rec-btn" id="recRename">Renomear gravação</button><button class="rec-btn" id="recAlign" '+(x.status==='transcribing'?'disabled':'')+'>Alinhar letra</button><button class="rec-btn" id="recEdit" '+(x.status==='transcribing'?'disabled':'')+'>Editar versos</button><button class="rec-btn" id="recRetry" '+(x.status==='transcribing'?'disabled':'')+'>Transcrever novamente</button><button class="rec-btn" id="recRestore" '+(x.rawRows&&x.status!=='transcribing'?'':'hidden')+'>Restaurar transcrição original</button><button class="rec-btn danger" id="recDelete" '+(x.status==='transcribing'?'disabled':'')+'>Excluir</button></div><div id="recPrompt"></div>')+'</section>'+
 '<p class="note">O destaque acompanha os tempos das palavras. Revise a grafia e os tempos com a casa.</p>'+
 (x.domainCorrections?'<p class="note">Há sugestões de grafia do Candomblé, incluindo possíveis trocas como “show” por “Exu”. Confira com a casa ou restaure o original.</p>':'');
 const player=$('recAudio');recAudio=player;let last='';
 function update(){
  if(recView!=='detail'||recId!==id||!$('recLine'))return;
  const t=player.currentTime||0,pos=lyricPosition(rows,t),key=pos.state+':'+pos.index;
  if(key!==last){
   last=key;$('recPrev').textContent=pos.state==='line'?(rows[pos.index-1]?.text||''):'';
   $('recNext').textContent=rows[pos.next]?.text||'';
   $('recLine').innerHTML=pos.state==='line'?(rows[pos.index].words||[]).map(w=>'<span class="word">'+esc(w.word)+'</span>').join(' '):'<span class="hint">'+(pos.state==='empty'?'Sem versos':pos.state==='intro'?'Introdução':'Interlúdio')+'</span>';
  }
  if(pos.state==='line'){
   const n=activeWord(rows[pos.index].words,t);
   $('recLine').querySelectorAll('.word').forEach((el,i)=>el.classList.toggle('on',i===n));
  }
 }
 player.ontimeupdate=update;player.onseeked=update;player.onloadedmetadata=update;
 function animate(){if(recAudio!==player||player.paused)return;update();recFrame=requestAnimationFrame(animate)}
 player.onplay=()=>{cancelAnimationFrame(recFrame);animate()};player.onpause=()=>cancelAnimationFrame(recFrame);update();
 $('recBack').onclick=()=>page==='local'?go('songs'):showRecList();
 if(!locked){
 $('recPublish').onclick=()=>publishRec(x);
 $('recRename').onclick=()=>renameRec(x);$('recAlign').onclick=()=>alignRec(x);$('recEdit').onclick=()=>editRec(x);
 $('recRestore').onclick=()=>{
  $('recPrompt').innerHTML='<p class="note">Restaurar o texto reconhecido originalmente? As edições atuais serão substituídas.</p><button class="rec-btn" id="confirmRestore">Confirmar restauração</button>';
  $('confirmRestore').onclick=()=>{let err=nativeRec().restoreRaw(id);if(err){$('recPrompt').textContent=err;return}showRecDetail(id)};
 };
 $('recRetry').onclick=()=>{
  $('recPrompt').innerHTML='<p class="note">A nova transcrição substituirá os versos editados.</p><button class="rec-btn" id="confirmRetry">Confirmar transcrição</button>';
  $('confirmRetry').onclick=()=>{recAudio?.pause();nativeRec().transcribe(id)};
 };
 $('recDelete').onclick=()=>{
  $('recPrompt').innerHTML='<p class="note">Excluir permanentemente este áudio e seus versos?</p><button class="rec-btn danger" id="confirmDelete">Confirmar exclusão</button>';
  $('confirmDelete').onclick=()=>{recStopPlayback();let err=nativeRec().delete(id);if(err){$('recPrompt').textContent=err;return}recMessage='Gravação excluída.';showRecList()};
 };
 }
}
function renameRec(x){
 recStopPlayback();recView='rename';recId=x.id;
 main.innerHTML='<button class="link" id="renameBack">‹ Voltar</button><section class="panel"><h1 class="page-title">Nome do canto</h1><label for="renameSearch">Buscar canto existente</label><input id="renameSearch" class="rec-field" type="search" placeholder="Nome ou categoria"><label for="renameTitle">Escolha o canto</label><select id="renameTitle" class="rec-field"><option value="">Carregando…</option></select><p id="renameCatalogStatus" class="note" role="status"></p><button id="renameRetry" class="rec-btn" hidden>Tentar novamente</button><label for="renameNew">Nome de um canto ainda não cadastrado (opcional)</label><input id="renameNew" class="rec-field" maxlength="120"><button class="rec-btn" id="renameSave">Salvar nome</button><p class="rec-status" id="renameError" role="status"></p></section>';
 let songs=[],pending=false;
 const fill=()=>{const select=$('renameTitle');if(!select)return;const old=select.value,q=norm($('renameSearch').value);select.replaceChildren(new Option('Selecione um canto',''));songs.filter(c=>norm(c.title+' '+c.category).includes(q)).forEach(c=>select.add(new Option(c.title+' · '+c.category,c.title)));const chosen=old||x.title;if([...select.options].some(o=>o.value===chosen))select.value=chosen};
 const receive=items=>{if(!pending||!$('renameTitle'))return;pending=false;songs=Array.isArray(items)?items:[];fill();$('renameCatalogStatus').textContent=songs.length?songs.length+' cantos disponíveis.':'Nenhum canto disponível.';$('renameRetry').hidden=!!songs.length};
 const load=async()=>{pending=true;$('renameCatalogStatus').textContent='Consultando catálogo…';$('renameRetry').hidden=true;
  if(window.ContributionsBridge&&window.CloudSync?.browse){CloudSync.browse();return}
  try{receive((await window.contributionApi('/api/catalog')).songs)}catch(e){pending=false;if($('renameTitle')){$('renameCatalogStatus').textContent='Falha ao carregar catálogo.';$('renameRetry').hidden=false}}
 };
 const previous=window.cloudEvent;
 const listener=e=>{previous?.(e);if(!pending||!$('renameTitle')){if(window.cloudEvent===listener)window.cloudEvent=previous;return}if(e.type==='catalog'){if(window.cloudEvent===listener)window.cloudEvent=previous;receive(e.songs)}if(e.type==='error'){pending=false;if(window.cloudEvent===listener)window.cloudEvent=previous;$('renameCatalogStatus').textContent='Falha ao carregar catálogo.';$('renameRetry').hidden=false}};
 if(window.ContributionsBridge)window.cloudEvent=listener;
 $('renameSearch').oninput=fill;$('renameRetry').onclick=()=>{if(window.ContributionsBridge)window.cloudEvent=listener;load()};load();
 $('renameBack').onclick=()=>showRecDetail(x.id);
 $('renameSave').onclick=()=>{let title=$('renameNew').value.trim()||$('renameTitle').value.trim();if(!title){$('renameError').textContent='Informe o nome do canto.';return}
  let error=nativeRec().rename(x.id,title);if(error){$('renameError').textContent=error;return}showRecDetail(x.id)};
}
function alignRec(x){
 recStopPlayback();recView='align';recId=x.id;
 main.innerHTML='<button class="link" id="alignBack">‹ Voltar</button><section class="panel"><h1 class="page-title">Alinhar letra ao áudio</h1><p class="note">Cole a letra revisada, um verso por linha. O aplicativo procura correspondências na transcrição e estima os intervalos das palavras sem correspondência.</p><textarea id="alignText" class="editor" rows="10"></textarea><button class="rec-btn" id="alignRun">Gerar prévia</button><div id="alignPreview"></div><p class="rec-status" id="alignError" role="status"></p></section>';
 $('alignText').value=(x.rows||[]).map(r=>r.text).join('\n');
 $('alignBack').onclick=()=>showRecDetail(x.id);
 $('alignRun').onclick=()=>{
  try{
   const result=alignLyrics($('alignText').value,x.rawRows||x.rows||[],Number(x.duration));
   $('alignError').textContent='';
   $('alignPreview').innerHTML='<p class="note">'+result.anchors+' de '+result.total+' palavras com correspondência. Confira os tempos antes de salvar.</p><button id="alignSave" class="rec-btn">Salvar alinhamento</button>';
   $('alignSave').onclick=()=>{let err=nativeRec().save(x.id,x.title,JSON.stringify(result.rows));if(err){$('alignError').textContent=err;return}showRecDetail(x.id);offerPublish(x.id)};
  }catch(e){$('alignPreview').innerHTML='';$('alignError').textContent=e.message}
 };
 $('alignText').oninput=()=>{$('alignPreview').innerHTML='';$('alignError').textContent=''};
}
function stamp(t){
 let ms=Math.round(t*1000),m=Math.floor(ms/60000);ms%=60000;
 return String(m).padStart(2,'0')+':'+String(Math.floor(ms/1000)).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
function parseStamp(s){let m=s.match(/^(\d{1,3}):(\d{2})\.(\d{3})$/);return !m||+m[2]>=60?NaN:+m[1]*60+ +m[2]+ +m[3]/1000}
function editRec(x){
 recStopPlayback();recView='edit';
 main.innerHTML='<button class="link" id="editBack">‹ Voltar</button><section class="panel"><h1 class="page-title">Editar transcrição</h1><label for="recTitle">Título</label><input class="rec-field" id="recTitle" maxlength="120">'+
 '<label for="recLrc">Versos e tempos</label><p class="note">Um verso por linha. Use [00:01.000 --> 00:03.000] texto. Ao alterar um verso, o destaque das palavras é distribuído pelo intervalo.</p>'+
 '<textarea id="recLrc" class="editor" rows="12"></textarea><div class="rec-actions"><button class="rec-btn" id="recSave">Salvar correções</button></div><p id="recError" class="rec-status" role="status"></p></section>';
 $('recTitle').value=x.title;$('recLrc').value=(x.rows||[]).map(r=>'['+stamp(r.start)+' --> '+stamp(r.end)+'] '+r.text).join('\n');
 $('editBack').onclick=()=>showRecDetail(x.id);
 $('recSave').onclick=()=>{
  try{
   let rows=[],last=-1;
   for(let line of $('recLrc').value.split(/\r?\n/)){
    if(!line.trim())continue;
    let m=line.match(/^\[([^ ]+)\s+-->\s+([^\]]+)\]\s*(.+)$/);
    if(!m)throw Error('Formato inválido. Use [00:01.000 --> 00:03.000] texto.');
    let start=parseStamp(m[1]),end=parseStamp(m[2]),text=m[3].trim();
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<last||end<=start||end>x.duration+.04||!text)throw Error('Confira a ordem e os limites dos tempos.');
    let old=(x.rows||[]).find(r=>r.text===text&&stamp(r.start)===stamp(start)&&stamp(r.end)===stamp(end));
    let tokens=text.split(/\s+/),step=(end-start)/tokens.length;
    let words=old?.words||tokens.map((word,i)=>({word,start:start+i*step,end:start+(i+1)*step}));
    rows.push({start,end,text,words});last=end;
   }
   const error=nativeRec().save(x.id,$('recTitle').value,JSON.stringify(rows));
   if(error)throw Error(error);
   recMessage='Correções salvas.';showRecDetail(x.id);offerPublish(x.id);
  }catch(e){$('recError').textContent=e.message}
 };
}

function offerPublish(id){
 const x=getRec(id);if(!x.id||!$('recPrompt'))return;
 $('recPrompt').innerHTML='<p class="note">Os versos foram salvos. Deseja colocar esta gravação nos cantos deste aparelho?</p><button class="rec-btn" id="offerYes">Adicionar aos cantos</button> <button class="rec-btn" id="offerNo">Agora não</button>';
 $('offerYes').onclick=()=>publishRec(x);$('offerNo').onclick=()=>$('recPrompt').innerHTML='';
}
function publishRec(x){
 recStopPlayback();recView='publish';recId=x.id;
 const cats=['Exu','Caboclo','Pombagira','Preto Velho','Erê','Boiadeiro','Baiano','Marinheiro','Malandro','Ritos','Orixá','Vodum','Outros'];
 main.innerHTML='<button class="link" id="pubBack">‹ Voltar</button><section class="panel"><h1 class="page-title">Dados do canto</h1><p class="note">O canto ficará disponível neste aparelho.</p><label for="pubSearch">Buscar canto existente</label><input class="rec-field" id="pubSearch" type="search" placeholder="Nome ou categoria"><label for="pubTitle">Escolha o canto</label><select class="rec-field" id="pubTitle"><option value="">Carregando catálogo…</option></select><button type="button" class="rec-btn" id="pubRetry" hidden>Tentar novamente</button><p id="pubCatalogStatus" class="note" role="status"></p><label for="pubSinger">Quem cantou</label><input class="rec-field" id="pubSinger" maxlength="120"><label for="pubCategory">Categoria</label><select class="rec-field" id="pubCategory"><option value="">Selecione</option>'+cats.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select><label class="check"><input type="checkbox" id="pubReviewed"> Ouvi o áudio e conferi o texto e os tempos dos versos.</label><button class="rec-btn" id="pubSave">Salvar nos cantos</button>'+(x.published?'<button class="rec-btn" id="pubRemove">Retirar dos cantos</button>':'')+'<p class="rec-status" id="pubError" role="status"></p></section>';
 $('pubSinger').value=x.singer||'';$('pubCategory').value=x.category||'';
 let catalog=[],loading=false;
 const fill=()=>{
  const select=$('pubTitle'),query=norm($('pubSearch').value),selected=select.value;
  select.replaceChildren(new Option('Selecione um canto',''));
  catalog.filter(c=>norm(c.title+' '+c.category).includes(query)).forEach(c=>select.add(new Option(c.title+' · '+c.category,c.title)));
  const initial=selected||x.title||'';
  if(x.title&&!catalog.some(c=>c.title===x.title)&&(!query||norm(x.title).includes(query)))select.add(new Option(x.title+' · Gravação atual',x.title));
  if([...select.options].some(o=>o.value===initial))select.value=initial;
  $('pubCatalogStatus').textContent=catalog.length?catalog.length+' cantos disponíveis.':'Nenhum canto disponível no catálogo.';
 };
 const receive=items=>{if(!$('pubTitle'))return;loading=false;catalog=Array.isArray(items)?items:[];$('pubRetry').hidden=!!catalog.length;fill()};
 const load=async()=>{loading=true;$('pubRetry').hidden=true;$('pubCatalogStatus').textContent='Consultando catálogo…';
  if(window.ContributionsBridge&&window.CloudSync?.browse){CloudSync.browse();return}
  try{receive((await window.contributionApi('/api/catalog')).songs)}catch(e){if(!$('pubTitle'))return;loading=false;$('pubCatalogStatus').textContent='Não foi possível carregar o catálogo.';$('pubRetry').hidden=false}
 };
 const previous=window.cloudEvent;
 const listener=e=>{previous?.(e);if(!loading||!$('pubTitle')){if(window.cloudEvent===listener)window.cloudEvent=previous;return}if(e.type==='catalog'){if(window.cloudEvent===listener)window.cloudEvent=previous;receive(e.songs)}if(e.type==='error'){if(window.cloudEvent===listener)window.cloudEvent=previous;loading=false;$('pubCatalogStatus').textContent='Falha ao carregar o catálogo.';$('pubRetry').hidden=false}};
 window.cloudEvent=listener;
 $('pubSearch').oninput=fill;$('pubRetry').onclick=load;
 $('pubTitle').onchange=()=>{const c=catalog.find(v=>v.title===$('pubTitle').value);if(c)$('pubCategory').value=c.category||''};
 load();
 $('pubBack').onclick=()=>showRecDetail(x.id);
 $('pubSave').onclick=()=>{
  const title=$('pubTitle').value.trim(),singer=$('pubSinger').value.trim(),category=$('pubCategory').value;
  if(!title||!singer||!category){$('pubError').textContent='Preencha nome, cantor e categoria.';return}
  if(!Array.isArray(x.rows)||!x.rows.length){$('pubError').textContent='Adicione e revise os versos antes de enviar.';return}
  if(!$('pubReviewed').checked){$('pubError').textContent='Confirme a revisão do texto e dos tempos antes de enviar.';return}
  const err=nativeRec().publish(x.id,title,singer,category);if(err){$('pubError').textContent=err;return}
  if(window.CloudSync?.configured())CloudSync.sync();
  showRecDetail(x.id);
 };
 if($('pubRemove'))$('pubRemove').onclick=()=>{$('pubError').innerHTML='<button class="rec-btn" id="pubConfirm">Confirmar retirada do catálogo</button>';
  $('pubConfirm').onclick=()=>{let err=nativeRec().unpublish(x.id);if(err){$('pubError').textContent=err;return}showRecDetail(x.id)}};
}
window.showRecDetail=showRecDetail;
window.refreshCurrentRecording=()=>{if(recView==='detail'&&recId)showRecDetail(recId);else if(recView==='list')showRecList()};
