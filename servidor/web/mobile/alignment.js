'use strict';
// Align user-supplied lyrics to the recognizer's word timestamps. Unmatched words
// are interpolated only between anchors and remain marked as estimated.
function alignmentKey(s){
 return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
}
function alignmentSound(s){
 const k=alignmentKey(s);
 const aliases={show:'exu',chou:'exu',exu:'exu',xango:'xango',shango:'xango',pombagira:'pombagira'};
 return aliases[k]||k;
}
function alignmentCost(a,b){
 const x=alignmentSound(a),y=alignmentSound(b);
 if(x===y&&x)return 0;
 // A small phonetic edit distance permits spelling variants.
 let prev=Array.from({length:y.length+1},(_,i)=>i);
 for(let i=1;i<=x.length;i++){
  let cur=[i];for(let j=1;j<=y.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(x[i-1]===y[j-1]?0:1));prev=cur;
 }
 let d=prev[y.length]/Math.max(x.length,y.length,1);
 return d<=.34?.45+d:1.8;
}
function alignLyrics(reference,rows,duration){
 const lines=reference.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const target=lines.flatMap((line,li)=>line.split(/\s+/).map(word=>({word,li})));
 const source=rows.flatMap(r=>Array.isArray(r.words)?r.words:[]).filter(w=>Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>w.start);
 if(!target.length||!source.length||target.length>700||source.length>1000||!Number.isFinite(duration)||duration<=0)
  throw Error('Informe a letra e use uma gravação com palavras reconhecidas (até 700 palavras).');
 const n=target.length,m=source.length,dp=Array.from({length:n+1},()=>new Float64Array(m+1)),op=Array.from({length:n+1},()=>new Uint8Array(m+1));
 for(let i=1;i<=n;i++){dp[i][0]=i;op[i][0]=1}
 for(let j=1;j<=m;j++){dp[0][j]=j;op[0][j]=2}
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
  let a=dp[i-1][j-1]+alignmentCost(target[i-1].word,source[j-1].word),b=dp[i-1][j]+1,c=dp[i][j-1]+1;
  if(a<=b&&a<=c){dp[i][j]=a;op[i][j]=0}else if(b<=c){dp[i][j]=b;op[i][j]=1}else{dp[i][j]=c;op[i][j]=2}
 }
 let anchors=new Map(),i=n,j=m;
 while(i||j){
  const k=op[i][j];
  if(k===0&&i&&j){if(alignmentCost(target[i-1].word,source[j-1].word)<1)anchors.set(i-1,source[j-1]);i--;j--}
  else if(k===1&&i)i--;else if(j)j--;else break;
 }
 if(anchors.size<Math.max(1,Math.ceil(n*.35)))throw Error('Poucas palavras coincidem. Revise a letra ou ajuste os tempos manualmente.');
 let words=target.map(t=>({word:t.word,li:t.li}));
 let cursor=0,lastEnd=0;
 for(let k=0;k<n;k++){
  if(!anchors.has(k))continue;
  const a=anchors.get(k),start=Math.max(lastEnd,Math.min(duration,a.start)),end=Math.min(duration,Math.max(start,a.end));
  const gap=k-cursor;
  if(gap){let from=lastEnd,to=Math.max(from,start);for(let q=0;q<gap;q++)Object.assign(words[cursor+q],{start:from+(to-from)*q/gap,end:from+(to-from)*(q+1)/gap,estimated:true})}
  Object.assign(words[k],{start,end,estimated:false});lastEnd=end;cursor=k+1;
 }
 if(cursor<n){let gap=n-cursor;for(let q=0;q<gap;q++)Object.assign(words[cursor+q],{start:lastEnd+(duration-lastEnd)*q/gap,end:lastEnd+(duration-lastEnd)*(q+1)/gap,estimated:true})}
 if(words.some(w=>w.end<=w.start))throw Error('Tempos insuficientes. Ajuste a letra manualmente.');
 return {rows:lines.map((text,li)=>{
  const ws=words.filter(w=>w.li===li).map(({li,...w})=>w);
  return {text,start:ws[0].start,end:ws[ws.length-1].end,words:ws};
 }),anchors:anchors.size,total:n};
}
if(typeof module!=='undefined'&&module.exports)module.exports={alignLyrics,alignmentCost,alignmentSound};
