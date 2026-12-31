(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.KaraokeTiming=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 function apply(rows,lines,times,duration){
  if(lines.length!==rows.length||times.length!==rows.length)throw Error('Mantenha uma linha para cada verso.');
  if(!Number.isFinite(duration)||duration<=0)throw Error('Duração inválida.');
  let previous=0;
  return rows.map((row,i)=>{
   const start=Number(times[i].start),end=Number(times[i].end),text=String(lines[i]).trim();
   if(!text||!Number.isFinite(start)||!Number.isFinite(end)||start<previous-.001||start<0||end<=start||end>duration+.05)
    throw Error('Confira os tempos do verso '+(i+1)+'. Os versos não podem se sobrepor.');
   previous=end;
   if(text===row.text&&start===Number(row.start)&&end===Number(row.end))return row;
   return {...row,text,start,end,words:[],timing:'estimated-verse'};
  });
 }
 return {apply};
});
