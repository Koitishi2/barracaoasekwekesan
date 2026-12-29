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
  const updateVisibility = () => {
    if (button) button.hidden = standalone();
    if (standalone() && help) help.hidden = true;
  };
  updateVisibility();
  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', updateVisibility);
  window.addEventListener('pageshow', updateVisibility);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); promptEvent = event; updateVisibility();
  });
  window.addEventListener('appinstalled', () => {
    if (button) button.hidden = true;
    if (help) help.hidden = true;
    promptEvent = null;
  });
  const share = document.getElementById('pwaShare');
  const steps = document.getElementById('pwaInstallList');
  const status = document.getElementById('pwaInstallStatus');
  const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\//i.test(navigator.userAgent);
  const canonical = new URL('./', location.href).href;
  share?.addEventListener('click', async () => {
    try {
      if (navigator.share) await navigator.share({title:'Asé Kwe Kesan', url:canonical});
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(canonical);
        if (status) status.textContent = 'Link copiado.';
      } else if (status) status.textContent = 'Copie o endereço exibido na barra do navegador.';
    } catch (e) {
      if (e.name !== 'AbortError' && status) status.textContent = 'Use o menu do navegador para compartilhar o endereço.';
    }
  });
  button?.addEventListener('click', async () => {
    if (standalone()) return;
    if (promptEvent) {
      const event = promptEvent; promptEvent = null;
      try {
        await event.prompt();
        const choice = await event.userChoice;
        if (choice?.outcome === 'accepted') return;
      } catch (_) { /* show manual instructions */ }
    }
    if (!help) return;
    const title = document.getElementById('pwaInstallTitle');
    const intro = document.getElementById('pwaInstallSteps');
    if (title) title.textContent = isIOS ? 'Adicionar ao iPhone ou iPad' : 'Instalar aplicativo web';
    if (intro) intro.textContent = isIOS
      ? (inApp ? 'Abra este endereço no Safari para adicionar o ícone.' : 'O iOS pede confirmação para criar o ícone.')
      : 'Use o menu do navegador para adicionar o aplicativo.';
    const items = isIOS
      ? [...(inApp ? ['Copie ou compartilhe o link e abra no Safari.'] : []),
         'Toque em Compartilhar (□↑).', 'Escolha “Adicionar à Tela de Início”.', 'Toque em “Adicionar”.']
      : ['Abra o menu do navegador.', 'Escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.'];
    if (steps) {
      steps.replaceChildren(...items.map(t => {
        const li = document.createElement('li'); li.textContent = t; return li;
      }));
    }
    if (share) {
      share.hidden = !isIOS || !inApp;
      share.textContent = navigator.share ? 'Compartilhar link' : 'Copiar link';
    }
    if (status) status.textContent = '';
    help.hidden = false; close?.focus();
  });
  const closeHelp = () => { if (help) help.hidden = true; button?.focus(); };
  close?.addEventListener('click', closeHelp);
  help?.addEventListener('click', event => { if (event.target === help) closeHelp(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && help && !help.hidden) closeHelp();
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(error => console.warn('Cache offline indisponível:', error)));
  }
})();
