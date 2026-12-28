'use strict';
(() => {
  const button = document.getElementById('pwaInstall');
  const help = document.getElementById('pwaInstallHelp');
  const close = document.getElementById('pwaInstallClose');
  const apk = document.getElementById('androidApkDownload');
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  let promptEvent = null;
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);
  if (apk) {
    apk.hidden = false;
    const base='https://github.com/Koitishi2/barracaoasekwekesan/releases';
    apk.href=base+'/latest';apk.removeAttribute('download');
    fetch('https://api.github.com/repos/Koitishi2/barracaoasekwekesan/releases/latest',{cache:'no-store'})
      .then(r=>{if(!r.ok)throw Error('release');return r.json()})
      .then(r=>{
        const m=/^android-v(0\.0\.[0-9]+)$/.exec(r.tag_name||'');if(!m||r.draft||r.prerelease)throw Error('tag');
        const name='ase-kwe-kesan-'+m[1]+'.apk',url=base+'/download/'+r.tag_name+'/'+name;
        if(!r.assets.some(a=>a.name===name&&a.browser_download_url===url))throw Error('asset');
        apk.href=url;apk.textContent='Baixar APK para Android · v'+m[1];
      }).catch(()=>{apk.textContent='Consultar APK no GitHub'});
  }
  if (standalone()) button?.setAttribute('hidden', '');
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptEvent = event; if (button) button.hidden = false; });
  window.addEventListener('appinstalled', () => { if (button) button.hidden = true; if (help) help.hidden = true; });
  button?.addEventListener('click', async () => {
    if (promptEvent) {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      promptEvent = null;
      if (choice?.outcome === 'accepted') { button.hidden = true; return; }
    }
    if (help) {
      help.querySelector('#pwaInstallSteps').textContent = isIOS
        ? 'No Safari, toque em Compartilhar (quadrado com seta para cima), escolha “Adicionar à Tela de Início” e confirme em “Adicionar”.'
        : 'Abra o menu do navegador e escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.';
      help.hidden = false;
      help.querySelector('#pwaInstallClose')?.focus();
    }
  });
  close?.addEventListener('click', () => { help.hidden = true; button?.focus(); });
  help?.addEventListener('click', event => { if (event.target === help) help.hidden = true; });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(error => console.warn('Cache offline indisponível:', error)));
  }
})();
