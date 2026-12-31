const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('servidor/web/app.js','utf8');
const code=source.slice(source.indexOf('function createReviewPlayer('),source.indexOf('function createTimingEditor('));
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.events={};this.paused=true;this.currentTime=0;this.classList={toggle(){}}}
 append(...items){this.children.push(...items)}
 replaceChildren(...items){this.children=items}
 addEventListener(name,fn){this.events[name]=fn}
}
async function main(){
 let fail=true,calls=0;
 const context={document:{createElement:t=>new Element(t)},text:(t,v)=>Object.assign(new Element(t),{textContent:v}),
  IntersectionObserver:class{observe(){} disconnect(){}},AbortController,setTimeout,clearTimeout,
  requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},
  api:async()=>{calls++;if(fail)throw Error('offline');return {json:async()=>({rows:[{start:1,end:3,text:'Exu chegou'}]})}}};
 vm.createContext(context);vm.runInContext(code,context);
 const player=context.createReviewPlayer('abc');
 await assert.rejects(player.load());assert.equal(calls,1);
 fail=false;await player.load();
 const stage=player.box.children[0],line=stage.children[2];
 assert.equal(line.textContent,'Exu chegou');
 player.audio.currentTime=2;player.audio.paused=false;player.audio.events.seeked();
 assert.equal(line.textContent,'Exu chegou');
 player.audio.paused=true;player.preview([{start:1,end:3,text:'Exu vem'}]);
 assert.equal(line.textContent,'Exu vem');
 player.clearPreview();assert.equal(line.textContent,'Exu chegou');
 await player.load();assert.equal(calls,2);
 console.log('Player: falha, nova tentativa, letra, tempo e comparação OK.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
