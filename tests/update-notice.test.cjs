const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('android/app/src/main/assets/update-notice.js','utf8');
let check=0,downloads=0,append=0,callbacks={},observer;
const buttons={};
const overlay={className:'',innerHTML:'',querySelector(s){return buttons[s]??=( {textContent:'',focus(){},onclick:null} )},addEventListener(){},remove(){append--}};
const intro={hidden:false};
const document={getElementById(){return intro},createElement(){return overlay},body:{append(){append++}}};
const window={Updater:{check(){check++},download(){downloads++}},updateEvent(){},addEventListener(t,fn){callbacks[t]=fn}};
class Observer{constructor(fn){observer=fn}observe(){}disconnect(){}}
vm.runInNewContext(source,{window,document,MutationObserver:Observer,Updater:window.Updater,Date});
callbacks.DOMContentLoaded();assert.equal(check,1);
window.updateEvent({type:'current'});assert.equal(append,0);
window.updateEvent({type:'available',message:'Versão nova'});assert.equal(append,0);
intro.hidden=true;observer();assert.equal(append,1);
buttons['#noticeDownload'].onclick();assert.equal(downloads,1);assert.equal(append,0);
window.updateEvent({type:'available',message:'Versão nova'});assert.equal(append,0);
console.log('OK aviso ao abrir, espera da abertura, download e deduplicação');

window.updateEvent({type:'downloadError',message:'Falha no download.'});
assert.equal(append,1);
assert.equal(buttons['.download-message'].textContent,'Falha no download.');
assert.equal(buttons['#downloadClose'].hidden,false);
buttons['#downloadClose'].onclick();assert.equal(append,0);
console.log('OK erro de download visível e fechamento');
