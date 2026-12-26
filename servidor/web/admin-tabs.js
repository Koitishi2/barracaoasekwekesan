'use strict';
(() => {
 let placeholders=[];
 window.openAdminTabs=()=>{
  if(placeholders.length)return;
  const admin=document.getElementById('admin'),contrib=document.getElementById('contributionSite');
  const suggestions=document.getElementById('suggestions').closest('section');
  const keys=document.querySelector('.admin-settings');
  const catalog=document.getElementById('songs').closest('section');
  const entries=[['Cartelas',contrib],['Acervo',catalog],['Revisões',suggestions],['Transcrição',keys]];
  const nav=document.createElement('nav');nav.className='admin-tabs';nav.setAttribute('aria-label','Áreas do painel');
  const panels=[];
  function show(i){
   panels.forEach((p,j)=>{p.hidden=i!==j;nav.children[j].setAttribute('aria-pressed',String(i===j))});
  }
  entries.forEach(([label,node],i)=>{
   const marker=document.createComment('admin original');node.before(marker);placeholders.push([marker,node]);
   const panel=document.createElement('div');panel.className='admin-tab-panel';panel.append(node);panels.push(panel);
   const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=()=>show(i);nav.append(button);
  });
  admin.append(nav,...panels);show(0);
  placeholders.push([null,nav],...panels.map(p=>[null,p]));
 };
 window.closeAdminTabs=()=>{
  for(const [marker,node] of placeholders){if(marker){marker.replaceWith(node)}else node.remove()}
  placeholders=[];
 };
})();
