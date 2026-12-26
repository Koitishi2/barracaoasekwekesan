'use strict';
(() => {
 const screen=document.getElementById('intro'), video=document.getElementById('introVideo');
 const replay=document.getElementById('playIntro');
 let finished=false;
 function finish(){
  if(finished)return;
  finished=true;
  video.pause();
  screen.hidden=true;
 }
 function start(){
  if(finished)return;
  replay.hidden=true;
  const attempt=video.play();
  if(attempt&&attempt.catch)attempt.catch(()=>{if(!finished)replay.hidden=false});
 }
 document.getElementById('skipIntro').addEventListener('click',()=>{try{localStorage.setItem('ak:skip-intro','1')}catch(e){}finish()});
 window.replayIntro=()=>{finished=false;screen.hidden=false;video.currentTime=0;start()};
 replay.addEventListener('click',start);
 video.addEventListener('ended',finish);
 // Erro de decodificação não deve apagar a abertura. Mantenha as ações de
 // tentar novamente e pular disponíveis, sem prender a navegação do aplicativo.
 video.addEventListener('error',()=>{if(!finished)replay.hidden=false});
 window.finishIntro=finish;
 window.pauseIntro=()=>{if(!finished)video.pause()};
 window.resumeIntro=()=>{if(!finished)start()};
 try{if(localStorage.getItem('ak:skip-intro')==='1')finish();else start()}catch(e){start()}
 // If the decoder stalls before the first frame, let the user retry or skip.
 setTimeout(()=>{if(!finished&&video.currentTime<0.1)replay.hidden=false},5000);
})();
