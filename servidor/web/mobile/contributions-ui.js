'use strict';
(() => {
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 const button=(label,fn,cls='contrib-btn')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b};
 const field=(label,type,value='',opts={})=>{const wrap=el('label',label,'contrib-field'),input=el('input');input.type=type;input.value=value??'';Object.assign(input,opts);wrap.append(input);return [wrap,input]};
 const select=(label,values,value)=>{const wrap=el('label',label,'contrib-field'),input=el('select');values.forEach(([v,t])=>{const o=el('option',t);o.value=v;input.append(o)});input.value=value;wrap.append(input);return [wrap,input]};
 const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
 const monthLabel=v=>{const [y,m]=v.split('-').map(Number);return new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric'}).format(new Date(y,m-1,15))};
 const statusText={pending:'Pendente',review:'Aguardando confirmação',paid:'Pago · confirmado pela gestão',overdue:'Vencido'};
 const displayStatus=(status,deadline)=>status==='paid'?'paid':status==='review'?'review':(deadline?.overdue??(deadline?.days<0))?'overdue':'pending';
 const roles=[['filho','Filho'],['admin','Administrador']];
 window.renderContributions=async function(root,api){
  let selectedPerson=null,historyYear=String(new Date().getFullYear()),historyData=null,selectedMonth=new Date().getMonth(),personQuery='',personRequest=0;
  let month=monthNow(),state=null,amount=100,adminData=null,serial=0,adminTab='pagamentos',paymentAlerts=[],paymentFilter='pending';
  root.replaceChildren();
  const wrap=el('div','','contrib-wrap');root.append(wrap);
  const message=el('p','','contrib-message');message.setAttribute('role','status');
  const call=async(path,body)=>{
   try{return await api('/api/contributions/'+path,body)}
   catch(e){
    if(e.message==='Pagamento já confirmado.'&&path!=='me?month='+month){
     await load();throw Error('Esta mensalidade já foi confirmada pela gestão.');
    }
    throw e;
   }
  };
  const fail=e=>{message.textContent=e.message||'Não foi possível concluir.'};
  const run=fn=>async()=>{try{await fn()}catch(e){fail(e)}};
  function receiptButton(uid,mon,amountInput,dateInput,target){
   return button('Ler comprovante Pix',run(async()=>{
    const f=await call('admin/receipt?id='+encodeURIComponent(uid)+'&month='+mon);
    const a=f.analysis||{};
    target.replaceChildren();
    const info=el('p',a.available?
      'Beneficiário '+(a.beneficiaryMatch?'identificado':'não confirmado')+
      ' · Valor '+(a.amount?'R$ '+a.amount+',00':'não identificado')+
      ' · Data '+(a.date?a.date.split('-').reverse().join('/'):'não identificada'):
      'Leitura indisponível. Confira manualmente.','contrib-muted');
    target.append(info);
    for(const warning of a.warnings||[])target.append(el('p',warning,'contrib-muted'));
    if(a.suggested){
     amountInput.value=String(a.amount);dateInput.value=a.date;
     target.append(el('p','Dados preenchidos para revisão. Confira o crédito no extrato antes de confirmar.','contrib-muted'));
    }
    const bytes=Uint8Array.from(atob(f.data),x=>x.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:f.mime}));
    const link=el('a','Abrir comprovante original');link.href=url;link.download='comprovante.'+({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}[f.mime]||'bin');
    target.append(link);
   }),'contrib-secondary');
  }
  function card(title,subtitle=''){const c=el('section','','contrib-card');c.append(el('h2',title));if(subtitle)c.append(el('p',subtitle,'contrib-muted'));return c}
  async function load(){
   const ticket=++serial;
   const data=await call('me?month='+month);if(ticket!==serial)return;
   state=data;amount=Number(data.payment?.amount)>=100?Number(data.payment.amount):100;
   if(data.role==='admin'){
    adminData=await call('admin/list?month='+month);
    if(!selectedPerson&&adminTab==='pessoas'&&adminData.users.length){
     selectedPerson=(adminData.users.find(u=>u.role!=='admin'&&u.active)||adminData.users[0]).id;historyYear=month.slice(0,4);selectedMonth=Number(month.slice(5,7))-1;
    }
    if(selectedPerson)historyData=await call('admin/history?id='+encodeURIComponent(selectedPerson)+'&year='+historyYear);
   }
   if(ticket===serial)draw();
  }
  function monthlyPanel(data){
   const panel=el('section','','contrib-card');
   panel.classList.add('monthly-rewards');
   const art=el('div','','monthly-portal-art');art.setAttribute('aria-hidden','true');
   art.innerHTML='<div class="illustrated-candles"><svg viewBox="0 0 877 365" aria-hidden="true" preserveAspectRatio="none"><g class="illustrated-smoke smoke-left" fill="none" stroke="#ffd191" stroke-linecap="round"><path d="M200 146 C280 90 90 95 153 18" stroke-width="3"/><path d="M205 144 C268 87 116 88 163 20" stroke-width="1.5"/></g><g class="illustrated-smoke smoke-right" fill="none" stroke="#ffd191" stroke-linecap="round"><path d="M737 145 C658 88 848 94 781 17" stroke-width="3"/><path d="M731 144 C671 88 820 90 771 20" stroke-width="1.5"/></g></svg></div>';
   panel.prepend(el('div','04 PORTAIS DE LUZ','monthly-eyebrow'),el('h1','Mensalidade','monthly-title'),el('p','Sua contribuição mantém os portais de luz ativos.','monthly-tagline'),art);
   const paid=new Set(data.monthlyPaid||[]),year=month.slice(0,4);
   const count=[...paid].filter(m=>m.startsWith(year+'-')).length;
   const overview=el('div','','monthly-overview');
   const value=el('div');value.append(el('small','Minha contribuição'),el('strong',Number(data.payment?.amount||100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})));
   const confirmed=el('div');confirmed.append(el('strong',count+' meses'),el('small','confirmados'));overview.append(value,confirmed);panel.append(overview,el('h3','Calendário de contribuições'),el('p','12 meses','monthly-eyebrow'));
   const grid=el('div','','monthly-year-grid'),labels=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
   labels.forEach((label,i)=>{
    const m=year+'-'+String(i+1).padStart(2,'0'),ok=paid.has(m);
    const b=button(label,run(async()=>{month=m;await load()}),'monthly-year-cell'+(ok?' confirmed':''));
    b.setAttribute('aria-label',label+' · '+(ok?'confirmado':'sem confirmação'));b.setAttribute('aria-pressed',String(m===month));b.textContent=label+' '+(ok?'✓':'○');grid.append(b);
   });
   panel.append(grid);
   if(data.deadline?.due){const due=el('p','Vencimento · '+data.deadline.due.split('-').reverse().join('/'),'monthly-due');panel.append(due)}
   panel.append(button('Ver pagamento ↓',()=>{const detail=wrap.querySelector('.monthly-payment-detail');if(detail){detail.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});detail.focus({preventScroll:true})}},'monthly-payment-button'));
   return panel;
  }
  function reminderPanel(data){
   const panel=card('Lembretes','Avisos de vencimento com 10, 5, 2 e 1 dia de antecedência.');
   const rows=data.reminders||[];
   for(const r of rows.slice(0,12)){
    const line=el('div','','monthly-reminder');
    line.append(el('b','Vencimento em '+r.due_date.split('-').reverse().join('/')),el('span',r.threshold+' dia(s) de antecedência · '+monthLabel(r.month)));
    if(!r.read_at)line.append(button('Marcar como lido',run(async()=>{await call('reminders/read',{month:r.month,threshold:r.threshold});await load()}),'contrib-secondary'));
    panel.append(line);
   }
   if(!rows.length)panel.append(el('p','Nenhum lembrete disponível no momento.','contrib-muted'));
   panel.append(button('Ativar notificações neste dispositivo',run(async()=>{await window.enableMonthlyAlerts?.();message.textContent='Preferência de notificações atualizada.'}),'contrib-secondary'));
   return panel;
  }
  let alertPoll=0;
  async function refreshPaymentAlerts(){
   if(wrap.isConnected===false){clearInterval(alertPoll);return}
   if(state?.role!=='admin')return;
   try{
    const result=await call('admin/notifications');
    const incoming=Array.isArray(result.notifications)?result.notifications:[];
    if(!window.AdminPaymentAlerts&&'Notification' in window&&Notification.permission==='granted'){
     const old=new Set(paymentAlerts.map(x=>x.id));
     if(paymentAlerts.length)for(const item of incoming)if(!old.has(item.id)){
      try{const n=new Notification(item.kind==='validated'?'Comprovante validado pela IA':'Pagamento aguardando aprovação',{body:item.name+' · '+monthLabel(item.month),tag:item.id});n.onclick=()=>{window.focus();month=item.month;adminTab='pagamentos';paymentFilter='pending';load();n.close()}}catch(_){}
     }
    }
    paymentAlerts=incoming;
    const banner=wrap.querySelector('.contrib-alert-banner');
    if(banner)paintPaymentAlerts(banner);
   }catch(_){}
  }
  function paintPaymentAlerts(banner){
   banner.replaceChildren();
   const pending=paymentAlerts.filter(x=>x.kind!=='validated');
   const title=el('strong',pending.length+' pagamento(s) aguardando aprovação');
   banner.append(title);
   if(pending.length){
    const latest=pending[0];
    banner.append(el('p',latest.name+' · '+monthLabel(latest.month),'contrib-muted'));
    banner.append(button('Ver pagamentos pendentes',run(async()=>{
     month=latest.month;adminTab='pagamentos';paymentFilter='pending';await load();
    }),'contrib-btn'));
   }
   if(!window.AdminPaymentAlerts&&'Notification' in window&&Notification.permission!=='granted'){
    banner.append(button('Ativar avisos neste navegador',async()=>{
     try{await Notification.requestPermission()}catch(_){}
    },'contrib-secondary'));
   }
   const validated=paymentAlerts.filter(x=>x.kind==='validated');
   if(validated.length)banner.append(el('p',validated.length+' comprovante(s) validado(s) pela IA nas últimas 24h. Confira o crédito no extrato.','contrib-muted'));
   if(window.AdminPaymentAlerts){
    banner.append(el('small','Avisos imediatos com o app aberto. Em segundo plano, a verificação é periódica e depende do Android.','contrib-muted'));
    banner.append(button('Ativar notificações no Android',()=>window.AdminPaymentAlerts.enable(),'contrib-secondary'));
    banner.append(button('Desativar monitoramento',()=>window.AdminPaymentAlerts.disable(),'contrib-secondary'));
   }
  }
  alertPoll=setInterval(refreshPaymentAlerts,15000);
  function draw(){
   wrap.replaceChildren();
   const hero=el('section','','contrib-hero');
   hero.append(el('span','BARRACÃO · ÁREA RESERVADA','contrib-kicker'),el('h1','Contribuição mensal'),el('p','Acompanhe sua cartela de ajuda ao barracão.'));
   if(state.role==='admin'){
    wrap.append(hero);
    const banner=el('section','','contrib-alert-banner');banner.setAttribute('aria-live','polite');
    paintPaymentAlerts(banner);wrap.append(banner);
    if(!alertPoll)alertPoll=setInterval(refreshPaymentAlerts,15000);
    refreshPaymentAlerts();
   }
   if(state.role!=='admin')wrap.append(monthlyPanel(state),reminderPanel(state));
   const [mwrap,minput]=field('Mês de referência','month',month,{required:true});
   minput.onchange=run(async()=>{if(minput.value){message.textContent='';month=minput.value;await load()}});
   wrap.append(mwrap);
   if(state.role==='admin'&&adminData){drawAdmin();wrap.append(message);return}
   const payment=state.payment, c=card('Minha cartela',monthLabel(month));c.classList.add('monthly-payment-detail');c.tabIndex=-1;
   if(state.deadline?.current && payment.status!=='paid'){
    const n=state.deadline.days;
    c.append(el('p',state.deadline.mode==='pending'?'Contribuição pendente.':state.deadline.mode==='overdue'?'Contribuição marcada como vencida.':n>0?'Faltam '+n+' dia(s) para o vencimento.':n===0?'A contribuição vence hoje.':'Contribuição vencida há '+(-n)+' dia(s).','contrib-reminder'));
   }
   const shown=displayStatus(payment.status,state.deadline),badge=el('span',statusText[shown],'contrib-badge '+shown);c.append(badge);
   if(payment.status==='paid'){
    const date=payment.paid_date?' em '+payment.paid_date.split('-').reverse().join('/'):'';
    c.append(el('p',(payment.source==='ai_receipt'?'Comprovante validado pela IA':'Pagamento confirmado pela gestão')+date+' · R$ '+Number(payment.amount).toLocaleString('pt-BR',{minimumFractionDigits:2}),'contrib-muted'));
   }
   c.append(el('p','Olá, '+state.name+'. O valor mínimo é R$ 100,00.'));
   const [vw,vi]=field('Valor da contribuição (R$)','number',amount,{min:100,max:999999,step:1,required:true});
   if(payment.status!=='paid')c.append(vw,button('Atualizar valor',run(async()=>{
    const n=Number(vi.value);if(!vi.reportValidity()||!Number.isInteger(n)||n<100||n>999999)throw Error('Informe um valor inteiro a partir de R$ 100.');
    amount=n;draw();
   }),'contrib-secondary'));
   if(state.pix&&payment.status!=='paid'){
    const box=el('div','','contrib-pix'),qr=el('div','','contrib-qr');
    let payload=state.pix.payloads[String(amount)]||null;
    const picker=el('div','','contrib-bank-picker');picker.hidden=true;
    const banks=[['nubank','Nubank'],['picpay','PicPay'],['inter','Inter'],['bb','Banco do Brasil'],['caixa','Caixa'],['itau','Itaú'],['bradesco','Bradesco'],['santander','Santander'],['other','Outro banco']];
    const [bankField,bank]=select('Banco para pagar',banks,'nubank');
    const copyPix=async()=>{
     if(!payload)throw Error('Aguarde a geração do Pix.');
     if(window.copyContributionPix)await window.copyContributionPix(payload);
     else if(navigator.clipboard)await navigator.clipboard.writeText(payload);
     else throw Error('Cópia indisponível neste navegador.');
     await call('intent',{month,amount});
    };
    const copy=button('Escolher banco e copiar Pix',()=>{
     picker.hidden=!picker.hidden;copy.setAttribute('aria-expanded',String(!picker.hidden));
    });
    copy.setAttribute('aria-expanded','false');
    const nativeBank=!!window.ContributionsBridge;
    const launch=button(nativeBank?'Copiar Pix e abrir banco':'Copiar Pix',run(async()=>{
     if(!payload)throw Error('Aguarde a geração do Pix.');
     const name=banks.find(b=>b[0]===bank.value)[1];
     if(nativeBank){
      let result;
      try{result=ContributionsBridge.copyAndOpenBank(bank.value,payload)}
      catch(_){await copyPix();message.textContent='Pix copiado. Abra '+name+' manualmente. Atualize o aplicativo para abertura direta.';return}
      if(result==='invalid'||result==='copy_failed')throw Error('Não foi possível copiar o Pix. Tente novamente.');
      message.textContent=result==='opened'?'Pix copiado. No banco, use Pix Copia e Cola.':
       result==='missing'?'Pix copiado. '+name+' não foi encontrado neste aparelho. Abra o banco manualmente.':
       result==='copied'?'Pix copiado. Abra seu banco manualmente.':'Pix copiado. Não foi possível abrir '+name+'. Abra o banco manualmente.';
      call('intent',{month,amount}).catch(()=>{});
     }else{
      await copyPix();
      message.textContent='Pix copiado. Abra '+name+' e use Pix Copia e Cola.';
     }
    }));
    const onlyCopy=button('Somente copiar Pix',run(async()=>{
     await copyPix();message.textContent='Pix copiado. Abra seu banco e cole em Pix Copia e Cola.';
    }),'contrib-secondary');
    picker.append(bankField,launch,onlyCopy,el('p','A confirmação acontece no aplicativo do banco. No navegador, abra o banco manualmente.','contrib-muted'));
    const paint=()=>{try{const code=qrcode(0,'M');code.addData(payload);code.make();qr.innerHTML=code.createSvgTag(4,4)}catch(e){qr.textContent='QR indisponível'}};
    if(payload)paint();else{
     copy.disabled=true;qr.textContent='Gerando Pix…';
     const requested=amount,requestedMonth=month;
     call('pix',{month:requestedMonth,amount:requested}).then(result=>{
      if(requested!==amount||requestedMonth!==month||!box.isConnected)return;
      payload=result.payload;paint();copy.disabled=false;
     }).catch(e=>{qr.textContent='Não foi possível gerar o Pix.';fail(e)});
    }
    box.append(qr,el('b','Pix · '+state.pix.merchant),el('p','Escaneie o QR Code ou copie o código Pix.','contrib-muted'));
    box.append(copy,picker);
    c.append(box);
   }else if(payment.status!=='paid')c.append(el('p','Pix ainda não configurado pela administração.','contrib-muted'));
   if(payment.status!=='paid'){
    const upload=el('label','Comprovante opcional (PDF, JPG ou PNG, até 2 MB)','contrib-field'),file=el('input');
    file.type='file';file.accept='application/pdf,image/jpeg,image/png';upload.append(file);c.append(upload);
    c.append(button('Informar que paguei',run(async()=>{
     let receipt;
     if(file.files[0]){
      const f=file.files[0];if(f.size>2*1024*1024)throw Error('Comprovante acima de 2 MB.');
      const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Falha ao ler arquivo.'));reader.readAsDataURL(f)});
      receipt={mime:f.type,data:String(url).split(',')[1]};
     }
     const result=await call('report',{month,amount,receipt});message.textContent=result.receiptValidated?'Comprovante validado pela IA. Pagamento registrado para conferência da gestão.':'Pagamento informado. Aguarde a confirmação do administrador.';await load()
    })));
   }
   c.append(el('p','O comprovante enviado será lido pela IA do Gemini para conferir beneficiário, valor e data. A confirmação baseada no documento pode ser revista pela gestão.','contrib-muted'));
   wrap.append(c);
   if(state.role==='admin'&&adminData)drawAdmin();
   wrap.append(message);
  }
  function renderVersions(panel){
   const refresh=async()=>{
    panel.replaceChildren(el('p','Carregando versões…','contrib-muted'));
    try{
     const data=await window.contributionApi('/api/versions/usage');
     panel.replaceChildren(el('h3','Versões em uso'),el('p','Dados informados pelo aplicativo ao acessar o servidor. Versões antigas podem aparecer como desconhecidas.','contrib-muted'));
     panel.append(button('Atualizar lista',refresh,'contrib-secondary'));
     const stats=el('div','','contrib-stats');
     for(const [label,value] of [['Ativos em 7 dias',data.active7],['Ativos em 30 dias',data.active30],['Sem versão informada',data.unknown]]){
      const s=el('div','','contrib-stat');s.append(el('strong',String(value)),el('span',label));stats.append(s);
     }
     panel.append(stats,el('p','Versão atual: '+data.latest.versionName));
     for(const v of data.versions)panel.append(el('p',v.versionName+' · '+v.users+' usuário(s) · '+v.devices+' instalação(ões)'));
     const date=t=>new Date(t*1000).toLocaleString('pt-BR');
     for(const u of data.users){
      const row=el('div','','contrib-stat');row.append(el('strong',u.name));
      if(!u.devices.length)row.append(el('span','Versão desconhecida'));
      for(const d of u.devices)row.append(el('span',d.version_name+(d.outdated?' · Desatualizada':'')+' · Último acesso: '+date(d.last_seen)));
      if(u.devices.some(d=>d.outdated)){
       const b=button('Avisar sobre atualização',async()=>{
        if(!confirm('Enviar aviso de atualização para '+u.name+'?'))return;
        b.disabled=true;
        try{await window.contributionApi('/api/versions/notice',{userId:u.id});b.textContent='Aviso enviado'}catch(e){b.disabled=false;fail(e)}
       },'contrib-secondary');row.append(b);
      }
      panel.append(row);
     }
    }catch(e){panel.replaceChildren(el('p',e.message,'contrib-muted'),button('Tentar novamente',refresh,'contrib-secondary'))}
   };refresh();
  }
  function drawAdmin(){
   const c=card('Gestão da contribuição','Confira os pagamentos em revisão e registre a data do crédito.');
   const members=adminData.users.filter(u=>u.role!=='admin'&&u.active);
   const panels={},nav=el('div','','contrib-tabs');nav.setAttribute('role','navigation');nav.setAttribute('aria-label','Gestão de contribuições');
   const choosePerson=async uid=>{
    const request=++personRequest;
    const result=await call('admin/history?id='+encodeURIComponent(uid)+'&year='+historyYear);
    if(request!==personRequest)return;
    selectedPerson=uid;historyData=result;adminTab='pessoas';draw();
   };
   const drawPage=key=>run(async()=>{
    adminTab=key;
    if(key==='pessoas'&&!selectedPerson&&adminData.users.length){
     await choosePerson(adminData.users[0].id);return;
    }
    draw();
   })();
   for(const [key,label] of [['resumo','Resumo'],['pagamentos','Pagamentos'],['pessoas','Pessoas'],['usuarios','Usuários e senhas'],['versoes','Versões em uso'],['sms','SMS'],['adicionar','Adicionar pessoa'],['prazos','Vencimentos'],['pix','Pix']]){
    const panel=el('div','','contrib-tab-panel');panel.hidden=key!==adminTab;panels[key]=panel;
    const tab=button(label,()=>drawPage(key),'contrib-tab');tab.setAttribute('aria-pressed',String(key===adminTab));nav.append(tab)
   }
   c.append(nav,...Object.values(panels));
   const summary=el('div','','contrib-stats');
   for(const [title,num] of [['Filhos ativos',members.length],['Pagos',members.filter(u=>u.status==='paid').length],['Em revisão',members.filter(u=>u.status==='review').length],['Pendentes',members.filter(u=>!u.status||u.status==='pending').length]]){
    const stat=el('div','','contrib-stat');stat.append(el('strong',String(num)),el('span',title));summary.append(stat)
   }
   panels.resumo.append(summary);
   if(adminTab==='versoes')renderVersions(panels.versoes);
   window.renderUserSecurity?.(panels.usuarios,adminData.users,state.userId);
   window.renderSmsStatus?.(panels.sms,()=>window.contributionApi('/api/recovery/status'),body=>window.contributionApi('/api/recovery/test-sms',body));
   const pagination=(panel,items,render,key)=>{
    const size=5,pages=Math.max(1,Math.ceil(items.length/size));
    let page=Math.min(window['contribPage_'+key]||0,pages-1);
    function refresh(){
     panel.replaceChildren();for(const u of items.slice(page*size,(page+1)*size))panel.append(render(u));
     if(!items.length)panel.append(el('p','Nenhum registro encontrado.','contrib-muted'));
     const bar=el('div','','contrib-pagination'),prev=button('Anterior',()=>{page--;window['contribPage_'+key]=page;refresh()},'contrib-secondary'),next=button('Próxima',()=>{page++;window['contribPage_'+key]=page;refresh()},'contrib-secondary');
     prev.disabled=page===0;next.disabled=page===pages-1;bar.append(prev,el('span','Página '+(page+1)+' de '+pages),next);panel.append(bar)
    }refresh()
   };
   const filters=el('div','','contrib-payment-filters');
   for(const [key,label] of [['pending','Aguardando aprovação'],['all','Todos os pagamentos']]){
    const b=button(label,()=>{paymentFilter=key;window.contribPage_payments=0;draw()},'contrib-secondary');
    b.setAttribute('aria-pressed',String(paymentFilter===key));filters.append(b);
   }
   const paymentList=el('div','','contrib-payment-list');panels.pagamentos.append(filters,paymentList);
   const visible=paymentFilter==='pending'?members.filter(u=>u.status==='review'):members;
   pagination(paymentList,[...visible].sort((a,b)=>Number(b.status==='review')-Number(a.status==='review')||a.name.localeCompare(b.name,'pt-BR')),u=>{
    const row=el('article','','contrib-person contrib-payment-card');const shown=displayStatus(u.status,u.deadline||adminData.deadline);row.append(el('b',u.name),el('span',statusText[shown],'contrib-badge '+shown));
    const [aw,ai]=field('Valor (R$)','number',u.amount||100,{min:Number(u.amount)===50?50:100,max:999999,step:1});row.append(aw);
    const intent=adminData.intents?.find(x=>x.user_id===u.id);
    if(u.status==='review')row.append(el('p','Confira o crédito no extrato antes de aprovar.','contrib-muted'));
    if(intent && u.status!=='paid')row.append(el('p','Pix iniciado no app · pagamento ainda não confirmado','contrib-muted'));
    const [dw,di]=field('Data do pagamento conferido','date',u.paid_date||new Date().toLocaleDateString('sv-SE'));
    row.append(dw);
    if(adminData.receipts?.includes(u.id)){
     const review=el('div','','contrib-receipt-review');
     row.append(receiptButton(u.id,month,ai,di,review),review);
    }
    row.append(button(u.status==='paid'?'Desfazer confirmação':'Aprovar pagamento',run(async()=>{
     const status=u.status==='paid'?'pending':'paid';
     if(status==='paid'&&!di.value){di.focus();throw Error('Informe a data do pagamento conferido.')}
     if(!confirm(status==='paid'?'Você conferiu o crédito no extrato de '+u.name+'?':'Desfazer sua confirmação e voltar para pendente?'))return;
     await call('admin/payment',{id:u.id,month,status,amount:Number(ai.value),paidDate:di.value||null});message.textContent='Registro atualizado.';await load()
    })));return row
   },'payments');
   const peopleWorkspace=el('div','','contrib-people-workspace');
   const directory=el('section','','contrib-directory'),profile=el('section','','contrib-profile');
   const search=el('input');search.type='search';search.placeholder='Buscar pessoa';search.setAttribute('aria-label','Buscar pessoa');
   search.value=personQuery;
   const list=el('div','','contrib-directory-list');
   directory.append(el('h3','Pessoas'),search,list);
   peopleWorkspace.append(directory,profile);panels.pessoas.append(peopleWorkspace);
   function drawList(){
    list.replaceChildren();
    const matches=adminData.users.filter(u=>(u.name+' '+(u.login||'')).toLocaleLowerCase('pt-BR').includes(personQuery.toLocaleLowerCase('pt-BR')));
    for(const u of matches){
     const b=button('',run(async()=>{selectedMonth=Number(month.slice(5,7))-1;historyYear=month.slice(0,4);await choosePerson(u.id)}),'contrib-directory-person'+(selectedPerson===u.id?' selected':''));
     b.setAttribute('aria-pressed',String(selectedPerson===u.id));
     b.append(el('strong',u.name),el('small',(u.login||'Conta temporária')+' · '+(u.active?'Ativo':'Suspenso')));
     list.append(b);
    }
    if(!matches.length)list.append(el('p','Nenhuma pessoa encontrada.','contrib-muted'));
   }
   search.oninput=()=>{personQuery=search.value;drawList()};drawList();
   const u=adminData.users.find(x=>x.id===selectedPerson);
   if(!u||!historyData){
    profile.append(el('p','Selecione uma pessoa para consultar o calendário.','contrib-muted'));
   }else{
    profile.append(el('span','FICHA DA PESSOA','contrib-kicker'),el('h3',u.name),el('p',(u.login||'Conta temporária')+' · '+(u.role==='admin'?'Administrador':'Filho'),'contrib-muted'));
    const [yw,yi]=field('Ano','number',historyYear,{min:2000,max:2100,step:1});
    profile.append(yw,button('Consultar ano',run(async()=>{
     if(!yi.reportValidity())return;
     historyYear=String(yi.value);await choosePerson(selectedPerson);
    }),'contrib-secondary'));
    if(u.role!=='admin'){
     const grid=el('div','','contrib-calendar contrib-year-calendar');
     const labels=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
     const detail=el('div','','contrib-history-detail');
     function showMonth(){
      const m=historyYear+'-'+String(selectedMonth+1).padStart(2,'0');
      const record=historyData.months.find(x=>x.month===m),due=historyData.deadlines[m];
      const status=record?.status||'pending',shown=displayStatus(status,due);
      detail.replaceChildren(el('h3',monthLabel(m)),el('span',statusText[shown],'contrib-badge '+shown));
      if(record?.paid_date)detail.append(el('p','Pagamento em '+record.paid_date.split('-').reverse().join('/'),'contrib-muted'));
      if(status==='paid'&&record?.updated)detail.append(el('p','Confirmado em '+new Date(record.updated*1000).toLocaleString('pt-BR'),'contrib-muted'));
      const formDue=el('form','','contrib-due-editor');
      const [dateWrap,dateInput]=field('Data de vencimento','date',due.due,{required:true,min:m+'-01',max:m+'-'+String(new Date(Number(historyYear),selectedMonth+1,0).getDate()).padStart(2,'0')});
      const [modeWrap,modeInput]=select('Controle',[['auto','Automático pela data'],['pending','Manter pendente'],['overdue','Marcar vencido']],due.mode||'auto');
      formDue.append(dateWrap,modeWrap,el('button','Salvar vencimento','contrib-btn'));
      formDue.onsubmit=e=>{e.preventDefault();run(async()=>{
       await call('admin/person-deadline',{id:selectedPerson,month:m,due:dateInput.value,mode:modeInput.value});
       message.textContent='Vencimento individual salvo.';await load();
      })()};
      detail.append(formDue);
      const [dw,di]=field('Data do pagamento conferido','date',record?.paid_date||new Date().toISOString().slice(0,10));
      const [aw,ai]=field('Valor (R$)','number',record?.amount||100,{min:Number(record?.amount)===50?50:100,max:999999,step:1});
      if(status==='review'){
       const review=el('div','','contrib-receipt-review');
       detail.append(receiptButton(selectedPerson,m,ai,di,review),review);
      }
      detail.append(aw,dw,button(status==='paid'?'Desfazer confirmação':'Confirmar recebimento',run(async()=>{
       if(!confirm(status==='paid'?'Desfazer sua confirmação?':'O crédito consta no extrato bancário?'))return;
       await call('admin/payment',{id:selectedPerson,month:m,status:status==='paid'?'pending':'paid',amount:Number(ai.value),paidDate:di.value});
       message.textContent='Histórico atualizado.';await load();
      })));
     }
     function drawMonths(){
      grid.replaceChildren();
      for(let i=0;i<12;i++){
       const m=historyYear+'-'+String(i+1).padStart(2,'0'),record=historyData.months.find(x=>x.month===m);
       const shown=displayStatus(record?.status||'pending',historyData.deadlines[m]);
       const b=button(labels[i]+' · '+(shown==='paid'?'Pago':shown==='review'?'Revisão':shown==='overdue'?'Vencido':'Pendente'),()=>{selectedMonth=i;drawMonths();showMonth()},'contrib-month '+shown+(selectedMonth===i?' current':''));
       b.setAttribute('aria-pressed',String(selectedMonth===i));grid.append(b);
      }
     }
     profile.append(el('h3','Calendário anual'),grid,detail);drawMonths();showMonth();
    }
    const access=el('details','','contrib-access');access.append(el('summary','Gerenciar acesso'));
    const [rw,ri]=select('Perfil',roles,u.role==='admin'?'admin':'filho');access.append(rw);
    access.append(button(u.active?'Salvar perfil':'Reativar acesso',run(async()=>{await call('admin/user',{id:u.id,role:ri.value,active:true});message.textContent='Acesso atualizado.';await load()})));
    if(u.active)access.append(button('Suspender',run(async()=>{if(!confirm('Suspender '+u.name+'?'))return;await call('admin/user',{id:u.id,role:ri.value,active:false});await load()}),'contrib-secondary'));
    if(u.id!=='admin'&&window.adminResetPassword)access.append(button('Redefinir senha temporária',run(async()=>{await window.adminResetPassword(u.id)}),'contrib-secondary'));
    access.append(button('Remover usuário',run(async()=>{if(!confirm('Remover o acesso de '+u.name+' permanentemente? O histórico financeiro será preservado.'))return;await call('admin/remove',{id:u.id});selectedPerson=null;historyData=null;message.textContent='Acesso removido.';await load()}),'contrib-secondary'));
    profile.append(access);
   }
   const form=el('form'),[nw,ni]=field('Nome','text','',{required:true,maxLength:100}),[lw,li]=field('Usuário','text','',{required:true,minLength:3,maxLength:32}),[pw,pi]=field('Senha inicial','password','',{required:true,minLength:10,maxLength:200}),[rw,ri]=select('Perfil',roles,'filho');
   pi.autocomplete='new-password';form.append(nw,lw,pw,rw,el('button','Adicionar pessoa','contrib-btn'));
   form.onsubmit=e=>{e.preventDefault();run(async()=>{await call('admin/user',{name:ni.value,login:li.value,password:pi.value,role:ri.value});message.textContent='Pessoa cadastrada.';await load()})()};
   panels.adicionar.append(form);
   const pf=el('form'),s=adminData.settings||{},[kw,ki]=field('Chave Pix','text',s.pix_key||'',{required:true,maxLength:77}),[nw2,ni2]=field('Nome do recebedor','text',s.merchant||'',{required:true,maxLength:25}),[cw,ci]=field('Cidade','text',s.city||'',{required:true,maxLength:15});
   pf.append(kw,nw2,cw,el('button','Salvar Pix','contrib-btn'));pf.onsubmit=e=>{e.preventDefault();run(async()=>{await call('admin/pix',{key:ki.value,merchant:ni2.value,city:ci.value});message.textContent='Pix configurado.';await load()})()};
   const df=el('form'),[dw,di]=field('Dia do vencimento mensal','number',adminData.dueDay||10,{required:true,min:1,max:28});
   df.append(dw,el('button','Salvar prazo padrão','contrib-btn'));df.onsubmit=e=>{e.preventDefault();run(async()=>{await call('admin/deadline',{day:Number(di.value)});message.textContent='Vencimento atualizado.';await load()})()};
   const imp=el('section','','contrib-card'),file=el('input'),result=el('p','','contrib-muted');
   file.type='file';file.accept='.ofx,application/x-ofx';file.setAttribute('aria-label','Extrato bancário OFX');
   const pasted=el('textarea');pasted.placeholder='Cole aqui o conteúdo do extrato OFX';pasted.rows=5;pasted.setAttribute('aria-label','Conteúdo OFX');const pasteLabel=el('label','Ou cole o conteúdo OFX','contrib-field');pasteLabel.append(pasted);
   let contents='';
   pasted.oninput=()=>{contents='';apply.disabled=true;result.textContent='';if(pasted.value)file.value=''};
   file.onchange=()=>{if(file.files[0])pasted.value='';contents='';result.textContent='';if(file.files[0]?.size>2*1024*1024){file.value='';result.textContent='Extrato acima de 2 MB.'}};
   const apply=button('Confirmar conciliação',run(async()=>{
    if(!contents||!confirm('Confirma os créditos encontrados no extrato importado?'))return;
    const res=await call('admin/import',{month,ofx:contents,apply:true});
    message.textContent=res.matches.length+' pagamento(s) conciliado(s).';await load();
   }));apply.disabled=true;
   imp.append(el('h3','Conciliar extrato OFX'),el('p','Selecione o extrato do mês. Só são associados créditos de R$ 100 ou mais com identificador Pix correspondente. Confira a prévia antes de confirmar.','contrib-muted'),file,pasteLabel,
    button('Examinar extrato',run(async()=>{
     if(!file.files[0]&&!pasted.value.trim())throw Error('Selecione um extrato OFX ou cole seu conteúdo.');
     contents=file.files[0]?await file.files[0].text():pasted.value.trim();if(contents.length>2*1024*1024)throw Error('Extrato acima de 2 MB.');const res=await call('admin/import',{month,ofx:contents,apply:false});
     result.textContent=res.matches.length+' correspondência(s): '+res.matches.map(x=>x.name+' · '+x.date).join(', ')+'. Sem associação: '+res.unmatched+'.';
     apply.disabled=!res.matches.length;
    })),result,apply);
   file.addEventListener('change',()=>{apply.disabled=true});
   const deadlinePanel=panels.prazos;
   deadlinePanel.append(el('h3','Vencimentos individuais'),el('p','Escolha a pessoa e o mês no seletor acima. O modo automático compara a data com hoje. Pagamentos confirmados permanecem pagos.','contrib-muted'));
   const options=members.map(u=>[u.id,u.name]);
   const [personWrap,personInput]=select('Pessoa',options,options[0]?.[0]||'');
   const editor=el('div'),formDue=el('form');
   function editDue(){
    const u=members.find(x=>x.id===personInput.value);
    editor.replaceChildren();if(!u)return;
    const [dateWrap,dateInput]=field('Data de vencimento','date',u.deadline.due,{required:true});
    dateInput.min=month+'-01';dateInput.max=month+'-'+String(new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate()).padStart(2,'0');
    const [modeWrap,modeInput]=select('Controle de vencimento',[['auto','Automático pela data'],['pending','Manter pendente'],['overdue','Marcar vencido']],u.deadline.mode||'auto');
    editor.append(dateWrap,modeWrap,el('p','Situação atual · '+statusText[displayStatus(u.status,u.deadline)],'contrib-muted'),
     el('button','Salvar vencimento individual','contrib-btn'));
    formDue.onsubmit=e=>{e.preventDefault();run(async()=>{
     await call('admin/person-deadline',{id:u.id,month,due:dateInput.value,mode:modeInput.value});
     message.textContent='Vencimento individual salvo.';await load();
    })()};
   }
   personInput.onchange=editDue;formDue.append(personWrap,editor);deadlinePanel.append(formDue);
   if(!members.length)deadlinePanel.append(el('p','Nenhuma pessoa ativa.','contrib-muted'));
   editDue();
   panels.pix.append(imp);
   deadlinePanel.append(el('h3','Prazo padrão para demais pessoas'),df);
   panels.pix.append(pf,el('p','Confira o crédito no extrato antes de confirmar o recebimento.','contrib-muted'));wrap.append(c);
  }
  wrap.append(el('p','Carregando cartela…','contrib-muted'));
  try{await load()}catch(e){wrap.replaceChildren(message);fail(e)}
 };
})();

