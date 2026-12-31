'use strict';
(() => {
 // Rhythm feedback measures onset timing against a user-selected click tempo.
 // No microphone samples leave the device. It does not grade lyrics or vocal pitch.
 const intervalScore=(times,beatMs)=>{
  if(times.length<4||!Number.isFinite(beatMs)||beatMs<=0)return null;
  const errors=times.slice(1).map((t,i)=>Math.abs((t-times[i])/beatMs-1));
  return Math.round(100*Math.max(0,1-errors.reduce((a,b)=>a+b,0)/errors.length));
 };
 window.PracticeTools={intervalScore,attach(box,player,rows){
  if(!box||!player)return;
  const panel=document.createElement('details');panel.className='practice-panel';
  panel.innerHTML='<summary>✦ Praticar trecho e ritmo</summary><div class="practice-body"><p>Escolha um verso para repetir ou acompanhe o pulso com a voz.</p><label>Verso <select data-verse></select></label><button data-loop type="button">Repetir verso</button><label>Batidas por minuto <input data-bpm type="range" min="50" max="160" value="90"><output>90</output></label><div class="practice-actions"><button data-metro type="button">Iniciar pulso</button><button data-mic type="button">Avaliar ritmo pelo microfone</button></div><label class="practice-volume">Volume do microfone <progress data-volume max="100" value="0"></progress></label><p data-feedback role="status">A avaliação compara intervalos entre sons e o pulso escolhido.</p></div>';
  box.insertBefore(panel,box.querySelector('.canto-lyrics')||null);
  const q=s=>panel.querySelector(s),verse=q('[data-verse]'),loop=q('[data-loop]'),bpm=q('[data-bpm]'),metro=q('[data-metro]'),mic=q('[data-mic]'),feedback=q('[data-feedback]');
  rows.forEach((r,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(i+1)+' · '+String(r.text||'Verso').slice(0,65);verse.append(o)});
  if(!rows.length){verse.disabled=true;loop.disabled=true}
  let segment=null,timer=null,ctx=null,stream=null,frame=0,run=0,nativeTimer=null,nativeHits=null,requesting=false;
  const stopMic=()=>{run++;requesting=false;q("[data-volume]").value=0;
   if(nativeTimer!==null)clearTimeout(nativeTimer);nativeTimer=null;
   if(nativeHits){window.Recordings?.stopRhythmMonitor?.();nativeHits=null;window.rhythmEvent=null}
   cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop());stream=null;mic.textContent='Avaliar ritmo pelo microfone'};
  const stop=()=>{if(timer!==null)clearInterval(timer);timer=null;metro.textContent='Iniciar pulso';stopMic();if(ctx){ctx.close().catch(()=>{});ctx=null}};
  const click=()=>{if(!ctx)return;const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;osc.frequency.value=1100;gain.gain.setValueAtTime(.12,t);gain.gain.exponentialRampToValueAtTime(.001,t+.055);osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.06)};
  const startMetro=async()=>{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('Áudio indisponível.');if(!ctx)ctx=new Audio();await ctx.resume();if(timer!==null)clearInterval(timer);click();timer=setInterval(click,60000/Number(bpm.value));metro.textContent='Parar pulso'};
  metro.onclick=async()=>{if(timer!==null){stop();return}try{await startMetro()}catch(e){feedback.textContent=e.message}};
  bpm.oninput=()=>{q('output').textContent=bpm.value;if(timer!==null)startMetro().catch(()=>stop())};
  loop.onclick=async()=>{if(segment){segment=null;loop.textContent='Repetir verso';return}
   const r=rows[Number(verse.value)];if(!r||!Number.isFinite(+r.start)||!(+r.end>+r.start)){feedback.textContent='Este verso não tem tempos válidos.';return}
   segment=[+r.start,+r.end];player.currentTime=segment[0];loop.textContent='Parar repetição';try{await player.play()}catch(_){segment=null;loop.textContent='Repetir verso'}};
  const time=()=>{if(segment&&player.currentTime>=segment[1])player.currentTime=segment[0]};
  player.addEventListener('timeupdate',time);
  mic.onclick=async()=>{
   if(nativeHits||requesting){stopMic();feedback.textContent='Avaliação interrompida.';return}
   if(window.Recordings?.startRhythmMonitor){
    nativeHits=[];mic.textContent='Parar avaliação';
    feedback.textContent='Faça pelo menos 4 sons no ritmo. Use fones para evitar captar o pulso.';
    const finish=()=>{const score=intervalScore(nativeHits||[],60000/Number(bpm.value));stopMic();
     feedback.textContent=score===null?'Poucos sons detectados. Tente novamente.':'Regularidade do pulso: '+score+'%. Avaliação aproximada de ritmo.'};
    window.rhythmEvent=e=>{
     if(e.type==='rhythmLevel'){q('[data-volume]').value=Number(e.percent)||0}
     else if(e.type==='rhythmHit'&&nativeHits){nativeHits.push(Number(e.time));if(nativeHits.length>=8)finish()}
     else if(e.type==='rhythmError'||(e.type==='rhythmStatus'&&/negada|não foi possível|indisponível|pare a grava/i.test(e.message||''))){
      const message=e.message;stopMic();feedback.textContent=message;
     }
    };
    nativeTimer=setTimeout(finish,15000);window.Recordings.startRhythmMonitor();return;
   }
   if(stream){stopMic();feedback.textContent='Avaliação interrompida.';return}
   if(!navigator.mediaDevices?.getUserMedia){feedback.textContent='Microfone indisponível neste navegador.';return}
   const id=++run;
   try{requesting=true;mic.textContent='Cancelar acesso';feedback.textContent='Aguardando permissão do microfone…';
    const acquired=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
    if(id!==run||!panel.isConnected){acquired.getTracks().forEach(t=>t.stop());return}
    requesting=false;stream=acquired;
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error();
    if(!ctx)ctx=new Audio();await ctx.resume();
    const analyser=ctx.createAnalyser();analyser.fftSize=1024;ctx.createMediaStreamSource(stream).connect(analyser);
    const samples=new Float32Array(analyser.fftSize),hits=[];let loud=false,last=0;const begin=performance.now();
    mic.textContent='Parar avaliação';feedback.textContent='Faça pelo menos 4 sons no ritmo. Use fones para evitar captar o pulso.';
    const poll=()=>{if(id!==run||!panel.isConnected){stopMic();return}
     analyser.getFloatTimeDomainData(samples);let power=0;for(const v of samples)power+=v*v;
     const rms=Math.sqrt(power/samples.length),now=performance.now();
     q('[data-volume]').value=Math.min(100,Math.round(rms*250));
     if(rms>.035&&!loud&&now-last>180){hits.push(now);last=now;loud=true}
     if(rms<.018)loud=false;
     if(hits.length>=8||now-begin>15000){const score=intervalScore(hits,60000/Number(bpm.value));stopMic();feedback.textContent=score===null?'Poucos sons detectados. Tente novamente.':'Regularidade do pulso: '+score+'%. Avaliação aproximada de ritmo.';return}
     frame=requestAnimationFrame(poll)};
    frame=requestAnimationFrame(poll);
   }catch(_){if(id!==run)return;stopMic();feedback.textContent='Não foi possível acessar o microfone. Confira a permissão.'}
  };
  const observer=new MutationObserver(()=>{if(!panel.isConnected){stop();observer.disconnect()}});
  observer.observe(document.body,{childList:true,subtree:true});
  panel.addEventListener('toggle',()=>{if(!panel.open){stop();segment=null;loop.textContent='Repetir verso'}});
 }};
})();
