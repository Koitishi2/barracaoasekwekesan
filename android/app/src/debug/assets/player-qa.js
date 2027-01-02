const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cats=['Exu','Preto Velho','Pombagira','Caboclo'];
const rows=[{start:0,end:10,text:'Exemplo de texto para validar a leitura do karaokê.'},{start:10,end:20,text:'Segunda linha de teste para verificar o realce das palavras.'}];
const queue=cats.map((category,i)=>({id:'qa'+i,title:'Canto de teste · '+category,category,singer:'Prévia',rows}));
let host=document.getElementById('songPlayer');if(!host){host=document.createElement('div');host.id='songPlayer';document.body.append(host)}
function open(i){openCantoPlayer(queue[i],true,queue,queue[i].id);let a=document.getElementById('cantoAudio');a.src='qa-silence.wav';a.load();return a}
const q=id=>document.getElementById(id);
function audit(){
 const controls=[...document.querySelectorAll('#songPlayer button,#songPlayer input,#songPlayer select,#songPlayer summary')].filter(e=>e.getClientRects().length);
 const texts=[...document.querySelectorAll('.player-head h2,.player-brand,.canto-stage-lyric,.canto-stage-label,.canto-stage-context')].filter(e=>e.getClientRects().length);
 const overlaps=[];for(const c of controls)for(const t of texts){let a=c.getBoundingClientRect(),b=t.getBoundingClientRect();if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top&&!c.contains(t)&&!t.contains(c))overlaps.push((c.id||c.tagName)+' / '+t.className)}
 const stage=document.querySelector('.canto-immersive-stage'),lyric=q('cantoStageText');let overflow=false;
 if(stage&&lyric){let a=stage.getBoundingClientRect(),b=lyric.getBoundingClientRect();overflow=b.left<a.left-1||b.right>a.right+1||b.top<a.top-1||b.bottom>a.bottom+1||lyric.scrollWidth>lyric.clientWidth+1}
 return {overlaps,lyricOverflow:overflow,scene:document.querySelector('.illustrated-player')?.dataset.scene,background:getComputedStyle(document.querySelector('.player-scene-art'),'::before').backgroundImage};
}
async function run(){const results=[];try{
 for(let i=0;i<4;i++){let a=open(i);await sleep(400);a.currentTime=3;updateCantoKaraoke(rows,3);results.push(audit());}
 let a=open(0);await sleep(600);
 q('cantoRepeat').click();results.push({repeat:a.loop});
 q('cantoShuffle').click();results.push({shuffle:q('cantoShuffle').classList.contains('active')});q('cantoShuffle').click();
 q('cantoSpeed').value='1.1';q('cantoSpeed').dispatchEvent(new Event('change'));results.push({speed:a.playbackRate});
 q('cantoSeek').value='500';q('cantoSeek').dispatchEvent(new Event('input'));await sleep(250);results.push({seek:a.currentTime});
 q('cantoLyrics').click();results.push({lyricsVisible:!q('cantoLyricsText').hidden});q('cantoLyrics').click();
 for(const sel of ['.save-favorite','.save-practice']){const b=document.querySelector(sel);if(!b){results.push({missing:sel});continue}const before=b.getAttribute('aria-pressed');b.click();results.push({control:sel,toggled:b.getAttribute('aria-pressed')!==before});b.click()}
 const summary=document.querySelector('.practice-panel summary');if(summary){summary.click();results.push({practicePanelOpen:summary.parentElement.open});const bpm=document.querySelector('[data-bpm]');if(bpm){bpm.value='100';bpm.dispatchEvent(new Event('input'));results.push({bpm:bpm.value})}summary.click()}
 const more=document.querySelector('.player-more-trigger');more?.click();results.push({optionsOpen:more?.getAttribute('aria-expanded')});await sleep(150);
 const ab=document.querySelector('.loop-ab');if(ab){ab.click();results.push({abStarted:ab.classList.contains('active')});}
 const hits=[];for(const b of document.querySelectorAll('#songPlayer .player-back,#songPlayer .canto-controls button,#songPlayer .player-save,#cantoLyrics,#cantoSpeed,#cantoSeek,.player-more-trigger,.loop-ab')){if(!b.getClientRects().length)continue;b.scrollIntoView({block:'center',behavior:'instant'});const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);hits.push({id:b.id||b.className,reachable:!!hit&&(b===hit||b.contains(hit))})}results.push({hits});more?.click();
 q('cantoPlay').click();await sleep(500);results.push({playing:!a.paused});q('cantoPlay').click();results.push({paused:a.paused});
 q('cantoNext').click();await sleep(250);results.push({next:document.querySelector('.illustrated-player')?.dataset.scene});q('cantoPrev').click();await sleep(250);results.push({prev:document.querySelector('.illustrated-player')?.dataset.scene});
 q('cantoClose').click();results.push({closed:!host.classList.contains('player-open')});host.querySelector('.player-reopen')?.click();await sleep(200);results.push({reopened:host.classList.contains('player-open')});
 open(1);await sleep(300);updateCantoKaraoke(rows,3);
 }catch(e){results.push({error:String(e),stack:e.stack})}
 console.log('PLAYER_QA_RESULT '+JSON.stringify(results));window.playerQaResults=results;
 const badge=document.createElement('button');badge.textContent='Teste concluído';badge.style='position:fixed;top:2px;right:2px;z-index:999999;background:#f5c65d;color:#281009;border:0;border-radius:5px;font-size:10px;padding:3px';badge.onclick=()=>{badge.remove()};document.body.append(badge);
}
setTimeout(run,1800);
