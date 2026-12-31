const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('servidor/web/app.js','utf8');
class El{
 constructor(tag){this.tag=tag;this.children=[];this.events={};this.currentTime=0;this.value='';this.attrs={}}
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x}
 setAttribute(k,v){this.attrs[k]=v} getAttribute(k){return this.attrs[k]||this[k]||null}
 removeAttribute(k){delete this[k]} addEventListener(k,f){this.events[k]=f}
 play(){return Promise.resolve()} pause(){} load(){}
}
const ctx={document:{createElement:t=>new El(t),createTextNode:t=>t},
 text:(t,v)=>Object.assign(new El(t),{textContent:v})};
vm.createContext(ctx);vm.runInContext(s.slice(s.indexOf('function createTimingEditor('),s.indexOf('async function editSong(')),ctx);
const audio=new El('audio'),editor=ctx.createTimingEditor('abc',[{text:'A',start:0,end:2},{text:'B',start:2,end:4}],5,audio);
const buttons=[];function walk(el){if(el?.tag==='button')buttons.push(el);for(const c of el?.children||[])walk(c)}walk(editor.box);
const find=t=>buttons.find(b=>b.textContent===t);
find('Marcar versos ouvindo').onclick();
audio.currentTime=.5;find('Marcar início do próximo verso').onclick();
audio.currentTime=2.3;find('Marcar início do próximo verso').onclick();
audio.currentTime=4.7;find('Marcar fim do último verso').onclick();
assert.equal(JSON.stringify(editor.values()),JSON.stringify([{start:.5,end:2.3},{start:2.3,end:4.7}]));
console.log('Marcação guiada: início, próximo verso e fim OK.');
