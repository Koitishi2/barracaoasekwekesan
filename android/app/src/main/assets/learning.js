'use strict';

// A mesma marca aparece na escuta e no resultado dos exercícios.
const houseLogoUrl=document.currentScript?.src?new URL("logo.png",document.currentScript.src).href:"logo.png";
window.HouseEmblem=()=>'<span class="house-emblem" aria-hidden="true"><svg class="house-emblem-fallback" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="houseGold" x2="0" y2="1"><stop stop-color="#ffe1a0"/><stop offset="1" stop-color="#bd6c27"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="#251222" stroke="#e7ad61" stroke-width="2"/><g fill="none" stroke-linecap="round"><path d="M28 83 Q12 65 21 42 Q26 24 40 27 M72 83 Q88 65 79 42 Q74 24 60 27" stroke="url(#houseGold)" stroke-width="8"/><path d="M40 27l5 3-5 3 M60 27l-5 3 5 3" stroke="#f5c477" stroke-width="3"/><path d="M50 22v61 M44 38q17 5 2 11t4 13" stroke="url(#houseGold)" stroke-width="4"/></g><g fill="#d49242"><ellipse cx="44" cy="84" rx="5" ry="7"/><ellipse cx="56" cy="84" rx="5" ry="7"/></g></svg><svg class="house-serpent-orbit" viewBox="0 0 100 100" aria-hidden="true"><g class="house-serpents"><g fill="none" stroke="#e8a854" stroke-linecap="round"><path d="M50 4 A46 46 0 0 1 94 37" stroke-width="2.8"/><path d="M50 96 A46 46 0 0 1 6 63" stroke-width="2.8"/></g><g fill="#ffca80" stroke="#8d472a" stroke-width=".6"><path d="M91 34 Q97 31 98 39 Q96 44 92 41 L89 38Z"/><path d="M9 66 Q3 69 2 61 Q4 56 8 59 L11 62Z"/></g><g fill="#462235"><circle cx="95" cy="37" r="1"/><circle cx="5" cy="63" r="1"/></g></g></svg><img class="house-emblem-image" src="'+houseLogoUrl+'" alt=""></span>';
document.addEventListener?.('error',e=>{if(e.target?.classList?.contains('house-emblem-image'))e.target.remove()},true);
// Contribution icon: candles and coins.
window.MonthlyIcon=()=>'<svg class="monthly-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V9h5v10M6 6q1-2 2-4 3 3 1 5M13 14V7h4v7m-3-9q1-2 2-3 2 2 1 4"/><ellipse cx="23" cy="18" rx="6" ry="2.7"/><path d="M17 18v8c0 3 12 3 12 0v-8M17 22c0 3 12 3 12 0M4 24h10M4 27h10"/></svg>';
(() => {
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const art='<svg class="learn-art" viewBox="0 0 200 170" aria-hidden="true"><defs><linearGradient id="wood" x2="1" y2="1"><stop stop-color="#ffda83"/><stop offset="1" stop-color="#a45e28"/></linearGradient></defs><g class="ring" fill="none" stroke="#d5ac59" opacity=".55"><circle cx="108" cy="83" r="71"/><circle cx="108" cy="83" r="58"/><path d="M12 84h180M108 4v160M32 25l151 116M32 143 182 24"/></g><g transform="rotate(-12 105 88)"><g class="drum-motion"><path d="M55 46 70 136 Q104 151 140 135 L155 46Z" fill="url(#wood)" stroke="#56371c" stroke-width="3"/><path d="M60 58 80 134 91 62 107 141 124 62 137 132 150 58" fill="none" stroke="#684022" stroke-width="4"/><ellipse cx="105" cy="46" rx="50" ry="17" fill="#f4d49b" stroke="#82522a" stroke-width="5"/><path d="M68 130q37 17 73-1" fill="none" stroke="#6c4024" stroke-width="6"/></g></g></svg>';
 const btn=(label,action,extra='')=>'<button type="button" class="learn-btn" data-act="'+action+'" '+extra+'>'+esc(label)+'</button>';
 const api=(p,b)=>window.contributionApi('/api/learning/'+p,b);
 const queueKey='ase-learning-record-queue-v1';
 function storageKey(){return queueKey+':'+encodeURIComponent(window.CloudSync?.accountName()||'')}
 function queue(){try{return JSON.parse(localStorage.getItem(storageKey())||'[]')}catch(_){return []}}
 let flushing=false;
 async function flush(){if(flushing||!window.CloudSync?.configured())return;flushing=true;
  try{for(const id of queue()){const r=await api('record',{id});localStorage.setItem(storageKey(),JSON.stringify(queue().filter(x=>x!==id)));if(r.xpAwarded){const n=document.createElement('div');n.className='learn-toast';n.setAttribute('role','status');n.textContent='Gravação salva · +'+r.xpAwarded+' XP';document.body.append(n);setTimeout(()=>n.remove(),3500)}}}catch(_){}finally{flushing=false}}
 window.learningRecorded=id=>{if(!/^[a-f0-9]{32}$/.test(id||''))return;const q=queue();if(!q.includes(id))localStorage.setItem(storageKey(),JSON.stringify([...q,id]));flush()};
 window.addEventListener('online',flush);
 const pct=s=>Math.min(100,(s.xp%100));
 let data=null;
 function bind(root,handler){root.onclick=e=>{const b=e.target.closest('[data-act],[data-go]');if(!b||!root.contains(b))return;if(b.dataset.go){go(b.dataset.go);return}handler(b.dataset.act,b)}}
 function summary(s){return '<div class="learn-progress"><div><b>Nível '+s.level+'</b><span>'+s.xp+' XP</span></div><progress max="100" value="'+pct(s)+'"></progress><small>'+ (100-pct(s))+' XP para o próximo nível</small></div>'}
 function cards(badges){return '<div class="learn-badges">'+badges.map(b=>'<article class="learn-badge '+(b.earned?'earned':'locked')+'"><span aria-hidden="true">'+(b.earned?'★':'◇')+'</span><div><b>'+esc(b.title)+'</b><small>'+esc(b.description)+' · '+b.value+'/'+b.target+'</small></div></article>').join('')+'</div>'}
 function error(root,e,retry){root.innerHTML='<section class="learn-card"><h2>Não foi possível carregar</h2><p>'+esc(e.message)+'</p>'+btn('Tentar novamente','retry')+'</section>';bind(root,retry)}
 function shell(main,content){main.innerHTML='<div class="learn-shell">'+content+'</div>';return main.firstElementChild}
 window.learningHome=main=>{
  const root=shell(main,'<section class="illustrated-hero"><div class="illustrated-hero-copy"><div class="learn-kicker">ESCOLA DO BARRAC&Atilde;O</div><h1>Escola do Barrac&atilde;o</h1><p>Estude os fundamentos do Candombl&eacute; e da Umbanda, com respeito e viv&ecirc;ncia de terreiro.</p><button class="learn-primary" data-go="learning">Continuar aprendendo &rarr;</button></div><div class="illustrated-drum" aria-hidden="true"></div></section><div id="learnHomeStats" class="learn-card illustrated-stats"><p>Carregando seu progresso&hellip;</p></div><h2 class="learn-heading">Trilhas de conhecimento</h2><p class="illustrated-subtitle">Aprofunde seus estudos nas linhas da casa.</p><div class="illustrated-cards">'+[['exu','Exu','Caminhos, prote&ccedil;&atilde;o e comunica&ccedil;&atilde;o'],['caboclo','Caboclo','For&ccedil;a da mata e ancestralidade'],['elder','Preto Velho','Sabedoria, acolhimento e conselho']].map(([art,t,d])=>'<button class="illustrated-card art-'+art+'" data-go="learning" data-category="'+t+'"><span class="illustrated-card-art" aria-hidden="true"></span><b>'+t+'</b><small>'+d+'</small><i aria-hidden="true">&rarr;</i></button>').join('')+'</div><div class="learn-grid illustrated-shortcuts">'+[['recordings','&#9679;','Gravar','Registrar e compartilhar'],['more','&#9776;','Mais recursos','Acervo, calend&aacute;rio e ajustes'],['contributions',window.MonthlyIcon(),'Mensalidade','Acompanhar contribui&ccedil;&otilde;es']].map(([p,i,t,d])=>'<button class="learn-tile" data-go="'+p+'"><span>'+i+'</span><b>'+t+'</b><small>'+d+'</small></button>').join('')+'</div>');
  root.addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(b)window.pendingLearnCategory=b.dataset.category},true);
  bind(root,()=>{});
  flush().then(()=>api('home')).then(d=>{data=d;const box=root.querySelector('#learnHomeStats');if(box)box.innerHTML='<div class="learn-kicker">MEU PERCURSO</div><h2>Fundamentos do Axé</h2>'+summary(d.stats)+'<p>'+d.stats.learned+' pontos aprendidos · '+d.stats.weekly+' nesta semana · '+d.stats.weeklyListens+' escutas nesta semana</p>'}).catch(()=>{const box=root.querySelector('#learnHomeStats');if(box)box.innerHTML='<p>Entre na conta para acompanhar seu progresso.</p>'});
 };
 window.learningMore=main=>{
  const root=shell(main,'<h1 class="learn-heading">Mais recursos</h1><div class="learn-grid">'+[['calendar','▦','Calendário','Agenda da casa'],['library','▤','Acervo','Textos e estudos'],['contributions',window.MonthlyIcon(),'Mensalidade','Contribuições e gestão'],['updates','↓','Atualizações','Versão do aplicativo'],['learning','★','Aprendizagem','Trilhas e conquistas']].map(([p,i,t,d])=>'<button class="learn-tile" data-go="'+p+'"><span>'+i+'</span><b>'+t+'</b><small>'+d+'</small></button>').join('')+'</div>');bind(root,()=>{});
 };
 window.learningScreen=main=>{
  const root=shell(main,'<p role="status">Carregando aprendizagem…</p>');
  async function load(tab='Trilha'){const key='ase-learning-cache-v1:'+encodeURIComponent(window.CloudSync?.accountName()||'');
   try{await flush();const d=await api('home?refresh='+Date.now());if(!root.isConnected)return;data=d;
    try{localStorage.setItem(key,JSON.stringify(d))}catch(_){}render(tab)
   }catch(e){if(!root.isConnected)return;try{const cached=JSON.parse(localStorage.getItem(key)||'null');if(!cached?.songs)throw e;data=cached;render(tab);const notice=document.createElement('p');notice.className='learn-sync';notice.textContent='Modo offline · apenas arquivos já baixados. XP e exercícios exigem conexão.';root.prepend(notice)}catch(_){error(root,e,()=>load())}}}
  function render(tab){
   const tabs=['Trilha','Playlist','Offline','Conquistas','Ranking','Perfil',...(data.role==='admin'?['Gestão']:[])];
   root.innerHTML='<div class="learn-kicker">ESCOLA DO BARRACÃO</div><h1 class="learn-heading">Aprender</h1><p class="learn-intro">Siga a roda de aprendizagem e aprofunde seus conhecimentos.</p><div class="learn-tabs">'+tabs.map(t=>btn(t,'tab','data-tab="'+esc(t)+'" aria-pressed="'+(t===tab)+'"')).join('')+'</div><div class="learn-sync" role="status">Catálogo consultado agora · '+data.songs.length+' pontos <button class="learn-btn" data-act="refresh">↻ Atualizar</button></div><div id="learnContent"></div>';
   const c=root.querySelector('#learnContent');
   if(tab==='Trilha'){
    const songCard=s=>'<article class="learn-step"><span class="learn-number">'+(s.progress?'✓':'♪')+'</span><div><b>'+esc(s.title)+'</b><small>'+esc(s.reason||s.singer)+(s.progress?' · Revisão em '+esc(s.progress.due):' · Novo')+'</small></div>'+btn(s.progress?'Revisar':'Estudar','study','data-id="'+esc(s.id)+'"')+'</article>';
    c.innerHTML='<section class="learn-card learn-recommend"><div class="learn-kicker">PARA VOCÊ</div><h2>Seu próximo estudo</h2>'+((data.recommendations||[]).map(songCard).join('')||'<p>Explore um novo ponto na trilha.</p>')+'</section><section class="learn-card"><div class="learn-kicker">CATÁLOGO DO SERVIDOR</div><h2>Novidades e todos os pontos</h2><label>Buscar ponto<input type="search" data-catalog-search placeholder="Nome ou grupo"></label><div data-catalog-results></div></section><section class="learn-card">'+summary(data.stats)+'<p>Escolha um grupo para estudar seus pontos. Cada ponto aprendido vale 20 XP.</p></section><h2 class="learn-heading">Grupos de aprendizagem</h2><div class="learn-groups">'+(data.groups||[]).map(g=>'<section class="learn-card"><h2>'+esc(g.name)+'</h2>'+g.songs.map(songCard).join('')+Array.from({length:2-g.songs.length},()=>'<p class="learn-coming">Em breve · próximo ponto</p>').join('')+((g.more||[]).length?'<details class="learn-more"><summary>Mais pontos ('+g.more.length+')</summary>'+g.more.map(songCard).join('')+'</details>':'')+'</section>').join('')+'</div>';
    c.insertAdjacentHTML('afterbegin','<section class="illustrated-wheel"><h2>Roda de aprendizagem</h2><div class="illustrated-wheel-inner"><span class="wheel-drum" aria-hidden="true"></span>'+[['exu','Exu'],['caboclo','Caboclo'],['elder','Preto Velho']].map(([art,t])=>'<button type="button" class="wheel-node art-'+art+'" data-wheel="'+t+'"><span aria-hidden="true"></span>'+t+'</button>').join('')+'</div><p>Escolha uma linha para buscar seus pontos.</p></section>');
    const search=c.querySelector('[data-catalog-search]'),results=c.querySelector('[data-catalog-results]');
    const show=()=>{const q=search.value.trim().toLocaleLowerCase('pt-BR');const matches=data.songs.filter(s=>(s.title+' '+s.category).toLocaleLowerCase('pt-BR').includes(q));
     results.innerHTML=(q?matches:matches.slice(0,8)).map(songCard).join('')||'<p>Nenhum ponto encontrado.</p>';
     if(!q&&matches.length>8)results.insertAdjacentHTML('beforeend','<p>Use a busca para encontrar os outros '+(matches.length-8)+' pontos.</p>')};
    c.querySelectorAll('[data-wheel]').forEach(b=>b.onclick=()=>{search.value=b.dataset.wheel;show();search.scrollIntoView({block:'center',behavior:'smooth'})});
    search.oninput=show;if(window.pendingLearnCategory){search.value=window.pendingLearnCategory;window.pendingLearnCategory=''}show();
    const wheel=c.querySelector('.illustrated-wheel');if(wheel)root.insertBefore(wheel,root.querySelector('.learn-tabs'));
   }else if(tab==='Playlist'){renderPlaylist(c)}
   else if(tab==='Offline'){c.innerHTML='<section class="learn-card"><h2>Ouvir sem internet</h2><p>Confira os arquivos guardados neste dispositivo. A verificação lê os dados locais.</p><button class="learn-primary" data-offline-check>Verificar arquivos</button> <button class="learn-btn" data-offline-sync>Sincronizar e baixar</button><div data-offline-results role="status"></div></section>';
    const out=c.querySelector('[data-offline-results]');
    c.querySelector('[data-offline-sync]').onclick=()=>{out.textContent='Sincronização iniciada. Confira novamente ao terminar.';window.CloudSync?.sync()};
    c.querySelector('[data-offline-check]').onclick=async e=>{e.currentTarget.disabled=true;out.textContent='Verificando…';let good=0;const bad=[];
     for(const song of data.songs){try{const r=await window.CloudSync?.offlineCheck?.(song.id);if(r===true||r==='true')good++;else bad.push(song.title)}catch(_){bad.push(song.title)}}
     if(out.isConnected){out.textContent=good+' arquivo(s) disponível(is). '+(bad.length?'Ausentes ou inválidos: '+bad.join(', ')+'.':'Todos os arquivos conferidos.');e.target.disabled=false}
    };
   }
   else if(tab==='Conquistas')c.innerHTML='<section class="learn-card"><h2>Suas conquistas</h2><p>Cada escuta completa validada vale 2 XP. As insígnias marcam 10, 50 e 100 escutas do mesmo ponto. Aprender vale 20 XP, salvar uma gravação vale 15 XP e compartilhar vale 5 XP. Até 3 gravações e 3 compartilhamentos pontuam por dia. Revisões valem 5 XP quando estiverem previstas.</p>'+cards(data.stats.badges)+'<h2>Escutas por ponto</h2>'+((data.stats.listenedSongs||[]).map(s=>'<article class="learn-step"><span class="learn-number">'+(s.count>=10?'★':'♪')+'</span><div><b>'+esc(s.title)+'</b><small>'+s.count+' escutas completas · '+(s.count>=100?'Insígnia 100':s.count>=50?'Insígnia 50 · próxima 100':s.count>=10?'Insígnia 10 · próxima 50':'Próxima insígnia 10')+'</small></div></article>').join('')||'<p>Nenhuma escuta completa ainda.</p>')+'<button class="learn-primary" data-go="recordings">Gravar um ponto</button></section>';
   else if(tab==='Ranking')c.innerHTML='<section class="learn-card"><h2>Participação da semana</h2><p>Semana iniciada em '+esc(data.week)+'. Classificação por XP da semana, com pontos aprendidos e escutas completas.</p>'+(data.ranking.map((r,i)=>'<article class="learn-step"><span class="learn-number">'+(i+1)+'</span><div><b>'+esc(r.name)+'</b><small>'+r.weekly+' aprendidos · '+r.weeklyListens+' escutas · '+r.weeklyXp+' XP · Nível '+r.level+'</small></div>'+btn('Perfil','profile','data-id="'+esc(r.id)+'"')+'</article>').join('')||'<p>Ainda não há pontos aprendidos nesta semana.</p>')+'</section>';
   else if(tab==='Perfil'){
    const st=data.stats,days=Array.isArray(st.weeklyDays)?st.weeklyDays:[],peak=Math.max(1,...days.map(d=>Number(d.xp)||0));
    const chart=days.length===7?'<div class="profile-chart" role="img" aria-label="XP diário da semana">'+days.map((d,i)=>'<div><span style="--bar:'+Math.max(0,Math.min(100,100*Number(d.xp)/peak))+'%" title="'+esc(d.day)+' · '+Number(d.xp)+' XP"></span><small>'+['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][i]+'</small></div>').join('')+'</div>':'<p>Detalhes diários indisponíveis.</p>';
    c.innerHTML='<section class="learn-card illustrated-profile"><div class="learn-kicker">APRENDIZADO · MEMÓRIA · AXÉ</div><h2>Meu perfil</h2><p class="profile-caption">Conquistas em movimento</p><div class="profile-art" aria-hidden="true"></div>'+cards((st.badges||[]).filter(b=>b.earned))+'<div class="profile-metrics"><div><small>Seu progresso</small><strong>'+st.xp+' XP</strong>'+summary(st)+'</div><div><small>XP da semana</small><strong>+'+(st.weeklyXp||0)+' XP</strong>'+chart+'</div></div><p class="profile-encourage">Continue aprendendo! Cada escuta e prática fortalece seu caminho.</p></section>';
   }
   else if(tab==='Gestão'){c.innerHTML='<p>Carregando gestão…</p>';api('admin').then(a=>{if(!c.isConnected)return;c.innerHTML='<section class="learn-card"><h2>Gestão de conquistas</h2>'+cards(a.rules.map(b=>({...b,earned:false,value:0})))+(!window.ContributionsBridge?'<p><a class="learn-btn" href="/gestao/">Abrir painel completo do servidor</a></p>':'')+'</section><section class="learn-card"><h2>Aprendizes</h2>'+a.people.map(p=>'<article class="learn-step"><div><b>'+esc(p.name)+'</b><small>'+p.stats.learned+' aprendidos · '+p.stats.xp+' XP</small></div>'+btn('Perfil','profile','data-id="'+esc(p.id)+'"')+'</article>').join('')+'</section>'}).catch(e=>{c.textContent=e.message})}
  }
  async function renderPlaylist(c){
   c.innerHTML='<p role="status">Carregando playlists…</p>';
   const songs=Array.isArray(data?.songs)?data.songs:[];
   const byId=new Map(songs.filter(s=>s&&typeof s.id==='string').map(s=>[s.id,s]));
   let lists=[],draft=null,query='',legacy=false;
   const normalizeSongs=xs=>{if(!Array.isArray(xs))throw Error('A lista de músicas recebida é inválida. Atualize e tente novamente.');return xs.map(s=>typeof s==='string'?byId.get(s)||{id:s,title:'Ponto indisponível',category:''}:s).filter(s=>s&&typeof s.id==='string')};
   async function load(){
    try{
     let r;
     try{r=await api('playlists')}catch(original){try{r=await api('playlist')}catch(_){throw original}}
     if(!c.isConnected)return;
     if(Array.isArray(r?.playlists)){
      legacy=false;lists=r.playlists.map(l=>{if(!l||typeof l.name!=='string')throw Error('Resposta de playlists inválida.');return {...l,songs:normalizeSongs(l.songs)}})
     }else if(Array.isArray(r?.songs)){
      legacy=true;const old=normalizeSongs(r.songs);lists=old.length?[{id:'legacy',name:'Minha playlist',songs:old}]:[]
     }else throw Error('O servidor não retornou as playlists. Atualize o servidor e tente novamente.');
     draft=null;overview()
    }
    catch(e){if(c.isConnected){c.innerHTML='<p role="alert">'+esc(e.message)+'</p><button data-retry>Tentar novamente</button>'}}
   }
   function overview(){
    c.innerHTML='<section class="learn-card playlist-panel"><div class="learn-kicker">REPRODUÇÃO CONTÍNUA</div><h2>Minhas playlists</h2><p>'+(legacy?'Servidor em modo de playlist única.':'Crie listas e escolha a ordem dos pontos.')+'</p><button class="learn-primary" data-create>＋ Criar uma playlist</button><div class="playlist-list">'+(lists.map((l,i)=>'<article class="learn-step"><span class="learn-number">♪</span><div><b>'+esc(l.name)+'</b><small>'+l.songs.length+' música(s)</small></div><div class="playlist-tools"><button data-play="'+i+'">▶ Ouvir</button><button data-edit="'+i+'">Editar</button></div></article>').join('')||'<p>Você ainda não criou uma playlist.</p>')+'</div><p data-list-status role="status"></p></section>';
   }
   function editor(){
    c.innerHTML='<section class="learn-card playlist-panel"><div class="learn-kicker">PLAYLIST</div><h2>'+(draft.id?'Editar playlist':'Criar uma playlist')+'</h2><label>Nome da playlist<input data-name maxlength="80" placeholder="Ex.: Pontos de estudo"></label><h3>Ordem de reprodução</h3><div data-order></div><label>Buscar e adicionar pontos<input type="search" data-list-search placeholder="Nome ou grupo"></label><div data-list-results></div><div class="learn-actions"><button class="learn-primary" data-save>Salvar playlist</button><button class="learn-btn" data-cancel>Voltar</button>'+(draft.id?'<button class="learn-btn" data-delete>Excluir playlist</button>':'')+'</div><p data-list-status role="status"></p></section>';
    c.querySelector('[data-name]').value=draft.name;if(legacy){c.querySelector('[data-name]').value='Minha playlist';draft.name='Minha playlist';c.querySelector('[data-name]').disabled=true;}
    c.querySelector('[data-name]').oninput=e=>{draft.name=e.target.value};
    c.querySelector('[data-list-search]').value=query;
    c.querySelector('[data-list-search]').oninput=e=>{query=e.target.value;results()};
    order();results();
   }
   function order(){
    const box=c.querySelector('[data-order]');if(!box)return;
    box.innerHTML=draft.ids.map((id,i)=>{const s=byId.get(id);if(!s)return '';return '<article class="learn-step"><span class="learn-number">'+(i+1)+'</span><div><b>'+esc(s.title)+'</b><small>'+esc(s.category)+'</small></div><div class="playlist-tools"><button data-move="'+i+'" data-dir="-1" '+(i===0?'disabled':'')+' aria-label="Mover para cima">↑</button><button data-move="'+i+'" data-dir="1" '+(i===draft.ids.length-1?'disabled':'')+' aria-label="Mover para baixo">↓</button><button data-remove="'+i+'" aria-label="Remover">×</button></div></article>'}).join('')||'<p>Nenhuma música selecionada.</p>';
   }
   function results(){
    const box=c.querySelector('[data-list-results]');if(!box)return;
    const matches=songs.filter(s=>s&&typeof s.id==='string'&&!draft.ids.includes(s.id)&&(s.title+' '+s.category).toLowerCase().includes(query.toLowerCase()));
    box.innerHTML=matches.map(s=>'<button class="learn-btn playlist-add" data-add="'+esc(s.id)+'">＋ '+esc(s.title)+' · '+esc(s.category)+'</button>').join('')||'<p>Nenhum ponto encontrado.</p>';
   }
   function play(list){
    if(!list.length)return;
    root.innerHTML='<div class="learn-kicker">PLAYLIST</div><section class="learn-card learn-listen"><h1 data-study-title>'+esc(list[0].title)+'</h1><div id="songPlayer"></div><div class="learn-actions">'+btn('Voltar às playlists','playlist-back')+'</div></section>';
    window.learningSongChanged=s=>{const title=root.querySelector('[data-study-title]');if(title)title.textContent=s.title};
    window.openLearningPlayer?.(list[0],list,{continuous:true});root.querySelector('#cantoPlay')?.click();
   }
   let busy=false;
   c.onclick=async e=>{
    const b=e.target.closest('button');if(!b||busy)return;
    const has=k=>b.hasAttribute('data-'+k);
    if(has('retry'))return load();
    if(has('create')){draft={id:'',name:'',ids:[]};query='';return editor()}
    if(has('edit')){const l=lists[Number(b.dataset.edit)];draft={id:l.id,name:l.name,ids:l.songs.map(s=>s.id)};query='';return editor()}
    if(has('play'))return play(lists[Number(b.dataset.play)].songs);
    if(has('cancel')){draft=null;return overview()}
    if(has('add')){if(draft.ids.length>=100)return;draft.ids.push(b.dataset.add);order();return results()}
    if(has('remove')){draft.ids.splice(Number(b.dataset.remove),1);order();return results()}
    if(has('move')){const i=Number(b.dataset.move),j=i+Number(b.dataset.dir);if(j>=0&&j<draft.ids.length){[draft.ids[i],draft.ids[j]]=[draft.ids[j],draft.ids[i]];order()}return}
    if(has('save')||has('delete')){
     const deleting=has('delete');if(deleting&&!confirm('Excluir esta playlist?'))return;
     const status=c.querySelector('[data-list-status]');
     if(!deleting&&(!draft.name.trim()||!draft.ids.length)){status.textContent='Informe um nome e selecione pelo menos uma música.';return}
     busy=true;status.textContent='Salvando…';
     try{if(legacy)await api('playlist',{ids:deleting?[]:draft.ids});else await api('playlists',{...draft,action:deleting?'delete':'save'});await load()}
     catch(err){status.textContent=err.message}finally{busy=false}
    }
   };
   await load();
  }
  async function study(id){const s=data.songs.find(x=>x.id===id);if(!s)return;
   root.innerHTML='<div class="learn-kicker">ESTUDO DO PONTO</div><section class="learn-card learn-listen"><h1 data-study-title>'+esc(s.title)+'</h1><p>Acompanhe a letra durante a escuta e depois pratique no exercício.</p><div id="songPlayer"></div><div class="learn-actions">'+btn('Voltar à trilha','back')+btn('Iniciar exercício','start','data-id="'+esc(id)+'"')+'</div><p id="learnMsg" role="status"></p></section>';
   window.learningSongChanged=selected=>{
    const title=root.querySelector('[data-study-title]');if(!title||!selected)return;
    title.textContent=selected.title;const startButton=root.querySelector('[data-act="start"]');
    if(startButton)startButton.dataset.id=selected.id;
   };
   window.openLearningPlayer?.(s,[s,...data.songs.filter(x=>x.id!==s.id)]);

  }
  async function start(id){
   const msg=root.querySelector('#learnMsg');if(msg)msg.textContent='Preparando exercício…';
   try{
    const q=await api('start',{songId:id});if(!root.isConnected)return;
    root.querySelectorAll('audio').forEach(a=>a.pause());
    root.innerHTML='<div class="learn-kicker">EXERCÍCIO</div><section class="learn-card learn-listen learn-quiz-screen"><h1>Reconheça o ponto</h1><p>Use o player para ouvir e acompanhar a letra enquanto pratica.</p><div id="songPlayer"></div><form id="learnQuiz"><div class="learn-kicker">PERGUNTAS</div>'+q.questions.map((v,i)=>'<fieldset><legend>'+(i+1)+'. '+esc(v.prompt)+'</legend>'+v.options.map((o,j)=>'<label class="learn-option"><input required type="radio" name="q'+i+'" value="'+j+'"><span>'+esc(o)+'</span></label>').join('')+'</fieldset>').join('')+'<button class="learn-primary" type="submit">Concluir etapa</button></form>'+btn('Voltar à trilha','back')+'<p id="learnMsg" role="status"></p></section>';
    const song=data.songs.find(s=>s.id===id);
    if(song)window.openLearningPlayer?.(song,[song]);
    root.querySelector('#learnQuiz').onsubmit=async e=>{
     e.preventDefault();const form=e.currentTarget,button=form.querySelector('[type=submit]'),status=root.querySelector('#learnMsg');button.disabled=true;
     try{
      const answers=q.questions.map((_,i)=>Number(new FormData(form).get('q'+i)));
      const r=await api('complete',{token:q.token,answers});if(!root.isConnected)return;
      const won=r.correct===r.total;
      root.querySelectorAll('audio').forEach(a=>a.pause());
      root.innerHTML='<section class="learn-card learn-result '+(won?'success':'retry')+'" role="status" tabindex="-1"><div class="learn-result-icon '+(won?'has-house-emblem':'')+'" aria-hidden="true">'+(won?window.HouseEmblem():'↻')+'</div><div class="learn-kicker">RESULTADO DA ETAPA</div><h1>'+(won?'Muito bem!':'Vamos praticar mais')+'</h1><p>Você acertou '+r.correct+' de '+r.total+' perguntas.</p><div class="learn-result-xp">'+(r.xp>0?'+'+r.xp+' XP':'0 XP')+'</div><p>'+(won?(r.xp>0?'Pontuação adicionada ao seu perfil.':'Etapa concluída. Nenhum XP adicional nesta revisão.'):'Ouça o ponto novamente e tente outra vez.')+'</p><div class="learn-actions">'+(!won?btn('Tentar novamente','study','data-id="'+esc(id)+'"'):'')+btn('Voltar à trilha','back')+'</div></section>';
      const result=root.querySelector('.learn-result');result.focus({preventScroll:true});result.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});
     }
     catch(err){status.textContent=err.message;button.disabled=false}
    };
   }catch(e){if(msg)msg.textContent=e.message}
  }
  bind(root,async(act,b)=>{
   if(act==='refresh'){root.innerHTML='<p role="status">Consultando o servidor…</p>';return load('Trilha')}
   if(act==='tab')render(b.dataset.tab);
   if(act==='playlist-back')load('Playlist');
   if(act==='back'){root.querySelectorAll('audio').forEach(a=>a.pause());load();}
   if(act==='study')study(b.dataset.id);
   if(act==='start')start(b.dataset.id);
   if(act==='profile'){try{const p=await api('profile?id='+encodeURIComponent(b.dataset.id));root.innerHTML='<section class="learn-card"><div class="learn-kicker">PERFIL DE APRENDIZ</div><h1>'+esc(p.name)+'</h1><p>Nível '+p.level+' · '+p.weekly+' aprendidos · '+p.weeklyListens+' escutas · '+p.weeklyXp+' XP nesta semana</p>'+cards(p.badges)+btn('Voltar','back')+'</section>'}catch(e){error(root,e,()=>load())}}
  });load();
 };
})();

