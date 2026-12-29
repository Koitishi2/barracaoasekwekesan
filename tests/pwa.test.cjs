const {test}=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const source=fs.readFileSync('servidor/web/mobile/pwa.js','utf8');
function setup(ua,standalone=false){
 const els={}, events={};
 for(const id of ['pwaInstall','pwaInstallHelp','pwaInstallClose','pwaShare','pwaInstallList','pwaInstallStatus','pwaInstallTitle','pwaInstallSteps']){
  els[id]={hidden:id==='pwaInstallHelp',handlers:{},addEventListener(k,f){this.handlers[k]=f},focus(){},replaceChildren(...x){this.children=x}};
 }
 const document={getElementById:id=>els[id],createElement:()=>({}),addEventListener(){}};
 const navigator={userAgent:ua,platform:'',standalone};
 const window={navigator,matchMedia:()=>({matches:false}),addEventListener:(k,f)=>events[k]=f};
 vm.runInNewContext(source,{document,navigator,window,location:{href:'https://example.org/mobile/'},URL,console,fetch:()=>Promise.reject(Error())});
 return {els,events};
}
test('iPhone shows manual steps',async()=>{const {els}=setup('iPhone Safari');await els.pwaInstall.handlers.click();assert.equal(els.pwaInstallHelp.hidden,false);assert.equal(els.pwaInstallList.children.length,3)});
test('in-app browser offers link sharing',async()=>{const {els}=setup('iPhone WhatsApp');await els.pwaInstall.handlers.click();assert.equal(els.pwaShare.hidden,false);assert.equal(els.pwaInstallList.children.length,4)});
test('standalone hides install',()=>assert.equal(setup('iPhone',true).els.pwaInstall.hidden,true));
test('Android uses native prompt',async()=>{const {els,events}=setup('Android');let called=false;events.beforeinstallprompt({preventDefault(){},prompt(){called=true},userChoice:Promise.resolve({outcome:'accepted'})});await els.pwaInstall.handlers.click();assert.equal(called,true);assert.equal(els.pwaInstallHelp.hidden,true)});
