
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.value='';this.classList={add(){}}}
 addEventListener(){}
 append(...x){this.children.push(...x)} prepend(...x){this.children.unshift(...x)}
 replaceChildren(...x){this.children=x} setAttribute(k,v){this.attrs[k]=v}
}
function all(n){return [n,...n.children.flatMap(all)]}
async function test(file,native){
 const calls=[],copied=[],opened=[];
 const window={addEventListener(){},copyContributionPix:async x=>copied.push(x)};
 if(native)window.ContributionsBridge={openBank:id=>{opened.push(id);return id==='nubank'}};
 const context={window,ContributionsBridge:window.ContributionsBridge,document:{createElement:t=>new Element(t),addEventListener(){}},navigator:{},qrcode:()=>({addData(){},make(){},createSvgTag(){return ''}}),Intl,Date,Set,Number,String,Error,Promise,setTimeout(){},setInterval(){}};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),context);
 const root=new Element('root');
 await window.renderContributions(root,async(path,body)=>{
  calls.push([path,body]);
  if(path.includes('/me?'))return {role:'member',payment:{status:'pending',amount:100},monthlyPaid:[],pix:{merchant:'Casa',payloads:{'100':'PIX-TEST'}}};
  return {};
 });
 const find=t=>all(root).find(e=>e.textContent===t);
 const choose=find('Escolher banco e copiar Pix');assert.ok(choose);
 choose.onclick();assert.equal(choose.attrs['aria-expanded'],'true');
 await find('Copiar Pix e abrir banco').onclick();
 assert.deepEqual(copied,['PIX-TEST']);
 assert.ok(calls.some(([p])=>p.endsWith('/intent')));
 assert.deepEqual(opened,native?['nubank']:[]);
 const bank=all(root).find(e=>e.tag==='select'&&e.children.some(o=>o.value==='picpay'));
 assert.ok(bank);
 for(const id of ['picpay','inter']){
  bank.value=id;await find('Copiar Pix e abrir banco').onclick();
  if(native)assert.equal(opened.at(-1),id);
 }

}
(async()=>{for(const file of ['android/app/src/main/assets/contributions-ui.js','servidor/web/contributions-ui.js'])for(const native of [false,true])await test(file,native);console.log('Pix: seleção, cópia, intenção e abertura simulada OK')})().catch(e=>{console.error(e);process.exitCode=1});

async function testReceipt(file){
 const calls=[];let approved=false;
 const window={addEventListener(){}};
 const context={window,document:{createElement:t=>new Element(t),addEventListener(){}},navigator:{},Intl,Date,Set,Number,String,Error,Promise,URL,Blob,atob,Uint8Array,confirm:()=>approved,setTimeout(){},setInterval(){}};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),context);
 const root=new Element('root');
 await window.renderContributions(root,async(path,body)=>{
  calls.push([path,body]);
  if(path.includes('/me?'))return {role:'admin',payment:{status:'pending',amount:100},monthlyPaid:[]};
  if(path.includes('/admin/list?'))return {users:[{id:'person1',name:'Maria',role:'member',active:true,status:'review',amount:100,deadline:{due:'2026-12-10'}}],receipts:['person1'],intents:[],deadline:{}};
  if(path.includes('/admin/history?'))return {months:[],deadlines:Object.fromEntries(Array.from({length:12},(_,i)=>{const m=String(i+1).padStart(2,'0');const y=new Date().getFullYear();return [y+'-'+m,{due:y+'-'+m+'-10'}]}))};
  if(path.includes('/admin/receipt?'))return {mime:'image/png',data:'YWJj',analysis:{available:true,beneficiaryMatch:true,amount:150,date:'2026-12-23',suggested:true,warnings:[]}};
  return {};
 });
 const find=t=>all(root).find(e=>e.textContent===t);
 if(!find('Pagamentos'))console.log('DEBUG',all(root).map(x=>x.textContent).filter(Boolean).slice(0,12));
 await find('Pagamentos').onclick();
 await find('Ler comprovante Pix').onclick();
 const amountLabel=find('Valor (R$)'),dateLabel=find('Data do pagamento conferido');
 assert.equal(amountLabel.children[0].value,'150');
 assert.equal(dateLabel.children[0].value,'2026-12-23');
 await find('Confirmar recebimento').onclick();
 assert.equal(calls.filter(([p])=>p.endsWith('/admin/payment')).length,0);
 approved=true;await find('Confirmar recebimento').onclick();
 const payment=calls.find(([p])=>p.endsWith('/admin/payment'))[1];
 assert.equal(payment.amount,150);assert.equal(payment.paidDate,'2026-12-23');assert.equal(payment.status,'paid');
}
(async()=>{for(const f of ['android/app/src/main/assets/contributions-ui.js','servidor/web/contributions-ui.js','servidor/web/mobile/contributions-ui.js'])await testReceipt(f);console.log('Comprovante: leitura, preenchimento, cancelamento e confirmação simulados OK')})().catch(e=>{console.error(e);process.exitCode=1});