/* Refresh the private reminder inbox while the app is open. */
(() => {
 let busy=false;
 async function sync(){
  if(busy||!window.CloudSync?.configured()||!window.contributionApi)return;
  busy=true;
  try{
   const data=await contributionApi('/api/contributions/me');
   if(window.MonthlyNotifications)MonthlyNotifications.schedule(JSON.stringify(data.reminderPlan||[]));
   if(data.role==='admin')return;
   for(const r of data.reminders||[]){
    if(r.read_at)continue;
    const key='ase:monthly-alert:'+data.userId+':'+r.month+':'+r.threshold;
    if(localStorage.getItem(key))continue;
    if(!window.MonthlyNotifications&&('Notification' in window)&&Notification.permission==='granted'){
     const title='Mensalidade · Asé Kwe Kesan',options={body:'Vencimento em '+r.due_date.split('-').reverse().join('/')+'.',tag:key};
     try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.showNotification(title,options);else new Notification(title,options);localStorage.setItem(key,'1')}catch(_){}
    }
   }
  }catch(_){}finally{busy=false}
 }
 window.refreshMonthlyNotifications=sync;
 window.enableMonthlyAlerts=async()=>{
  if(window.MonthlyNotifications){MonthlyNotifications.enable();return}
  if(!('Notification' in window))throw Error('Notificações não disponíveis neste navegador.');
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw Error('Permissão de notificações não concedida.');
  await sync();
 };
 window.addEventListener('DOMContentLoaded',()=>{setTimeout(sync,1500);setInterval(sync,300000)});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
})();
