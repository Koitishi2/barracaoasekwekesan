'use strict';
(() => {
 const chapters=[
  ['vestimenta','Vestimenta','Roupas e apresentação','M8 3l-5 4 3 5 3-2v11h8V10l3 2 3-5-5-4-4 3z',[
   'Use roupas limpas, discretas e adequadas ao resguardo.',
   'Dê preferência às vestimentas indicadas pela liderança, incluindo branco quando solicitado.',
   'Evite roupas, acessórios e adornos que a casa tenha orientado a suspender.',
   'Cuide da higiene pessoal e preserve uma postura respeitosa nos espaços sagrados.']],
  ['alimentacao','Alimentação','Quizilas e cuidados','M2 12h21c-1 6-5 9-10 9S3 18 2 12zm5-3c-3-3 4-4 2-7m5 7c-3-3 4-4 2-7',[
   'Respeite as restrições alimentares determinadas pela liderança religiosa.',
   'Observe as quizilas indicadas para o fundamento realizado.',
   'Evite bebidas alcoólicas durante o período determinado e excessos alimentares.',
   'Mantenha alimentação e hidratação adequadas. Consulte a liderança antes de mudar as restrições.']],
  ['intimidade','Sexualidade e intimidade','Resguardo do corpo','M13 22S3 16 3 9a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 7-10 13-10 13z',[
   'Quando a abstinência fizer parte do fundamento, respeite o período orientado pela liderança.',
   'Isso pode incluir evitar relações sexuais, masturbação e contatos de natureza sexual.',
   'Evite conteúdos e situações buscados para excitação sexual durante o resguardo indicado.',
   'Respeite seus limites e os limites físicos das outras pessoas. Dúvidas podem ser tratadas em particular com a liderança.']],
  ['pensamentos','Pensamentos','Serenidade e atenção','M10 3c-4-1-7 2-7 6-2 3-1 8 3 10 2 3 5 3 7 1V5c0-2-2-3-3-2zm3 2c1-3 5-3 7 0 3 2 3 5 2 7 3 4 1 8-3 9-3 2-6 0-6-2',[
   'Evite alimentar intencionalmente pensamentos de vingança, ódio ou desejo de prejudicar alguém.',
   'Busque equilíbrio, gratidão e respeito diante de conflitos.',
   'Quando houver abstinência orientada, evite estimular deliberadamente situações mentais incompatíveis com ela.',
   'Sonhos, lembranças e pensamentos involuntários não representam, por si só, quebra de preceito.']],
  ['palavras','Palavras','Comunicação respeitosa','M3 4h20v14H11l-5 4v-4H3zm5 5h10m-10 4h7',[
   'Evite falar mal de outras pessoas, espalhar fofocas ou alimentar intrigas.',
   'Não use palavras ofensivas, humilhantes ou agressivas.',
   'Evite mentiras, falsas promessas, ameaças e provocações.',
   'Mantenha discrição sobre fundamentos e procedimentos que a casa orienta preservar.']],
  ['atitudes','Comportamento','Atitudes conscientes','M2 12l6-5 5 3 5-3 6 5-9 9-3 1-10-10zm8 3 4 4m0-8 5 5',[
   'Evite brigas, confrontos e atitudes impulsivas.',
   'Não alimente conflitos familiares, afetivos ou profissionais.',
   'Respeite as pessoas mais velhas e a comunidade religiosa.',
   'Não realize trabalhos espirituais por conta própria nem use elementos do ebó para outros fins sem orientação.']],
  ['ambientes','Ambientes e companhias','Recolhimento','M13 2c-2 6-7 8-7 14a7 7 0 0 0 14 0c0-4-3-7-4-9-1 3-3 4-3 4s1-5 0-9zm-9 21h18',[
   'Quando houver recomendação, evite festas e ambientes de grande agitação.',
   'Evite locais associados a violência, conflitos ou consumo excessivo de álcool e outras substâncias.',
   'Prefira momentos de tranquilidade e companhias que respeitem seu compromisso.',
   'Observe as orientações específicas da casa sobre circulação e recolhimento.']],
  ['higiene','Higiene e corpo','Cuidados pessoais','M13 2C10 8 5 12 5 16a8 8 0 0 0 16 0c0-4-5-8-8-14z',[
   'Observe as orientações recebidas sobre banhos e cuidados corporais.',
   'Não use ervas ou preparações religiosas sem autorização da liderança.',
   'Não retire, descarte ou compartilhe objetos rituais sem orientação.',
   'Mantenha seu ambiente limpo e preserve os cuidados médicos necessários.']],
  ['emocoes','Emoções','Relacionamentos','M13 22s-10-6-10-13a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 7-10 13-10 13zM7 13h4l2-4 3 7 2-3h3',[
   'Evite alimentar ciúmes, disputas e rivalidades.',
   'Respeite as restrições recebidas sobre encontros e relacionamentos.',
   'Evite manipular emocionalmente outras pessoas ou agir por impulso.',
   'Busque equilíbrio e adie decisões importantes quando estiver muito agitado.']],
  ['espiritual','Resguardo espiritual','Fundamento e respeito','M13 2l2 7 8 3-8 3-2 8-3-8-8-3 8-3z',[
   'Respeite os horários e as orientações definidos pela liderança responsável.',
   'Não realize outros trabalhos espirituais no período sem autorização.',
   'Preserve os objetos sagrados e a discrição sobre o ritual.',
   'Mantenha respeito às divindades, entidades, ancestrais e à hierarquia. A duração do resguardo depende da casa e do fundamento.']]
 ];
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icon=i=>'<svg viewBox="0 0 26 26" aria-hidden="true"><path d="'+chapters[i][3]+'"/></svg>';
 const api=(path,body)=>window.contributionApi('/api/learning/preceitos'+path,body);
 const note='<p class="pre-note">As orientações variam conforme a casa e a liderança religiosa. Em caso de dúvida, converse com a pessoa responsável.</p>';
 window.PreceptosScreen=main=>{
  let progress={read:[]},session=null,timer=null,visibleMs=0,lastTick=0,active=-1,busy=false,seenEnd=false,request=0;
  const root=document.createElement('div');root.className='pre-shell';main.replaceChildren(root);
  const stop=()=>{if(timer!==null)clearInterval(timer);timer=null;session=null;visibleMs=0;lastTick=0};
  const connected=()=>root.isConnected;
  const cleanup=()=>{if(!connected()){stop();document.removeEventListener('visibilitychange',visibility);observer.disconnect()}};
  const observer=new MutationObserver(cleanup);observer.observe(document.body,{childList:true,subtree:true});
  const visibility=()=>{lastTick=0};document.addEventListener('visibilitychange',visibility);
  const read=i=>progress.read.includes(chapters[i][0]);
  const meter=()=>'<div class="pre-meter"><span style="width:'+(progress.read.length*10)+'%"></span></div>';
  function list(){
   stop();active=-1;
   root.innerHTML='<section class="pre-hero"><div class="pre-orbit" aria-hidden="true"></div><div class="pre-art pre-illustration" aria-hidden="true"><svg viewBox="0 0 180 140"><g class="pre-light" fill="none" stroke="#f5b76b"><circle cx="90" cy="69" r="58"/><circle cx="90" cy="69" r="48" stroke-dasharray="3 7"/></g><g class="pre-book" stroke="#f5bc77" stroke-width="2" stroke-linejoin="round"><path fill="#6d3454" d="M90 66Q67 47 37 54v45q29-7 53 10 24-17 53-10V54q-30-7-53 12Z"/><path fill="none" d="M90 66v43M45 65q22-2 37 11M45 77q22-2 37 11m16-12q15-13 37-11m-37 23q15-13 37-11"/></g><g class="pre-candle" fill="#f6b86c"><path d="M29 93h9v25h-9zM142 93h9v25h-9z"/><g class="pre-flames"><path d="M33 90q-8-5 1-17 7 12-1 17Z"/><path d="M146 90q-8-5 1-17 7 12-1 17Z"/></g></g></svg></div><div class="pre-kicker">BIBLIOTECA DA CASA</div><h1>Preceitos</h1><p>Conheça os cuidados e o resguardo após um ebó, no seu ritmo.</p><div class="pre-progress"><b>'+progress.read.length+' de 10 leituras</b><span>+5 XP por tema</span></div>'+meter()+'</section><div class="pre-heading"><h2>Temas de resguardo</h2><small>10 temas</small></div><div class="pre-grid">'+chapters.map((c,i)=>'<button style="--pre-i:'+i+'" class="pre-card '+(read(i)?'is-read':'')+'" data-open="'+i+'"><span class="pre-icon">'+icon(i)+'</span><b>'+esc(c[1])+'</b><small>'+(read(i)?'✓ Lido':esc(c[2]))+'</small></button>').join('')+'</div>'+note;
  }
  function tick(){
   if(!connected()){cleanup();return}
   if(!session||active<0)return;
   const end=root.querySelector(".pre-finish");
   if(end){const rect=end.getBoundingClientRect();if(rect.top<window.innerHeight&&rect.bottom>0)seenEnd=true}
   const now=performance.now();
   if(!document.hidden&&lastTick)visibleMs+=Math.min(1000,now-lastTick);
   lastTick=document.hidden?0:now;
   const remaining=Math.max(0,Math.ceil((12000-visibleMs)/1000));
   const b=root.querySelector('[data-finish]'),s=root.querySelector('[data-read-status]'),m=root.querySelector('.pre-read-meter span');
   if(m)m.style.width=Math.min(100,visibleMs/120)+'%';
   if(b){b.disabled=remaining>0||busy||(!seenEnd&&!read(active));b.textContent=remaining?'Leitura em andamento · '+remaining+'s':read(active)?'Continuar para o próximo':!seenEnd?'Role até o fim para concluir':'Concluir leitura e avançar →'}
   if(s&&remaining===0)s.textContent=session.offline?'Você pode avançar. O XP ainda não foi registrado.':read(active)?'Leitura já registrada.':'Leitura disponível para conclusão.';
  }
  async function open(i){
   if(i<0||i>=chapters.length)return;
   stop();active=i;seenEnd=false;const current=++request;const c=chapters[i];
   root.innerHTML='<button class="pre-back" data-back>← Todos os temas</button><section class="pre-reading"><div class="pre-kicker">TEMA '+String(i+1).padStart(2,'0')+' DE 10</div><div class="pre-big-icon">'+icon(i)+'</div><h1>'+esc(c[1])+'</h1><p>'+esc(c[2])+'</p></section><div class="pre-heading"><h2>Orientações</h2></div><div class="pre-points">'+c[4].map((t,j)=>'<article style="--pre-i:'+j+'"><span>'+String(j+1).padStart(2,'0')+'</span><p>'+esc(t)+'</p></article>').join('')+'</div>'+note+(i<9?'<aside class="pre-up-next"><span>PR&Oacute;XIMO TEMA</span><b>'+esc(chapters[i+1][1])+'</b></aside>':'')+'<section class="pre-finish"><div class="pre-read-meter"><span></span></div><p data-read-status role="status">Preparando leitura…</p><button data-finish disabled>Preparando…</button><button class="pre-back" data-back>Voltar aos temas</button></section>';
   window.scrollTo(0,0);
   if(read(i)){session={read:true};visibleMs=12000;tick();return}
   try{
    const r=await api('/start',{chapter:c[0]});
    if(active!==i||current!==request||!connected())return;
    session=r;visibleMs=0;lastTick=0;timer=setInterval(tick,250);tick();
    root.querySelector('[data-read-status]').textContent='Leia com calma. Ao concluir, avance para o próximo tema.';
   }catch(e){if(active!==i||current!==request||!connected())return;
    session={offline:true};visibleMs=0;lastTick=0;timer=setInterval(tick,250);tick();
    root.querySelector('[data-read-status]').textContent='Leitura disponível. O registro de XP precisa do servidor atualizado.';
   }
  }
  async function finish(){
   if(busy||active<0)return;
   if(!session){return open(active)}
   const i=active;if(!session.read&&(visibleMs<12000||!seenEnd))return;
   busy=true;const b=root.querySelector('[data-finish]');b.disabled=true;
   try{
    let xp=0;
    const offline=!!session.offline;
    if(!session.read&&!offline){const r=await api('/complete',{token:session.token,chapter:chapters[i][0]});progress=r;xp=r.xpAwarded}
    if(!connected())return;
    stop();root.innerHTML='<section class="pre-result" role="status"><div class="pre-confetti" aria-hidden="true"><i style="--pre-i:0"></i><i style="--pre-i:1"></i><i style="--pre-i:2"></i><i style="--pre-i:3"></i><i style="--pre-i:4"></i><i style="--pre-i:5"></i><i style="--pre-i:6"></i><i style="--pre-i:7"></i><i style="--pre-i:8"></i><i style="--pre-i:9"></i><i style="--pre-i:10"></i><i style="--pre-i:11"></i></div><div class="pre-big-icon">'+icon(i)+'</div><div class="pre-kicker">LEITURA CONCLUÍDA</div><h1>'+(xp?'Muito bem!':'Tema revisado')+'</h1><p>'+(xp?'+'+xp+' XP adicionados ao perfil.':offline?'Leitura concluída. O XP será disponibilizado quando o servidor estiver atualizado.':'Esta leitura já foi registrada.')+'</p><div class="pre-progress"><b>'+progress.read.length+' de 10 leituras</b></div>'+meter()+(progress.read.length===10?'<p>🏅 Insígnia Guardião dos Preceitos conquistada.</p>':'')+'<button data-next="'+(i+1)+'">'+(i<9?'Ler próximo tema →':'Voltar aos temas')+'</button><button class="pre-back" data-back>Todos os temas</button></section>';
    active=-1;window.scrollTo(0,0);
   }catch(e){const s=root.querySelector('[data-read-status]');if(s)s.textContent=e.message; b.disabled=false;b.textContent='Tentar concluir novamente';}
   finally{busy=false}
  }
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||busy)return;
   if(b.hasAttribute('data-open'))open(Number(b.dataset.open));
   else if(b.hasAttribute('data-back')){list();window.scrollTo(0,0)}
   else if(b.hasAttribute('data-finish'))finish();
   else if(b.hasAttribute('data-next')){const i=Number(b.dataset.next);if(i<10)open(i);else list()}
  });
  list();
  api('').then(r=>{if(connected()){progress=r;if(active===-1)list()}}).catch(()=>{if(connected()){const hero=root.querySelector('.pre-hero');if(hero){const msg=document.createElement('p');msg.className='pre-note';msg.textContent='Progresso indisponível no servidor. Você ainda pode ler os temas.';hero.append(msg)}}});
 };
})();
