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
  if (isAndroid && apk) {
    apk.hidden = false;
    fetch('/updates/latest.json', { cache: 'no-store' }).then(response => {
      if (!response.ok) throw new Error('Manifesto do APK indisponível.');
      return response.json();
    }).then(release => {
      const target = new URL(release.apkUrl, location.origin);
      if (target.origin !== location.origin || !target.pathname.startsWith('/updates/')) throw new Error('Endereço do APK inválido.');
      apk.href = target.pathname;
      apk.download = target.pathname.split('/').pop();
      apk.textContent = 'Baixar APK para Android · v' + release.versionName;
    }).catch(() => { apk.href = '/'; apk.textContent = 'Ver download do APK Android'; });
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
