'use strict';
(() => {
 const months=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
 const focus=['Organização da casa','Águas e cuidado','Preparação e escuta','Memória e proteção','Memória e resistência','Encontros e ensaios','Memória e cuidado','Respeito às tradições','Infância e comunidade','Conservação do acervo','Memória e consciência','Agradecimento e planejamento'];
 const dates=[
 [['20/01','São Sebastião · referência pública no Rio'],['21/01','Dia de Combate à Intolerância Religiosa']],
 [['02/02','Águas / Iemanjá · conforme a tradição da casa'],['Data móvel','Carnaval e Quaresma']],
 [['Data móvel','Quaresma · consultar o calendário do ano']],
 [['23/04','São Jorge · referência pública no Rio']],
 [['13/05','Memória histórica da abolição']],
 [['24–29/06','Datas públicas do ciclo junino']],
 [['25/07','Dia de Tereza de Benguela']],
 [['16/08','Referência pública de agosto'],['24/08','Consultar a tradição da casa']],
 [['27/09','Cosme e Damião · referência pública no Rio']],
 [],
 [['02/11','Memória dos ancestrais'],['20/11','Consciência Negra']],
 [['04/12','Referência pública de dezembro'],['08/12','Referência pública de dezembro'],['31/12','Encerramento do ano']]
 ];
 const tasks=['Organizar ensaios','Registrar memórias orais com consentimento','Conferir Hun, Hunpi, Lé e gã','Planejar mutirões','Promover respeito e combater a intolerância','Fazer backup do acervo'];
 const days=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
 const key='ak:calendar:events:v1',check='ak:calendar:check:v1';
 let month=new Date().getMonth(),view='ano';
 const load=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch(e){return f}};
 const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 const valid=e=>e&&typeof e.title==='string'&&e.title.trim().length>0&&e.title.length<=120&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&!Number.isNaN(Date.parse(e.date));
 function show(){
  const root=$('main'); if(!root)return;
  root.innerHTML='<h1 class="page-title">Calendário</h1><p class="note">Candomblé Jeje Mahin · Rio de Janeiro</p><section class="panel"><p class="note">Referências públicas de estudo. Festas internas, zandró, dorozan, saídas e obrigações são definidos pela liderança da casa.</p><div class="cal-tabs">'+[['ano','Ano'],['agenda','Agenda da casa'],['dias','Dias da semana'],['guia','Guia do ano']].map(([id,t])=>'<button data-cal-view="'+id+'" class="'+(view===id?'selected':'')+'">'+t+'</button>').join('')+'</div><div id="calBody"></div></section>';
  root.querySelectorAll('[data-cal-view]').forEach(b=>b.onclick=()=>{view=b.dataset.calView;show()});
  const body=$('calBody');
  if(view==='ano'){
   body.innerHTML='<div class="cal-month"><button id="calPrev" aria-label="Mês anterior">‹</button><select id="calMonth" aria-label="Mês">'+months.map((m,i)=>'<option value="'+i+'" '+(i===month?'selected':'')+'>'+m+'</option>').join('')+'</select><button id="calNext" aria-label="Próximo mês">›</button></div><h2 class="section">'+focus[month]+'</h2><p class="note">Rotina sugerida · revisar agenda e consultar a liderança antes de marcar atividades.</p>'+((dates[month]||[]).map(([d,t])=>'<div class="cal-item"><b>'+esc(d)+'</b><span>'+esc(t)+'</span></div>').join('')||'<p class="note">Sem referência pública cadastrada neste mês.</p>');
   $('calMonth').onchange=e=>{month=Number(e.target.value);show()};$('calPrev').onclick=()=>{month=(month+11)%12;show()};$('calNext').onclick=()=>{month=(month+1)%12;show()};
  }else if(view==='agenda'){
   const events=load(key,[]).filter(valid);
   body.innerHTML='<h2 class="section">Agenda da casa</h2><form id="calForm"><label>Data<input class="rec-field" type="date" id="calDate" required></label><label>Evento<input class="rec-field" id="calTitle" maxlength="120" required></label><button class="rec-btn">Salvar evento</button></form><div id="calEvents"></div><div class="rec-actions"><button id="calExport">Exportar JSON</button><label class="cal-import">Importar JSON<input id="calImport" type="file" accept=".json,application/json"></label></div><p id="calStatus" role="status"></p>';
   let edit=-1;
   const list=()=>{
    $('calEvents').innerHTML=events.map((e,i)=>'<div class="cal-item"><span><b>'+esc(e.date)+'</b> '+esc(e.title)+(e.done?' · concluído':'')+'</span><div><button data-done="'+i+'">✓</button> <button data-edit="'+i+'">Editar</button> <button data-del="'+i+'">Excluir</button></div></div>').join('')||'<p class="note">Nenhum evento salvo.</p>';
    body.querySelectorAll('[data-done]').forEach(b=>b.onclick=()=>{const e=events[+b.dataset.done];e.done=!e.done;persist()});
    body.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{edit=+b.dataset.edit;const e=events[edit];$('calDate').value=e.date;$('calTitle').value=e.title;$('calTitle').focus()});
    body.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{events.splice(+b.dataset.del,1);edit=-1;persist()});
   };
   const persist=()=>{save(key,events);list()};
   $('calForm').onsubmit=e=>{e.preventDefault();const item={date:$('calDate').value,title:$('calTitle').value.trim(),done:edit>=0?!!events[edit].done:false};if(!valid(item))return;if(edit>=0)events[edit]=item;else events.push(item);edit=-1;e.target.reset();persist();$('calStatus').textContent='Evento salvo.'};
   $('calExport').onclick=()=>{const json=JSON.stringify({version:1,events},null,2);if(window.CalendarFiles){CalendarFiles.exportJson(json);return}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.download='agenda-barracao.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
   $('calImport').onchange=async e=>{try{const file=e.target.files[0];if(!file||file.size>1000000)throw Error();const data=JSON.parse(await file.text());if(!Array.isArray(data.events)||data.events.length>2000||!data.events.every(valid))throw Error();for(const item of data.events){if(!events.some(x=>x.date===item.date&&x.title===item.title))events.push({date:item.date,title:item.title,done:!!item.done})}persist();$('calStatus').textContent='Agenda importada.'}catch(err){$('calStatus').textContent='Arquivo de agenda inválido.'}e.target.value=''};
   list();
  }else if(view==='dias'){
   body.innerHTML='<h2 class="section">Dias da semana</h2><p class="note">As associações de voduns variam entre linhagens. Consulte a liderança antes de aplicar uma referência à casa.</p>'+days.map(d=>'<div class="cal-item"><b>'+d+'</b><span>Estudo e cuidado conforme a orientação da casa.</span></div>').join('');
  }else{
   const done=load(check,[]);const count=()=>done.filter(Boolean).length;
   body.innerHTML='<h2 class="section">Guia do ano</h2><p id="calProgress"></p><progress id="calMeter" max="'+tasks.length+'" value="'+count()+'"></progress>'+tasks.map((t,i)=>'<label class="cal-check"><input type="checkbox" data-task="'+i+'" '+(done[i]?'checked':'')+'> '+esc(t)+'</label>').join('');
   const update=()=>{$('calProgress').textContent=count()+' de '+tasks.length+' cuidados concluídos';$('calMeter').value=count()};
   body.querySelectorAll('[data-task]').forEach(b=>b.onchange=()=>{done[+b.dataset.task]=b.checked;save(check,done);update()});update();
  }
 }
 window.calendarScreen=show;
 window.calendarExportStatus=ok=>{if($('calStatus'))$('calStatus').textContent=ok?'Agenda exportada.':'Exportação cancelada ou indisponível.'};
})();

// Keep the display awake only while a media element is playing.
(() => {
 const update=()=>window.CalendarFiles?.keepScreenOn(!document.hidden&&Array.from(document.querySelectorAll('audio,video')).some(m=>!m.paused&&!m.ended));
 ['play','pause','ended','visibilitychange'].forEach(e=>document.addEventListener(e,update,true));
})();