/* Listening is independent of the learning exercises. XP is verified by the server. */
window.LessonListening={attach(player,songId,queueOptions={}){
 if(!player||!songId)return;
 let token=null, chain=Promise.resolve(), seeking=false, ending=false, lastTick=0, finishing=false, presented=false, completion=null;
 const api=(path,body)=>window.contributionApi('/api/learning/listen/'+path,body);
 const enqueue=fn=>{chain=chain.then(fn).catch(()=>{token=null})};
 const ready=()=>Boolean(window.contributionApi && window.CloudSync?.configured() && queueOptions.track!==false);
 const start=()=>{if(!ready())return;enqueue(async()=>{if(!token){const r=await api('start',{songId});token=r.token;ending=false}})};
 const tick=(options={})=>{
  if(!ready()||!Number.isFinite(player.currentTime))return;
  const position=player.currentTime, playing=!player.paused, payload={position,playing,...options};
  enqueue(async()=>{
   if(!token)return;
   const r=await api('tick',{token,...payload});
   if(r.completed){token=null;ending=true;completion=r}
  });
 };
 const finish=()=>{
  if(finishing||presented)return;
  finishing=true;ending=true;
  tick({ended:true,playing:false});
  chain.then(()=>{
   if(presented||player.isConnected===false)return;
   presented=true;
   const r=completion, awarded=Boolean(r?.completed&&!r.duplicate&&r.xp>0);
   if(queueOptions.continuous?.()&&queueOptions.hasNext?.()){
    if(awarded){
     const notice=document.createElement('div');notice.className='learn-toast';notice.setAttribute('role','status');notice.textContent='Escuta concluída · +'+r.xp+' XP';document.body.append(notice);setTimeout(()=>notice.remove(),2800);
    }
    queueOptions.next?.(true);return;
   }
   window.ListenCelebration?.show({player,...queueOptions,xp:awarded?r.xp:0,count:r?.songCount??null,verified:awarded,duplicate:Boolean(r?.duplicate)});
  });
 };
 const reset=()=>{token=null;ending=false;finishing=false;presented=false;completion=null};
 player.addEventListener('playing',()=>{if(presented&&player.currentTime<2)reset();start();lastTick=Date.now();tick({seek:true})});
 player.addEventListener('pause',()=>{if(!player.ended)tick()});
 player.addEventListener('seeking',()=>{seeking=true});
 player.addEventListener('seeked',()=>{seeking=false;if(presented&&player.currentTime<2&&!player.paused)reset();if(!ending)tick({seek:true})});
 player.addEventListener('ended',finish);
 player.addEventListener('timeupdate',()=>{
  if(seeking||player.paused)return;
  if(player.loop&&Number.isFinite(player.duration)&&player.currentTime>=player.duration-.3){finish();return}
  if(Date.now()-lastTick>=8000){lastTick=Date.now();tick()}
 });
}};

