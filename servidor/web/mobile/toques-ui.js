'use strict';
(() => {
 const ta=['TÁ'],tum=['TUM'];
 const joinParts=parts=>parts.flat();
 const mode=(name,parts)=>({name,parts,beats:joinParts(parts)});
 const rhythms=[
  {title:'Arrebate',group:'Fundamentos',completeParts:[['TÁ','TÁ'],['TUM','TUM']],modes:[mode('Parte 1',[['TÁ','TÁ']]),mode('Parte 2',[['TUM','TUM']])]},
  {title:'Nagô tradicional · 6 notas',group:'Fundamentos',completeParts:[['TÁ','TÁ','TUM'],['TÁ','TUM','TUM']],modes:[mode('Parte 1',[['TÁ','TÁ','TUM']]),mode('Parte 2',[['TÁ','TUM','TUM']])]},
  {title:'Nagô · 7 notas',group:'Fundamentos',completeParts:[['TÁ','TÁ','TUM'],['TÁ','TÁ','TUM','TUM']],modes:[mode('Parte 1',[['TÁ','TÁ','TUM']]),mode('Parte 2',[['TÁ','TÁ','TUM','TUM']])]},
  {title:'Samba Cabula',group:'Variações',completeParts:[['TÁ','TÁ','TUM'],['TÁ','TUM','TUM'],['TÁ','TÁ','TUM','TUM','TUM','TUM']],modes:[mode('Parte 1',[['TÁ','TÁ','TUM']]),mode('Parte 2',[['TÁ','TUM','TUM']]),mode('Parte 3',[['TÁ','TÁ'],['TUM','TUM','TUM','TUM']])]},
  {title:'Congo',group:'Variações',completeParts:[['TUM','TUM','TÁ','TÁ','TUM','TUM'],['TÁ','TÁ','TÁ']],modes:[mode('Base · Parte 1',[['TUM','TUM','TÁ','TÁ','TUM','TUM']]),mode('Parte 2',[['TÁ','TÁ','TÁ']]),
   mode('Variação 1',[['TUM'],['TÁ','TÁ'],['TUM','TUM','TÁ'],['TUM','TUM']]),
   mode('Variação 2',[['TÁ','TÁ'],['TUM','TUM','TUM','TÁ'],['TUM','TUM']]),
   mode('Variação 3',[['TÁ'],['TÁ'],['TUM','TUM'],['TÁ','TÁ','TÁ'],['TUM','TUM']]),
   mode('Variação 4',[['TUM','TUM'],['TÁ','TÁ','TÁ'],['TUM','TUM'],['TÁ','TÁ']]),
   mode('Variação 5',[['TUM','TUM'],['TÁ'],['TÁ','TÁ'],['TUM','TUM'],['TÁ','TÁ','TÁ']]),
   mode('Variação 6',[['TÁ','TÁ'],['TÁ'],['TUM','TUM'],['TÁ','TÁ'],['TUM','TUM','TUM']]),
   mode('Variação 7',[['TÁ','TÁ'],['TÁ'],['TUM','TUM','TUM'],['TÁ'],['TUM','TUM','TUM']]),
   mode('Variação 8',[['TÁ','TÁ'],['TÁ'],['TUM','TUM'],['TÁ','TÁ'],['TÁ'],['TUM','TUM']]),
   mode('Variação 9',[['TUM'],['TÁ','TÁ'],['TUM'],['TÁ'],['TUM','TUM','TUM'],['TÁ','TÁ','TÁ','TÁ']])]},
  {title:'Congo de Ouro',group:'Variações',modes:[mode('Base',[['TUM','TÁ','TÁ'],['TUM','TÁ','TÁ']]),mode('Marcação',[['TUM','TÁ','TÁ'],['TUM','TUM','TÁ','TÁ']]),mode('Ataque',[['TUM','TUM','TÁ','TÁ'],['TUM','TUM','TÁ','TÁ','TÁ'],['TUM','TUM']])]},
  {title:'Ijexá',group:'Fundamentos',modes:[mode('Básico',[['TÁ','TÁ'],['TUM','TÁ']]),mode('Dobrado',[['TÁ','TÁ'],['TUM','TUM'],['TÁ']]),mode('Variação',[['TÁ','TÁ'],['TÁ','TÁ'],['TUM','TUM','TUM'],['TÁ']])]},
  {title:'Barra-vento',group:'Fundamentos',modes:[mode('Frase-base',[['TÁ','TÁ','TÁ'],['TUM','TUM']])]},
  {title:'Defumação de Pai Oxóssi',group:'Pontos de referência',completeParts:[['TÁ','TÁ','TÁ','TUM','TUM'],['TÁ','TÁ','TUM','TUM','TUM']],modes:[mode('Parte 1',[['TÁ','TÁ','TÁ','TUM','TUM']]),mode('Parte 2',[['TÁ','TÁ','TUM','TUM','TUM']])]},
  ...['Sató','Bravum','Adarrum','Quebrado','Mundubi','Huntó','Savalú','Ramunha / Avaninha','Paó'].map(title=>({title,group:title==='Paó'?'Palmas':'Jeje Mahin',modes:[],pending:true})),
  {title:'Exu Tiriri',group:'Aula em vídeo',modes:[],pending:true},
  {title:'Ogunjá',group:'Aula em vídeo',modes:[],pending:true},
  {title:'Ponto Exu Tranca Ruas',group:'Aula em vídeo',modes:[],pending:true}
 ];
 let selected=3,modeIndex=0,filter='Todos',query='',ctx=null,playing=false,stopTimer=null,micActive=false;
 const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function currentMode(){const r=rhythms[selected];if(modeIndex===-1&&r.completeParts)return{name:'Completo',parts:r.completeParts,beats:joinParts(r.completeParts)};return r.modes[modeIndex]||{name:'Padrão pendente',parts:[],beats:[]}}
 function updateSelection(){const r=rhythms[selected],m=currentMode();
  $('toqueSelectedName').textContent=r.title;
  $('toqueSelectedMeta').textContent=r.pending?'Referência listada; sequência aguardando conferência com a aula e a casa.':m.name+' · '+m.beats.length+' batidas'+(m.parts.length>1?' · '+m.parts.length+' frases':'');
  $('toqueModes').innerHTML=r.modes.map((x,i)=>'<button class="pill '+(i===modeIndex?'active':'')+'" data-toque-mode="'+i+'">'+esc(x.name)+'</button>').join('')+(r.completeParts?'<button class="pill '+(modeIndex===-1?'active':'')+'" data-toque-full="1">Completo</button>':'');
  $('toqueModes').querySelectorAll('[data-toque-mode]').forEach(b=>b.onclick=()=>{stopGuide();modeIndex=Number(b.dataset.toqueMode);updateSelection()});
  $('toqueModes').querySelector('[data-toque-full]')?.addEventListener('click',()=>{stopGuide();modeIndex=-1;updateSelection()});
  const parts=m.parts;
  $('toqueBeats').innerHTML=parts.length>1?parts.map((part,i)=>'<div class="toque-beat-group"><small>Frase '+(i+1)+'</small><div>'+part.map(x=>'<span class="toque-beat '+(x==='TUM'?'low':'high')+'">'+esc(x)+'</span>').join('')+'</div></div>').join(''):(m.beats.length?m.beats.map(x=>'<span class="toque-beat '+(x==='TUM'?'low':'high')+'">'+esc(x)+'</span>').join(''):'<p class="note">A sequência deste toque ainda precisa ser transcrita e validada.</p>');
  $('toqueAnimation').classList.toggle('is-playing',playing);
  if(!micActive)$('toqueMicStatus').textContent='Ative o detector e toque no instrumento. O medidor acompanha o volume captado, sem salvar áudio.';
  renderList();
 }
 function renderList(){
  $('toqueList').innerHTML=rhythms.map((x,i)=>({x,i})).filter(({x})=>(filter==='Todos'||x.group===filter)&&norm(x.title+' '+x.group).includes(norm(query))).map(({x,i})=>'<button class="toque-card '+(i===selected?'selected':'')+'" data-toque="'+i+'"><b>'+esc(x.title)+'</b><small>'+esc(x.group)+(x.pending?' · sequência a conferir':'')+'</small></button>').join('')||'<p class="note">Nenhum toque encontrado.</p>';
  $('toqueList').querySelectorAll('[data-toque]').forEach(b=>b.onclick=()=>{stopGuide();selected=Number(b.dataset.toque);modeIndex=0;updateSelection()});
 }
 function stopGuide(){playing=false;if(stopTimer){clearTimeout(stopTimer);stopTimer=null}if(ctx){ctx.close().catch(()=>{});ctx=null}$('toqueGuide')&&($('toqueGuide').textContent=modeIndex===-1?'▶ Ouvir completo':'▶ Ouvir sequência');$('toqueAnimation')?.classList.remove('is-playing')}
 function stopTrainingMic(message='Detector de volume pausado.'){if(window.Recordings)Recordings.stopLevelMonitor();micActive=false;const b=$('toqueMicToggle');if(b)b.textContent='Ativar detector';const label=$('toqueMicStatus');if(label)label.textContent=message;const meter=$('toqueMicLevel');if(meter)meter.value=0}
 function startTrainingMic(){if(micActive){stopTrainingMic();return}if(!window.Recordings){$('toqueMicStatus').textContent='Detector disponível no APK Android.';return}micActive=true;$('toqueMicToggle').textContent='Parar detector';$('toqueMicStatus').textContent='Solicitando acesso ao microfone…';Recordings.startLevelMonitor()}
 window.toqueLevelEvent=e=>{const value=Math.max(0,Math.min(100,Number(e.percent)||0)),meter=$('toqueMicLevel'),label=$('toqueMicStatus');if(meter)meter.value=value;if(label)label.textContent=value<12?'Volume baixo · aproxime ou aumente a força':value>90?'Volume alto · afaste um pouco o aparelho':'Volume captado · '+value+'%'};
 window.toqueStatusEvent=e=>{const label=$('toqueMicStatus');if(label)label.textContent=e.message||'';if(/não foi possível|negada|pare a gravação/i.test(e.message||'')){micActive=false;const b=$('toqueMicToggle');if(b)b.textContent='Ativar detector'}};
 function connectHit(when,beat,master){
  const low=beat==='TUM',body=ctx.createOscillator(),bodyGain=ctx.createGain(),ring=ctx.createOscillator(),ringGain=ctx.createGain();
  body.type='sine';body.frequency.setValueAtTime(low?138:345,when);body.frequency.exponentialRampToValueAtTime(low?72:155,when+.19);
  bodyGain.gain.setValueAtTime(.0001,when);bodyGain.gain.exponentialRampToValueAtTime(low?.62:.72,when+.006);bodyGain.gain.exponentialRampToValueAtTime(.0001,when+(low?.29:.14));
  ring.type='triangle';ring.frequency.setValueAtTime(low?226:760,when);ring.frequency.exponentialRampToValueAtTime(low?125:360,when+.09);
  ringGain.gain.setValueAtTime(.0001,when);ringGain.gain.exponentialRampToValueAtTime(low?.16:.27,when+.004);ringGain.gain.exponentialRampToValueAtTime(.0001,when+(low?.15:.075));
  body.connect(bodyGain).connect(master);ring.connect(ringGain).connect(master);body.start(when);body.stop(when+.31);ring.start(when);ring.stop(when+.16);
  if(!low){const n=ctx.createBufferSource(),buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.025),ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);const filter=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=buffer;filter.type='highpass';filter.frequency.value=1700;g.gain.setValueAtTime(.0001,when);g.gain.exponentialRampToValueAtTime(.10,when+.002);g.gain.exponentialRampToValueAtTime(.0001,when+.035);n.connect(filter).connect(g).connect(master);n.start(when);n.stop(when+.04)}
 }
 async function playGuide(){
  const m=currentMode();if(!m.beats.length){$('toqueMicStatus').textContent='Este padrão ainda precisa ser transcrito e validado com a casa.';return}
  if(playing){stopGuide();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC){$('toqueMicStatus').textContent='Este navegador não oferece áudio de guia.';return}
  try{ctx=new AC();await ctx.resume();playing=true;$('toqueGuide').textContent='■ Parar sequência';$('toqueAnimation').classList.add('is-playing');$('toqueMicStatus').textContent='Guia didático sintético: TÁ mais agudo, TUM mais grave, com pausa entre frases. Confira a cadência da casa.';
   const compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-18;compressor.knee.value=14;compressor.ratio.value=4;compressor.attack.value=.004;compressor.release.value=.16;compressor.connect(ctx.destination);
   const groups=m.parts.length?m.parts:[m.beats],repeats=Number($('toqueRepeat')?.value||1),step=.43,phraseGap=.62,cycleGap=1.05,start=ctx.currentTime+.12;let at=start;
   for(let repeat=0;repeat<repeats;repeat++){for(const group of groups){for(const beat of group){connectHit(at,beat,compressor);at+=step}at+=phraseGap}if(repeat<repeats-1)at+=cycleGap}
   stopTimer=setTimeout(stopGuide,Math.max(400,(at-ctx.currentTime)*1000+150));
  }catch(e){stopGuide();$('toqueMicStatus').textContent='Não foi possível iniciar o áudio de guia.'}
 }
 window.stopToqueGuide=()=>{stopGuide();stopTrainingMic('Detector de volume pausado ao sair da aba Toques.')};
 window.renderToquesTraining=()=>{
  selected=3;modeIndex=0;filter='Todos';query='';micActive=false;
  main.innerHTML='<div class="toques-page"><span class="home-eyebrow">TREINO DE ATABAQUE</span><h1 class="page-title">Toques</h1><p class="note">Ouça cada frase e depois a sequência completa, com espaço entre as partes. As cadências podem variar de uma casa para outra.</p><div class="rec-actions"><button class="rec-btn" id="rhythmReferences">Consultar referências bibliográficas</button></div><section class="toque-training panel"><div class="eyebrow">REFERÊNCIA DE ESTUDO</div><h2 id="toqueSelectedName"></h2><p class="note" id="toqueSelectedMeta"></p><div class="toque-modes" id="toqueModes"></div><div class="toque-animation" id="toqueAnimation" aria-label="Animação 2D de três atabaques"><div class="toque-ring"></div><div class="toque-drum small"><i>LÊ</i></div><div class="toque-drum big"><i>RUM</i></div><div class="toque-drum small"><i>RUMPI</i></div></div><div class="toque-beats" id="toqueBeats"></div><p class="toque-caption">Guia eletrônico de estudo com ataque agudo no TÁ e som grave no TUM. Não substitui uma gravação de atabaque.</p><div class="toque-repeat"><label for="toqueRepeat">Repetir sequência</label><select id="toqueRepeat"><option value="1">1 vez</option><option value="2" selected>2 vezes</option><option value="4">4 vezes</option></select></div><div class="toque-feedback"><b>Treino pelo microfone</b><p id="toqueMicStatus">Ative o detector e toque no instrumento. O medidor acompanha o volume captado, sem salvar áudio.</p><progress id="toqueMicLevel" max="100" value="0" aria-label="Volume captado pelo microfone"></progress><button class="account-link" id="toqueMicToggle" type="button">Ativar detector</button></div><div class="actions"><button class="account-link" id="toqueGuide" type="button">▶ Ouvir sequência</button><a class="link" href="https://universoespirito.wordpress.com/category/toques-de-atabaque-2/" target="_blank" rel="noopener">Abrir aula de referência</a></div></section><div class="toque-library-head"><h2 class="section">Biblioteca de toques</h2><span>'+rhythms.length+' referências</span></div><input class="search" id="toqueSearch" placeholder="Buscar toque pelo nome"><div class="chips toque-filters" id="toqueFilters"></div><div class="toque-list" id="toqueList"></div><p class="note toque-disclaimer">A sequência escrita foi organizada a partir do texto público da referência. O áudio é um guia eletrônico e precisa ser comparado com a execução ensinada e com o fundamento da casa antes de servir como modelo final.</p></div>';
  $('toqueFilters').innerHTML=['Todos','Fundamentos','Variações','Pontos de referência','Aula em vídeo'].map(x=>'<button class="pill '+(x==='Todos'?'active':'')+'" data-toque-filter="'+esc(x)+'">'+esc(x)+'</button>').join('');
  $('toqueFilters').querySelectorAll('[data-toque-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.toqueFilter;$('toqueFilters').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));renderList()});
  $('rhythmReferences').onclick=()=>browse('rhythmReferences');$('toqueSearch').oninput=e=>{query=e.target.value;renderList()};$('toqueGuide').onclick=playGuide;$('toqueMicToggle').onclick=startTrainingMic;updateSelection();
 };
})();
