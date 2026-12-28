const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),cp=require('node:child_process');
globalThis.window=globalThis;globalThis.crypto=crypto.webcrypto;
vm.runInThisContext(fs.readFileSync('servidor/web/mobile/portable-backup.js','utf8'));
const id='a'.repeat(32),password='senha-de-teste-12345',audio=Buffer.from('RIFF-test-audio');
function py(code,input){const r=cp.spawnSync(process.env.PYTHON||'python',['-c',code],{input,maxBuffer:4*1024*1024});if(r.status!==0)throw Error(r.stderr.toString());return r.stdout}
(async()=>{
 const file=await PortableBackup.encode([{item:{id,title:'Teste'},audio:new Blob([audio])}],password);
 const raw=Buffer.from(await file.arrayBuffer()),salt=raw.subarray(5,21),iv=raw.subarray(21,33);
 assert.equal(raw.subarray(0,5).toString('hex'),'414b424b01');
 const key=crypto.pbkdf2Sync(password,salt,210000,32,'sha256');
 const cipher=crypto.createDecipheriv('aes-256-gcm',key,iv);cipher.setAuthTag(raw.subarray(-16));
 const zip=Buffer.concat([cipher.update(raw.subarray(33,-16)),cipher.final()]);
 const result=py("import sys,io,zipfile,json;z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()));assert z.testzip() is None;assert len(z.namelist())==2;print(json.loads(z.read('a'*32+'.json'))['title'])",zip);
 assert.equal(result.toString().trim(),'Teste');
 const compressed=py("import sys,io,zipfile,json; b=io.BytesIO();z=zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED);i='a'*32;z.writestr(i+'.json',json.dumps({'id':i,'title':'Android'}));z.writestr(i+'.wav',b'RIFF-test-audio');z.close();sys.stdout.buffer.write(b.getvalue())");
 const enc=crypto.createCipheriv('aes-256-gcm',key,iv);
 const android=Buffer.concat([raw.subarray(0,33),enc.update(compressed),enc.final(),enc.getAuthTag()]);
 const restored=await PortableBackup.decode(new Blob([android]),password);
 assert.equal(restored[0].item.title,'Android');assert.equal(await restored[0].audio.text(),audio.toString());
 await assert.rejects(()=>PortableBackup.decode(new Blob([android]),'senha-errada'));
 console.log('OK ZIP interoperável, AES-GCM, PBKDF2, deflate e senha inválida');
})().catch(e=>{console.error(e);process.exitCode=1});

