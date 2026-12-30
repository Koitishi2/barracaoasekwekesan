const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('android/app/src/main/assets/learning.js','utf8');
function setup(){
 const storage=new Map(),timers=new Map();let serial=0,dialog;
 const document={body:{append(d){dialog=d}},getElementById(){return null},createElement(){
  const controls={input:{checked:false},'[data-next]':{textContent:'Próxima música →'},'[data-close]':{},'[data-all]':{}};
  return {open:false,attributes:{},setAttribute(k,v){this.attributes[k]=v},showModal(){this.open=true},close(){this.open=false},remove(){this.removed=true},addEventListener(k,f){this[k]=f},querySelector(k){return controls[k]||null},controls};
 }};
 const context={window:{addEventListener(){}},document,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setInterval:f=>{timers.set(++serial,f);return serial},clearInterval:id=>timers.delete(id)};
 vm.runInNewContext(source,context);
 return {show:context.window.ListenCelebration.show,get dialog(){return dialog},storage,timers};
}
test('awarded XP opens modal and next closes it',()=>{
 const x=setup();let next=0;x.show({xp:2,count:10,hasNext:()=>true,next:()=>next++});
 assert.equal(x.dialog.open,true);assert.match(x.dialog.innerHTML,/\+2 XP/);assert.match(x.dialog.innerHTML,/house-emblem-image/);assert.doesNotMatch(x.dialog.innerHTML,/✦/);
 x.dialog.controls['[data-next]'].onclick();assert.equal(next,1);assert.equal(x.dialog.removed,true);
});
test('sequence preference counts down and advances once',()=>{
 const x=setup();let next=0;x.show({xp:2,count:1,hasNext:()=>true,next:()=>next++});
 x.dialog.controls.input.checked=true;x.dialog.controls.input.onchange();
 for(let i=0;i<4;i++)for(const f of [...x.timers.values()])f();
 assert.equal(next,1);assert.equal(x.timers.size,0);assert.equal(x.storage.get('ase-listen-auto-next'),'1');
});
test('last song has no next action',()=>{
 const x=setup();x.show({xp:2,count:1,hasNext:()=>false,next:()=>{}});
 assert.doesNotMatch(x.dialog.innerHTML,/data-next/);
 x.dialog.controls['[data-close]'].onclick();assert.equal(x.dialog.removed,true);
});

test('continuous button starts sequential mode',()=>{
 const x=setup();let mode=null;x.show({xp:2,count:1,hasNext:()=>true,next:v=>{mode=v}});
 assert.match(x.dialog.innerHTML,/Ouvir todas em sequência/);
 // The button is supplied by the DOM in the browser.
 assert.match(x.dialog.innerHTML,/data-all/);
 x.dialog.controls['[data-all]'].onclick();assert.equal(mode,true);
});
