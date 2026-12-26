'use strict';
// Select the phrase by its start and end times. Instrumental gaps have their own state.
function lyricPosition(rows,time){
 if(!rows.length||!Number.isFinite(time))return {index:-1,next:0,state:'empty'};
 let lo=0,hi=rows.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(rows[mid].start<=time)lo=mid+1;else hi=mid}
 const index=lo-1;
 if(index<0)return {index:-1,next:0,state:'intro'};
 const row=rows[index],next=index+1;
 if(time>=row.end)return {index,next,state:'pause'};
 return {index,next,state:'line'};
}
function activeWord(words,time){
 if(!words||!words.length)return -1;
 return words.findIndex(w=>time>=w.start&&time<w.end);
}
if(typeof module!=='undefined'&&module.exports)module.exports={lyricPosition,activeWord};