window.ListenCelebration={show({xp=0,count=null,verified=xp>0,duplicate=false,player,next,hasNext,nextTitle,nextInfo}){
 const previous=document.getElementById('listenCelebration');previous?.remove();
 const dialog=document.createElement('dialog');dialog.id='listenCelebration';dialog.className='listen-celebration';
 dialog.setAttribute('aria-labelledby','listenCelebrationTitle');
 const canNext=typeof next==='function'&&Boolean(hasNext?.());
 dialog.innerHTML='<div class="listen-celebration-sparks" aria-hidden="true">'+Array.from({length:16},(_,i)=>'<i style="--i:'+i+'"></i>').join('')+'</div>'+
 '<div class="listen-medallion" aria-hidden="true"><span class="listen-orbit"></span>'+window.HouseEmblem()+'<span class="listen-shine"></span></div><div class="listen-kicker">ESCUTA CONCLUÍDA</div>'+
 '<h2 id="listenCelebrationTitle">Parabéns!</h2>'+
 (verified?'<div class="listen-xp">+'+Number(xp)+' XP</div><p>Você ganhou '+Number(xp)+' pontos de experiência por ouvir o canto completo.</p>':
 '<p>'+(duplicate?'Esta escuta já foi registrada.':'Reprodução concluída. A pontuação desta escuta não foi confirmada.')+'</p>')+
 (count!==null?'<p class="listen-count">'+Number(count)+' escuta(s) deste ponto</p>':'')+
 (canNext?'<p class="listen-question">A próxima música é</p><p class="listen-next-title" data-next-title></p><p class="listen-next-info" data-next-info></p><p>Deseja ouvir?</p><label class="listen-auto"><input type="checkbox"> Ouvir próximas músicas em sequência</label>':'')+
 '<div class="listen-actions">'+(canNext?'<button type="button" data-next>Ouvir próxima música →</button><button type="button" data-all>▶ Ouvir todas em sequência</button>':'')+
 '<button type="button" data-close>Voltar ao player</button></div>';
 const title=dialog.querySelector('[data-next-title]');
 if(title)title.textContent=String(nextTitle?.()||'Próximo ponto');
 const info=dialog.querySelector('[data-next-info]'),song=nextInfo?.();
 if(info&&song)info.textContent=[song.category,song.singer].filter(Boolean).join(' · ');
 document.body.append(dialog);
 let timer=null,remaining=4;
 const check=dialog.querySelector('input'),advance=dialog.querySelector('[data-next]');
 const label=advance?.textContent||'';
 const stop=()=>{if(timer!==null){clearInterval(timer);timer=null}if(advance)advance.textContent=label;remaining=4};
 const close=()=>{stop();if(dialog.open)dialog.close();dialog.remove()};
 const go=(continuous=false)=>{close();next?.(continuous)};
 const schedule=()=>{stop();if(!check?.checked)return;
  advance.textContent=label+' ('+remaining+'s)';
  timer=setInterval(()=>{remaining--;if(remaining<=0){stop();go(true)}else advance.textContent=label+' ('+remaining+'s)'},1000);
 };
 if(check){
  try{check.checked=localStorage.getItem('ase-listen-auto-next')==='1'}catch(_){}
  check.onchange=()=>{try{localStorage.setItem('ase-listen-auto-next',check.checked?'1':'0')}catch(_){}schedule()};
 }
 if(advance)advance.onclick=()=>go(false);
 const all=dialog.querySelector('[data-all]');if(all)all.onclick=()=>go(true);
 dialog.querySelector('[data-close]').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
 schedule();
}};
