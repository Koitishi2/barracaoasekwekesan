'use strict';
(() => {
 let placeholders=[];
 window.openAdminTabs=()=>{
  if(placeholders.length)return;
  const admin=document.getElementById('admin'),contrib=document.getElementById('contributionSite');
  const suggestions=document.getElementById('suggestions').closest('section');
  const keys=document.querySelector('.admin-settings');
  const catalog=document.getElementById('songs').closest('section');
  const entries=[['Cartelas',contrib],['Acervo',catalog],['Revisões',document.getElementById('reviewSection')],['Sugestões',suggestions],['Transcrição',keys]];
  const nav=document.createElement('nav');nav.className='admin-tabs';nav.setAttribute('aria-label','Áreas do painel');
  const panels=[];
  function show(i){
   panels.forEach((p,j)=>{p.hidden=i!==j;nav.children[j].setAttribute('aria-pressed',String(i===j))});
  }
  entries.forEach(([label,node],i)=>{
   const marker=document.createComment('admin original');node.before(marker);placeholders.push([marker,node]);
   const panel=document.createElement('div');panel.className='admin-tab-panel';panel.append(node);panels.push(panel);
   const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=()=>show(i);nav.append(button);
  });
  admin.append(nav,...panels);show(0);
  placeholders.push([null,nav],...panels.map(p=>[null,p]));
 };
 window.closeAdminTabs=()=>{
  for(const [marker,node] of placeholders){if(marker){marker.replaceWith(node)}else node.remove()}
  placeholders=[];
 };
})();
'use strict';
const $=id=>document.getElementById(id);
let token='',me=null,urls=[];
window.RecoveryWeb=async(path,body)=>(await api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
 async function api(path,options={}){
 const h=new Headers(options.headers||{});h.set('Authorization','Bearer '+token);
 const r=await fetch(path,{...options,headers:h,cache:'no-store'});
 if(!r.ok){let e;try{e=await r.json()}catch{}throw Error(e?.error||'Falha HTTP '+r.status)}
 return r;
}
function error(e){$('error').textContent=e.message||String(e)}
function clear(){ $('error').textContent=''; }
function text(tag,content,cls){let el=document.createElement(tag);el.textContent=content;if(cls)el.className=cls;return el}
async function loadAppDownload(){
 const link=$('downloadApp'),status=$('downloadStatus'),base='https://github.com/Koitishi2/barracaoasekwekesan/releases';
 link.href=base+'/latest';link.removeAttribute('download');
 try{
  const r=await fetch('https://api.github.com/repos/Koitishi2/barracaoasekwekesan/releases/latest',{cache:'no-store'});
  if(!r.ok)throw Error('release');const release=await r.json();
  const m=/^android-v(0\.0\.[0-9]+)$/.exec(release.tag_name||'');if(!m||release.draft||release.prerelease)throw Error('tag');
  const name='ase-kwe-kesan-'+m[1]+'.apk',url=base+'/download/'+release.tag_name+'/'+name;
  if(!release.assets.some(a=>a.name===name&&a.browser_download_url===url))throw Error('asset');
  link.href=url;link.textContent='Baixar APK Android · v'+m[1];status.textContent='Versão publicada no GitHub · '+m[1];
 }catch{status.textContent='Consulte a versão mais recente no GitHub.'}
}
function release(){urls.forEach(URL.revokeObjectURL);urls=[]}
async function refresh(){
 clear();release();const {songs}=await (await api('/api/catalog')).json();
 $('songs').replaceChildren();
 if(!songs.length)$('songs').append(text('p','Nenhum canto publicado.','muted'));
 for(const s of songs){
  const card=text('div','','song');card.append(text('b',s.title),text('p',s.category+' · '+s.singer,'muted'));
  const play=text('button','Ouvir canto');play.type='button';play.onclick=async()=>{try{
   play.disabled=true;const blob=await (await api('/api/songs/'+s.id+'/audio?format=aac')).blob();
   const url=URL.createObjectURL(blob);urls.push(url);const audio=document.createElement('audio');audio.controls=true;audio.src=url;card.append(audio);play.remove();audio.play().catch(()=>{});
   const meta=await (await api('/api/songs/'+s.id)).json();
   if(meta.rows?.length){
    const stage=text('div','','karaoke'),line=text('p','','lyrics'),all=text('details','');
    all.append(text('summary','Ver letra completa'),text('p',meta.rows.map(x=>x.text).join('\n'),'lyrics'));
    stage.append(line);card.append(stage,all);
    let frame=0,previous=-2;
    const paint=()=>{
     const t=audio.currentTime;
     const index=meta.rows.findIndex(r=>t>=r.start&&t<r.end);
     line.classList.toggle('current',index>=0);
     if(index!==previous){previous=index;line.replaceChildren();
      if(index>=0){const row=meta.rows[index];
       if(row.words?.length&&row.timing!=='needs-review'&&row.timing!=='estimated-verse')row.words.forEach(w=>{line.append(text('span',w.word+' '))});
       else line.textContent=row.text;
      }else line.textContent='♪';
     }
     if(index>=0&&meta.rows[index].words?.length&&meta.rows[index].timing!=='needs-review'&&meta.rows[index].timing!=='estimated-verse'){
      [...line.children].forEach((el,i)=>{const w=meta.rows[index].words[i];el.classList.toggle('current',t>=w.start&&t<w.end)});
     }
     if(!audio.paused)frame=requestAnimationFrame(paint);
    };
    audio.addEventListener('play',()=>{cancelAnimationFrame(frame);paint()});
    audio.addEventListener('pause',()=>cancelAnimationFrame(frame));
    audio.addEventListener('seeked',()=>{cancelAnimationFrame(frame);paint()});paint();
   }
   if(meta.notes)card.append(text('p',meta.notes,'lyrics'));
  }catch(e){play.disabled=false;error(e)}};
  card.append(play);
  if(me&&me.role==='admin'){
   const edit=text('button','Editar dados');edit.type='button';edit.onclick=()=>editSong(s,card);card.append(edit);
   const remove=text('button','Retirar do servidor');remove.type='button';
   remove.onclick=async()=>{if(!confirm('Retirar este canto do catálogo compartilhado?'))return;
    try{await api('/api/songs/'+s.id,{method:'DELETE',headers:{'If-Match':String(s.revision)}});await refresh()}catch(e){error(e)}};
   card.append(remove);
  }
  $('songs').append(card);
 }
 $('status').textContent=songs.length+' canto(s) no servidor.';
}

function createTimingEditor(songId,initialRows,duration){
 const box=document.createElement('details');box.className='timing-editor';
 box.append(text('summary','Ajustar tempos dos versos'));
 box.append(text('p','Ouça o trecho e marque o início e o fim de cada verso. Alterar um tempo remove o destaque automático por palavra.','muted'));
 const audio=document.createElement('audio');audio.controls=true;audio.preload='none';box.append(audio);
 const select=document.createElement('select');select.setAttribute('aria-label','Verso para ajustar');box.append(select);
 const start=document.createElement('input'),end=document.createElement('input');
 for(const input of [start,end]){input.type='number';input.min='0';input.max=String(duration);input.step='any'}
 for(const [label,input] of [['Início (segundos)',start],['Fim (segundos)',end]]){
  const field=document.createElement('label');field.append(document.createTextNode(label),input);box.append(field);
 }
 const controls=document.createElement('div');controls.className='timing-controls';
 function button(label,fn){const b=text('button',label);b.type='button';b.onclick=fn;controls.append(b)}
 let times=[],index=0;
 function show(){const t=times[index];start.value=t?String(t.start):'';end.value=t?String(t.end):'';start.disabled=end.disabled=!t}
 function store(){if(times[index]){times[index].start=start.value===''?NaN:Number(start.value);times[index].end=end.value===''?NaN:Number(end.value)}}
 function reset(rows){times=rows.map(r=>({start:Number(r.start),end:Number(r.end)}));index=0;select.replaceChildren();rows.forEach((r,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+' · '+String(r.text||'').slice(0,55);select.append(o)});select.disabled=!rows.length;show()}
 select.onchange=()=>{store();index=Number(select.value);show()};
 start.oninput=end.oninput=store;
 button('Ouvir trecho',()=>{if(!times[index])return;if(!audio.getAttribute('src'))audio.src='/api/songs/'+songId+'/audio?format=aac';const position=Number(times[index].start)||0;const seek=()=>{audio.currentTime=position};if(audio.readyState>=1)seek();else audio.addEventListener('loadedmetadata',seek,{once:true});audio.play().catch(()=>{status.textContent='Não foi possível reproduzir o trecho.'})});
 button('Marcar início',()=>{if(audio.getAttribute('src')&&times[index]){start.value=String(Math.round(audio.currentTime*100)/100);store()}});
 button('Marcar fim',()=>{if(audio.getAttribute('src')&&times[index]){end.value=String(Math.round(audio.currentTime*100)/100);store()}});
 const status=text('p','','muted');status.setAttribute('role','status');box.append(controls,status);
 box.addEventListener('toggle',()=>{if(!box.open)audio.pause()});
 reset(initialRows);
 return {box,reset,values:()=>{store();return times},stop:()=>{audio.pause();audio.removeAttribute('src');audio.load()}};
}

async function editSong(song,card){
 if(card.querySelector('.song-edit'))return;
 try{
  const meta=await (await api('/api/songs/'+song.id)).json(),form=document.createElement('form');form.className='song-edit';
  function field(labelText,value,id){const label=document.createElement('label'),input=document.createElement('input');label.textContent=labelText;input.id=id;input.value=value||'';input.maxLength=120;input.required=true;label.append(input);form.append(label);return input}
  const title=field('Nome do canto',meta.title,'editTitle'),singer=field('Quem cantou',meta.singer,'editSinger');
  const catLabel=document.createElement('label');catLabel.textContent='Categoria';const category=document.createElement('select');
  for(const c of ['Exu','Caboclo','Pombagira','Preto Velho','Erê','Boiadeiro','Baiano','Marinheiro','Malandro','Ritos','Orixá','Vodum','Outros']){const o=document.createElement('option');o.value=c;o.textContent=c;category.append(o)}category.value=meta.category;catLabel.append(category);form.append(catLabel);
  let oldRows=Array.isArray(meta.rows)?meta.rows:[],lyricsLabel=document.createElement('label');lyricsLabel.textContent='Transcrição do canto';
  const lyrics=document.createElement('textarea');lyrics.value=oldRows.map(r=>r.text||'').join('\n');lyrics.rows=Math.min(14,Math.max(5,oldRows.length));lyrics.maxLength=30000;
  const lyricsHelp=text('small',oldRows.length?'Edite um verso por linha. Quando houver marcação por palavra, o karaokê acompanha o áudio.':'Este áudio ainda não tem versos transcritos.','muted');
  lyricsLabel.append(lyrics,lyricsHelp);form.append(lyricsLabel);
  const timingEditor=createTimingEditor(song.id,oldRows,Number(meta.duration));form.append(timingEditor.box);
  const noteLabel=document.createElement('label');noteLabel.textContent='Texto complementar';const notes=document.createElement('textarea');notes.value=meta.notes||'';notes.maxLength=30000;notes.rows=5;noteLabel.append(notes);form.append(noteLabel);
  const save=text('button','Salvar alterações'),cancel=text('button','Cancelar'),transcribe=text('button','Transcrever áudio com a IA principal');save.type='submit';cancel.type='button';cancel.onclick=()=>{timingEditor.stop();form.remove()};transcribe.type='button';transcribe.onclick=async()=>{transcribe.disabled=true;transcribe.textContent='Transcrevendo para revisão…';try{const response=await api('/api/songs/'+song.id+'/transcribe',{method:'POST',headers:{'If-Match':String(meta.revision)}});const preview=await response.json();if(!Array.isArray(preview.rows)||!preview.rows.length)throw Error('A transcrição veio vazia.');oldRows=preview.rows;timingEditor.reset(oldRows);lyrics.value=oldRows.map(r=>r.text).join('\n');lyrics.disabled=false;lyricsHelp.textContent='Prévia automática. Confira o áudio e os versos antes de salvar.';transcribe.textContent='Gerar outra prévia'}catch(err){error(err);transcribe.textContent='Transcrever áudio com a IA principal'}finally{transcribe.disabled=false}};form.append(save,transcribe,cancel);
  form.onsubmit=async e=>{e.preventDefault();clear();try{const lines=lyrics.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
   const rows=KaraokeTiming.apply(oldRows,lines,timingEditor.values(),Number(meta.duration));await api('/api/songs/'+song.id,{method:'PATCH',headers:{'Content-Type':'application/json','If-Match':String(meta.revision)},body:JSON.stringify({...meta,title:title.value.trim(),singer:singer.value.trim(),category:category.value,rows,notes:notes.value})});timingEditor.stop();form.remove();await refresh();await loadReviewQueue()}catch(err){error(err)}};
  card.append(form);
 }catch(e){error(e)}
}
async function loadSuggestions(){const box=$('suggestions');if(!box)return;try{const {suggestions}=await (await api('/api/admin/suggestions')).json();box.replaceChildren();if(!suggestions.length){box.append(text('p','Nenhuma sugestão pendente.','muted'));return}for(const s of suggestions){const card=text('article','','suggestion-card');card.append(text('b',s.title||'Canto'),text('p',s.body));const button=text('button','Marcar como revisada');button.type='button';button.onclick=async()=>{button.disabled=true;try{await api('/api/admin/suggestions/'+s.id,{method:'PATCH'});await loadSuggestions()}catch(e){error(e);button.disabled=false}};card.append(button);box.append(card)}}catch(e){box.replaceChildren(text('p',e.message,'muted'))}}function showKeyStatus(s){$('keyStatus').textContent='Qwen · '+(s.qwen.configured?s.qwen.hint:'chave não configurada')+' · Gemini reserva · '+(s.primary.configured?s.primary.hint:'não configurada');$('qwenWorkspace').value=s.qwenWorkspace||'';$('qwenRegion').value=s.qwenRegion||'singapore'}
async function loadGeminiKeys(){try{showKeyStatus(await (await api('/api/admin/transcription-keys')).json())}catch(e){$('keyStatus').textContent=e.message}}
async function saveGeminiKeys(data){try{const r=await api('/api/admin/transcription-keys',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});showKeyStatus(await r.json());$('geminiPrimary').value='';$('geminiFallback').value='';$('qwenKey').value=''}catch(e){$('keyStatus').textContent=e.message}}
async function enterAccount(path,data){clear();try{
 const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Não foi possível entrar.');token=result.token;
 me=await (await api('/api/me')).json();$('login').hidden=true;$('workspace').hidden=false;
 window.renderContributions($('contributionSite'),async(path,body)=>(await api(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json());
 $('hello').textContent='Olá, '+me.name;$('admin').hidden=me.role!=='admin';await refresh();if(me.role==='admin'){window.openAdminTabs();loadGeminiKeys();loadSuggestions();loadReviewQueue();}
 }catch(e){token='';error(e)}}
$('loginForm').onsubmit=e=>{e.preventDefault();enterAccount('/api/login',{login:$('loginName').value,password:$('loginPassword').value})};
$('registerForm').onsubmit=e=>{e.preventDefault();enterAccount('/api/register',{name:$('registerName').value,login:$('registerLogin').value,password:$('registerPassword').value})};
$('logout').onclick=()=>{window.closeAdminTabs();token='';me=null;$('contributionSite').replaceChildren();release();$('workspace').hidden=true;$('login').hidden=false;$('songs').replaceChildren();clear()};
$('keyForm').onsubmit=e=>{e.preventDefault();saveGeminiKeys({primaryKey:$('geminiPrimary').value.trim(),fallbackKey:$('geminiFallback').value.trim(),qwenKey:$('qwenKey').value.trim(),qwenWorkspace:$('qwenWorkspace').value.trim(),qwenRegion:$('qwenRegion').value})};
$('clearGemini').onclick=()=>{if(confirm('Remover todas as chaves de transcrição do servidor?'))saveGeminiKeys({clear:true})};

loadAppDownload();
$('refresh').onclick=()=>refresh().catch(error);
$('uploadForm').onsubmit=async e=>{e.preventDefault();clear();const file=$('file').files[0];if(!file)return;
 if(file.size>64*1024*1024){error(Error('Áudio acima de 64 MiB.'));return}
 const rows=[]; // Plain text is kept for reading without inventing timestamps.
 const meta={title:$('title').value,singer:$('singer').value,category:$('category').value,rows,
 notes:$('lyrics').value.slice(0,30000)};
 const bytes=new TextEncoder().encode(JSON.stringify(meta)),prefix=new Uint8Array(4);new DataView(prefix.buffer).setUint32(0,bytes.length);
 const id=crypto.randomUUID().replaceAll('-','');
 try{$('status').textContent='Enviando e preparando o áudio…';
 await api('/api/songs/'+id,{method:'PUT',headers:{'Content-Type':'application/octet-stream','If-None-Match':'*'},body:new Blob([prefix,bytes,file])});
 $('uploadForm').reset();await refresh();
 }catch(e){error(e)}};


let reviewCount=-1;
async function loadReviewQueue(){
 if(!me||me.role!=='admin')return;
 try{
  const {reviews}=await (await api('/api/admin/reviews')).json();
  const tab=[...document.querySelectorAll('.admin-tabs button')].find(b=>b.textContent.startsWith('Revisões'));
  if(tab)tab.textContent='Revisões ('+reviews.length+')';
  if(reviewCount>=0&&reviews.length>reviewCount){const n=text('p','Nova revisão recebida. Abra a aba Revisões.','review-notice');n.setAttribute('role','status');$('status').after(n);setTimeout(()=>n.remove(),10000)}
  reviewCount=reviews.length;
  const box=$('reviewQueue');if(box.querySelector('.song-edit'))return;
  box.replaceChildren();$('reviewStatus').textContent=reviews.length+' revisão(ões) pendente(s).';
  for(const r of reviews){
   const card=text('article','','suggestion-card');card.append(text('h3',r.title),text('p','Recebido em '+new Date(r.created*1000).toLocaleString('pt-BR'),'muted'));
   const audio=document.createElement('audio');audio.controls=true;audio.preload='none';audio.src='/api/songs/'+r.id+'/audio?format=aac';card.append(audio);
   const edit=text('button','Revisar texto e tempos');edit.type='button';edit.onclick=()=>editSong(r,card);
   const approve=text('button','Confirmar revisão');approve.type='button';approve.onclick=async()=>{if(card.querySelector('.song-edit')){error(Error('Salve ou cancele a edição antes de confirmar.'));return}if(!confirm('Confirmar que o texto e os tempos foram conferidos com o áudio?'))return;try{await api('/api/admin/reviews/'+r.id,{method:'PATCH',headers:{'If-Match':String(r.revision)}});await loadReviewQueue()}catch(e){error(e);await loadReviewQueue()}};
   card.append(edit,approve);box.append(card);
  }
 }catch(e){if($('reviewStatus'))$('reviewStatus').textContent=e.message}
}
$('refreshReviews').onclick=loadReviewQueue;
setInterval(loadReviewQueue,30000);
