'use strict';
(() => {
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 const button=(label,fn,cls='contrib-btn')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b};
 const field=(label,type,value='',opts={})=>{const wrap=el('label',label,'contrib-field'),input=el('input');input.type=type;input.value=value??'';Object.assign(input,opts);wrap.append(input);return [wrap,input]};
 const select=(label,values,value)=>{const wrap=el('label',label,'contrib-field'),input=el('select');values.forEach(([v,t])=>{const o=el('option',t);o.value=v;input.append(o)});input.value=value;wrap.append(input);return [wrap,input]};
 const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
 const monthLabel=v=>{const [y,m]=v.split('-').map(Number);return new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric'}).format(new Date(y,m-1,15))};
 const statusText={pending:'Pendente',review:'Aguardando confirmação',paid:'Pago'};
 const roles=[['filho','Filho'],['admin','Administrador']];
 window.renderContributions=async function(root,api){
  let month=monthNow(),state=null,amount=100,adminData=null,serial=0,adminTab='resumo';
  root.replaceChildren();
  const wrap=el('div','','contrib-wrap');root.append(wrap);
  const message=el('p','','contrib-message');message.setAttribute('role','status');
  const call=async(path,body)=>api('/api/contributions/'+path,body);
  const fail=e=>{message.textContent=e.message||'Não foi possível concluir.'};
  const run=fn=>async()=>{try{await fn()}catch(e){fail(e)}};
  function card(title,subtitle=''){const c=el('section','','contrib-card');c.append(el('h2',title));if(subtitle)c.append(el('p',subtitle,'contrib-muted'));return c}
  async function load(){
   const ticket=++serial;
   const data=await call('me?month='+month);if(ticket!==serial)return;
   state=data;amount=Number(data.payment.amount)||100;
   if(data.role==='admin')adminData=await call('admin/list?month='+month);
   if(ticket===serial)draw();
  }
  function draw(){
   wrap.replaceChildren();
   const hero=el('section','','contrib-hero');
   hero.append(el('span','BARRACÃO · ÁREA RESERVADA','contrib-kicker'),el('h1','Contribuição mensal'),el('p','Acompanhe sua cartela de ajuda ao barracão.'));
   wrap.append(hero);
   const [mwrap,minput]=field('Mês de referência','month',month,{required:true});
   minput.onchange=run(async()=>{if(minput.value){month=minput.value;await load()}});
   wrap.append(mwrap);
   if(state.role==='admin'&&adminData){drawAdmin();wrap.append(message);return}
   const payment=state.payment, c=card('Minha cartela',monthLabel(month));
   const badge=el('span',statusText[payment.status]||'Pendente','contrib-badge '+payment.status);c.append(badge);
   c.append(el('p','Olá, '+state.name+'. A contribuição é de R$ 100. Se precisar, escolha R$ 50.'));
   const choices=el('div','','contrib-choices');
   for(const a of [100,50]){const b=button('R$ '+a+',00',()=>{amount=a;draw()},'contrib-choice'+(amount===a?' selected':''));b.setAttribute('aria-pressed',String(amount===a));choices.append(b)}
   c.append(choices);
   if(state.pix){
    const box=el('div','','contrib-pix'),qr=el('div','','contrib-qr');
    try{const code=qrcode(0,'M');code.addData(state.pix.payloads[String(amount)]);code.make();qr.innerHTML=code.createSvgTag(4,4)}catch(e){qr.textContent='QR indisponível'}
    box.append(qr,el('b','Pix · '+state.pix.merchant),el('p','Escaneie o QR Code ou copie o código Pix.','contrib-muted'));
    box.append(button('Copiar Pix',run(async()=>{await navigator.clipboard.writeText(state.pix.payloads[String(amount)]);message.textContent='Código Pix copiado.'})));
    c.append(box);
   }else c.append(el('p','Pix ainda não configurado pela administração.','contrib-muted'));
   if(payment.status!=='paid')c.append(button('Informar que paguei',run(async()=>{await call('report',{month,amount});message.textContent='Pagamento informado. Aguarde a confirmação do administrador.';await load()})));
   c.append(el('p','O administrador confirma o recebimento. Informar pagamento não comprova a transferência.','contrib-muted'));
   wrap.append(c);
   if(state.role==='admin'&&adminData)drawAdmin();
   wrap.append(message);
  }
  function drawAdmin(){
   const c=card('Painel do administrador','Somente administradores podem gerenciar pessoas e confirmar pagamentos.');
   const members=adminData.users.filter(u=>u.role!=='admin'&&u.active);
   const summary=el('div','','contrib-stats');
   for(const [title,num] of [['Filhos ativos',members.length],['Pagos',members.filter(u=>u.status==='paid').length],['Pendentes',members.filter(u=>u.status!=='paid').length]]){
    const stat=el('div','','contrib-stat');stat.append(el('strong',String(num)),el('span',title));summary.append(stat)
   }
   const panels={},nav=el('nav','','contrib-tabs');nav.setAttribute('aria-label','Assuntos da contribuição');
   for(const [key,label] of [['resumo','Resumo'],['pagamentos','Pagamentos'],['pessoas','Pessoas e acessos'],['pix','Configurar Pix']]){
    const panel=el('div','','contrib-tab-panel');panel.hidden=key!==adminTab;panels[key]=panel;
    const tab=button(label,()=>{adminTab=key;for(const [k,p] of Object.entries(panels))p.hidden=k!==key;for(const t of nav.children)t.setAttribute('aria-pressed',String(t===tab))},'contrib-tab');
    tab.setAttribute('aria-pressed',String(key===adminTab));nav.append(tab)
   }
   c.append(nav,...Object.values(panels));panels.resumo.append(summary);
   panels.pagamentos.append(el('h3','Pagamentos do mês'));
   for(const u of members){
    const row=el('article','','contrib-person');row.append(el('b',u.name),el('span',statusText[u.status]||'Pendente','contrib-badge '+(u.status||'pending')));
    const [aw,ai]=select('Valor',[['100','R$ 100,00'],['50','R$ 50,00']],String(u.amount||100));
    row.append(aw,button(u.status==='paid'?'Voltar para pendente':'Confirmar pagamento',run(async()=>{
     const status=u.status==='paid'?'pending':'paid';
     if(!confirm((status==='paid'?'Confirmar recebimento de ':'Marcar como pendente ')+u.name+'?'))return;
     await call('admin/payment',{id:u.id,month,status,amount:Number(ai.value)});message.textContent='Registro atualizado.';await load()
    })));
    panels.pagamentos.append(row)
   }
   if(!members.length)panels.pagamentos.append(el('p','Nenhum filho ativo cadastrado.','contrib-muted'));
   const details=el('div');details.append(el('h3','Gerenciar pessoas e acessos'));
   for(const u of adminData.users){
    const row=el('article','','contrib-person');row.append(el('b',u.name),el('p',(u.login||'Sem login')+' · '+(u.role==='admin'?'Administrador':'Filho')+(u.active?'':' · acesso suspenso'),'contrib-muted'));
    const [rw,ri]=select('Perfil',roles,u.role==='admin'?'admin':'filho');row.append(rw);
    row.append(button(u.active?'Salvar perfil':'Reativar acesso',run(async()=>{await call('admin/user',{id:u.id,role:ri.value,active:true});message.textContent='Acesso atualizado.';await load()})));
    if(u.active)row.append(button('Suspender acesso',run(async()=>{if(!confirm('Suspender acesso de '+u.name+'?'))return;await call('admin/user',{id:u.id,role:ri.value,active:false});message.textContent='Acesso suspenso.';await load()}),'contrib-secondary'));
    details.append(row)
   }
   const form=el('form'),[nw,ni]=field('Nome','text','',{required:true,maxLength:100}),[lw,li]=field('Usuário','text','',{required:true,minLength:3,maxLength:32}),[pw,pi]=field('Senha inicial','password','',{required:true,minLength:10,maxLength:200}),[rw,ri]=select('Perfil',roles,'filho');
   pi.autocomplete='new-password';const submit=el('button','Adicionar pessoa','contrib-btn');form.append(nw,lw,pw,rw,submit);
   form.onsubmit=e=>{e.preventDefault();run(async()=>{await call('admin/user',{name:ni.value,login:li.value,password:pi.value,role:ri.value});message.textContent='Pessoa cadastrada.';await load()})()};
   details.append(el('h3','Adicionar pessoa'),form);panels.pessoas.append(details);
   const pix=el('div');pix.append(el('h3','Configurar Pix'));
   const pf=el('form'),s=adminData.settings||{},[kw,ki]=field('Chave Pix','text',s.pix_key||'',{required:true,maxLength:77}),[nw2,ni2]=field('Nome do recebedor','text',s.merchant||'',{required:true,maxLength:25}),[cw,ci]=field('Cidade','text',s.city||'',{required:true,maxLength:15});
   pf.append(kw,nw2,cw,el('button','Salvar Pix','contrib-btn'));pf.onsubmit=e=>{e.preventDefault();run(async()=>{await call('admin/pix',{key:ki.value,merchant:ni2.value,city:ci.value});message.textContent='Pix configurado.';await load()})()};pix.append(pf);panels.pix.append(pix);wrap.append(c);
  }
  wrap.append(el('p','Carregando cartela…','contrib-muted'));
  try{await load()}catch(e){wrap.replaceChildren(message);fail(e)}
 };
})();
