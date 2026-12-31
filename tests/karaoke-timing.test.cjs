const assert=require('node:assert/strict');
const {apply}=require('../servidor/web/karaoke-timing.js');
const rows=[{start:1,end:2,text:'Exu',words:[{word:'Exu',start:1,end:2}],timing:'word'},
 {start:3,end:4,text:'Canto',words:[],timing:'estimated-verse'}];
assert.equal(apply(rows,['Exu','Canto'],[{start:1,end:2},{start:3,end:4}],5)[0],rows[0]);
const changed=apply(rows,['Exu','Outro canto'],[{start:1,end:2},{start:2.5,end:4}],5);
assert.equal(changed[1].timing,'estimated-verse');assert.deepEqual(changed[1].words,[]);
assert.throws(()=>apply(rows,['Exu','Canto'],[{start:1,end:3.5},{start:3,end:4}],5));
assert.throws(()=>apply(rows,['Exu','Canto'],[{start:1,end:2},{start:3,end:6}],5));
assert.throws(()=>apply(rows,['Exu'],[{start:1,end:2}],5));
assert.throws(()=>apply(rows,['Exu','Canto'],[{start:NaN,end:2},{start:3,end:4}],5));
assert.equal(apply(rows,['Exu','Canto'],[{start:1.123,end:2.456},{start:3.001,end:4.002}],5)[0].start,1.123);
assert.throws(()=>apply(rows,['Exu','Canto'],[{start:null,end:2},{start:3,end:4}],5));
assert.throws(()=>apply(rows,['Exu','Canto'],[undefined,{start:3,end:4}],5));
console.log('OK editor de tempos: preservação, alteração e limites');
