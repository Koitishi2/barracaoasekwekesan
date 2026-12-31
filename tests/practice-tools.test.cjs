const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={window:{}};vm.runInNewContext(fs.readFileSync('android/app/src/main/assets/practice-tools.js','utf8').replace(/^\uFEFF/,''),context);
const score=context.window.PracticeTools.intervalScore;
assert.equal(score([0,500,1000,1500],500),100);
assert.equal(score([0,1000,2000,3000],500),0);
assert.equal(score([0,500],500),null);
assert.equal(score([0,500,1000,1500],0),null);
console.log('OK avaliaÃ§Ã£o aproximada de ritmo');
