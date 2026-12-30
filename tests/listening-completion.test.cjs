const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('android/app/src/main/assets/learning.js','utf8');
async function simulate({online=true,failure=false,early=false}={}){
 const handlers={},shown=[];
 const window={addEventListener(){},CloudSync:{configured:()=>online},contributionApi:async(path,data)=>{
  if(failure)throw Error('offline');
  return path.endsWith('/start')?{token:'t'}:{completed:!!data.ended||early,xp:2,songCount:3};
 }};
 const player={currentTime:0,duration:30,paused:false,addEventListener(k,f){handlers[k]=f}};
 vm.runInNewContext(source,{window,document:{currentScript:null},Number,Promise,Date});
 window.ListenCelebration.show=x=>shown.push(x);
 window.LessonListening.attach(player,'song');
 handlers.playing();await new Promise(setImmediate);
 player.currentTime=30;player.paused=true;handlers.ended();handlers.ended();await new Promise(setImmediate);
 return shown;
}
test('full playback opens celebration without starting an exercise',async()=>{const shown=await simulate();assert.equal(shown.length,1);assert.equal(shown[0].xp,2)});
test('early validation still shows completion only at end',async()=>{const shown=await simulate({early:true});assert.equal(shown.length,1)});
test('offline or failed validation still opens without claiming XP',async()=>{for(const options of [{online:false},{failure:true}]){const shown=await simulate(options);assert.equal(shown.length,1);assert.equal(shown[0].verified,false);assert.equal(shown[0].xp,0)}});
