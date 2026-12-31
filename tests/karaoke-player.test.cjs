const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
for(const file of ['android/app/src/main/assets/app.js','servidor/web/mobile/app.js']){
 const source=fs.readFileSync(file,'utf8');
 const start=source.indexOf('function cantoWords('),end=source.indexOf('function openCantoPlayer(');
 assert.ok(start>=0&&end>start);
 const ctx={norm:s=>String(s).trim().toLowerCase().replace(/\s+/g,' ')};
 vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
 const row={start:1,end:3,text:'Exu chegou',timing:'word',words:[{word:'Exu',start:1,end:2},{word:'chegou',start:2,end:3}]};
 assert.equal(ctx.cantoHasWordTiming(row),true);
 assert.equal(ctx.cantoHasWordTiming({...row,timing:'needs-review'}),false);
 assert.equal(ctx.cantoHasWordTiming({...row,timing:'asr-anchored-estimate'}),false);
 assert.equal(ctx.cantoHasWordTiming({...row,text:'Outro verso'}),false);
 assert.equal(ctx.cantoHasWordTiming({...row,words:[row.words[0],{word:'chegou',start:1.5,end:3}]}),false);
}
console.log('OK sincronização Android e web');
