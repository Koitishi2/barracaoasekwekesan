const root=document.querySelector('#review'),nav=document.querySelector('#reviewNav');
const pages=[['roda','Roda'],['pre','Preceitos'],['exu','Exu'],['elder','Preto Velho'],['pombagira','Pombagira'],['caboclo','Caboclo']];
function show(page){
 nav.innerHTML=pages.map(([id,label])=>'<button data-page="'+id+'" aria-pressed="'+(id===page)+'">'+label+'</button>').join('');
 if(page==='roda'){
 root.innerHTML='<div class="learn-shell"><h1 class="learn-heading">Aprender</h1><p class="learn-intro">Siga a roda de aprendizagem e aprofunde seus conhecimentos.</p><section class="illustrated-wheel"><h2>Roda de aprendizagem</h2><div class="illustrated-wheel-inner"><span class="wheel-drum"></span>'+[['exu','Exu'],['elder','Preto Velho'],['pombagira','Pombagira']].map(([a,t])=>'<button class="wheel-node art-'+a+'" data-select="'+a+'" data-wheel="'+t+'"><span></span>'+t+'</button>').join('')+'</div><p>Escolha uma linha para buscar seus pontos.</p></section></div>';
 }else if(page==='pre'){
 root.innerHTML='<div class="pre-shell"><section class="pre-hero"><div class="pre-book-cover" role="img" aria-label="Os Preceitos do Candomblé"></div><div class="pre-kicker">BIBLIOTECA DA CASA</div><h1>Preceitos</h1><p>Conheça os cuidados e o resguardo após um ebó, no seu ritmo.</p><div class="pre-progress"><b>0 de 10 leituras</b><span>+5 XP por tema</span></div></section><h2>Temas de resguardo</h2></div>';
 }else{
 const name=pages.find(x=>x[0]===page)[1];
 root.innerHTML='<div id="songPlayer" class="player-open"><section class="canto-player illustrated-player" data-scene="'+page+'"><div class="player-scene-art"></div><div class="player-head"><div class="player-brand">Asé Kwe Kesan</div><span class="player-mode">Karaokê vivo</span><h2>'+name+'</h2><span class="eyebrow">'+name+'</span></div><div class="canto-immersive-stage"><span class="canto-stage-label">INTRODUÇÃO</span><div class="canto-stage-lyric">♪</div></div><div class="wave">'+Array.from({length:40},(_,i)=>'<i style="height:'+((i*13)%25+4)+'px"></i>').join('')+'</div><div class="canto-timeline"><span>0:00</span><input type="range" value="0"><span>2:50</span></div><div class="canto-controls"><button>⤨</button><button>◀</button><button class="canto-play">▶</button><button>▶|</button><button>↻</button></div></section></div>';
 }
}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(b?.dataset.page)show(b.dataset.page);if(b?.dataset.select)show(b.dataset.select)});show('roda');
