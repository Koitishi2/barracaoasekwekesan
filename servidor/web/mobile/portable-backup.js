'use strict';
(() => {
  const LIMIT=256*1024*1024, enc=new TextEncoder(), dec=new TextDecoder();
  const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
  const crc=b=>{let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
  const join=parts=>{const n=parts.reduce((a,b)=>a+b.length,0);if(n>LIMIT)throw Error('Backup excede 256 MB.');const out=new Uint8Array(n);let p=0;for(const b of parts){out.set(b,p);p+=b.length}return out};
  const header=(n)=>{const b=new Uint8Array(n);return [b,new DataView(b.buffer)]};
  async function key(password,salt){
    const raw=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:210000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function encode(records,password){
    const local=[],central=[];let offset=0,count=0;
    for(const record of records){
      const id=record.item?.id;if(!/^[a-f0-9]{32}$/.test(id||''))continue;
      const files=[[id+'.json',enc.encode(JSON.stringify(record.item))],[id+'.wav',new Uint8Array(await record.audio.arrayBuffer())]];
      for(const [name,data] of files){
        const n=enc.encode(name),sum=crc(data);
        const [h,v]=header(30);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);
        v.setUint32(14,sum,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);
        const [c,w]=header(46);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);
        w.setUint32(16,sum,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);
        local.push(h,n,data);central.push(c,n);offset+=h.length+n.length+data.length;count++;
        if(offset>LIMIT||count>4000)throw Error('Backup excede o limite.');
      }
    }
    const directory=join(central),[end,e]=header(22);
    e.setUint32(0,0x06054b50,true);e.setUint16(8,count,true);e.setUint16(10,count,true);
    e.setUint32(12,directory.length,true);e.setUint32(16,offset,true);
    const zip=join([...local,directory,end]),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(password,salt),zip));
    return new Blob([new Uint8Array([65,75,66,75,1]),salt,iv,encrypted],{type:'application/octet-stream'});
  }
  async function inflate(data,limit){
    if(!('DecompressionStream' in window))throw Error('Este navegador não descompacta backups do Android.');
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts=[];let total=0;
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>limit){await reader.cancel();throw Error('Backup inválido.')}parts.push(value)}
    return join(parts);
  }
  async function decode(file,password){
    if(file.size>LIMIT)throw Error('Backup excede 256 MB.');
    const raw=new Uint8Array(await file.arrayBuffer());
    if(raw[0]!==65||raw[1]!==75||raw[2]!==66||raw[3]!==75||raw[4]!==1)throw Error('Formato de backup inválido.');
    const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(21,33)},await key(password,raw.slice(5,21)),raw.slice(33)));
    const v=new DataView(plain.buffer,plain.byteOffset,plain.byteLength);
    let end=-1;
    for(let p=plain.length-22;p>=Math.max(0,plain.length-65557);p--)if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===plain.length){end=p;break}
    if(end<0)throw Error('ZIP inválido.');
    const count=v.getUint16(end+10,true);if(count>4000)throw Error('Backup excede o limite.');
    let pos=v.getUint32(end+16,true),total=0;const files=new Map();
    for(let i=0;i<count;i++){
      if(pos+46> end||v.getUint32(pos,true)!==0x02014b50)throw Error('ZIP inválido.');
      const method=v.getUint16(pos+10,true),sum=v.getUint32(pos+16,true),size=v.getUint32(pos+20,true),length=v.getUint32(pos+24,true);
      const nl=v.getUint16(pos+28,true),xl=v.getUint16(pos+30,true),cl=v.getUint16(pos+32,true),off=v.getUint32(pos+42,true);
      if(pos+46+nl+xl+cl>end||off+30>plain.length||v.getUint32(off,true)!==0x04034b50)throw Error('ZIP inválido.');
      const name=dec.decode(plain.slice(pos+46,pos+46+nl));pos+=46+nl+xl+cl;
      if(!/^[a-f0-9]{32}\.(json|wav)$/.test(name)||files.has(name))throw Error('Entrada inválida.');
      total+=length;if(total>LIMIT)throw Error('Backup excede 256 MB.');
      const start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);
      if(start+size>plain.length)throw Error('ZIP inválido.');
      const compressed=plain.slice(start,start+size);
      const data=method===0?compressed:method===8?await inflate(compressed,length):null;
      if(!data||data.length!==length||crc(data)!==sum)throw Error('Entrada corrompida.');
      files.set(name,data);
    }
    const records=[];
    for(const [name,data] of files){
      if(!name.endsWith('.json'))continue;
      const id=name.slice(0,32),audio=files.get(id+'.wav'),item=JSON.parse(dec.decode(data));
      if(audio&&item.id===id)records.push({item,audio:new Blob([audio],{type:'audio/wav'})});
    }
    return records;
  }
  window.PortableBackup={encode,decode,isPortable:async file=>{const b=new Uint8Array(await file.slice(0,5).arrayBuffer());return b.join(',')==='65,75,66,75,1'}};
})();

