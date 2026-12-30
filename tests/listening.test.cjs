const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const calls=[],listeners={},notices=[];let now=0;
const window={addEventListener(){},CloudSync:{configured:()=>true},contributionApi:async(path,data)=>{
 calls.push({path,data});return path.endsWith('/start')?{token:'test'}:{completed:!!data.ended,xp:2,songCount:1};
}};
const player={currentTime:0,duration:30,paused:false,loop:false,ended:false,addEventListener(n,f){listeners[n]=f}};
const document={body:{append(n){notices.push(n)}},createElement(){return {setAttribute(){},remove(){}}}};
const context={window,document,Date:{now:()=>now},setTimeout(){},console,Number,Promise};
vm.runInNewContext(fs.readFileSync('android/app/src/main/assets/learning.js','utf8'),context);
window.ListenCelebration.show=notice=>notices.push(notice);
const flush=()=>new Promise(r=>setImmediate(r));
(async()=>{
 window.LessonListening.attach(player,'a'.repeat(32));
 listeners.playing();await flush();
 assert.equal(calls[0].path,'/api/learning/listen/start');
 assert.equal(calls[1].data.seek,true);
 now=9000;player.currentTime=9;listeners.timeupdate();await flush();
 assert.equal(calls.at(-1).data.position,9);
 listeners.seeking();player.currentTime=20;listeners.seeked();await flush();
 assert.equal(calls.at(-1).data.seek,true);
 player.currentTime=30;player.paused=true;player.ended=true;listeners.ended();await flush();
 assert.equal(calls.at(-1).data.ended,true);assert.equal(notices.length,1);assert.equal(notices[0].xp,2);
 console.log('OK escuta, progresso, salto e conclusão');
})().catch(e=>{console.error(e);process.exitCode=1});
