'use strict';
(() => {
  const API = '';
  const META_KEY = 'ase-kwe:web-recordings:v1';
  const SESSION_KEY = 'ase-kwe:web-session:v1';
  const DB_NAME = 'ase-kwe-kesan-web';
  const DB_VERSION = 1;
  const AUDIO_STORE = 'audio';
  const CATEGORIES = ['Exu', 'Pombagira', 'Preto Velho', 'Ritos', 'Orixá', 'Vodum', 'Outros'];
  let token = '', accountName = '', entries = [], dbPromise, recorder = null, mediaStream = null;
  let chunks = [], monitorStream = null, monitorContext = null, monitorFrame = 0;
  const objectUrls = new Map();

  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}');
    token = session.token || '';
    accountName = session.name || '';
    entries = JSON.parse(localStorage.getItem(META_KEY) || '[]');
  } catch (_) { token = ''; accountName = ''; entries = []; }

  const emit = (type, message, extra = {}) => window.recordingEvent?.({ type, message, ...extra });
  const cloud = (type, message, extra = {}) => window.cloudEvent?.({ type, message, ...extra });
  const persistEntries = () => localStorage.setItem(META_KEY, JSON.stringify(entries));
  const upsert = value => {
    const at = entries.findIndex(item => item.id === value.id);
    if (at < 0) entries.unshift(value); else entries[at] = value;
    entries.sort((a, b) => Number(b.created || 0) - Number(a.created || 0));
    persistEntries();
    return value;
  };
  const getEntry = id => entries.find(item => item.id === id) || {};
  const getDb = () => {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(AUDIO_STORE)) request.result.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Armazenamento local indisponível.'));
    });
    return dbPromise;
  };
  async function putAudio(id, blob) {
    const db = await getDb();
    await new Promise((resolve, reject) => {
      const request = db.transaction(AUDIO_STORE, 'readwrite').objectStore(AUDIO_STORE).put({ id, blob });
      request.onsuccess = resolve; request.onerror = () => reject(request.error);
    });
    if (objectUrls.has(id)) URL.revokeObjectURL(objectUrls.get(id));
    objectUrls.set(id, URL.createObjectURL(blob));
  }
  async function getAudio(id) {
    if (objectUrls.has(id)) {
      const response = await fetch(objectUrls.get(id));
      return response.blob();
    }
    const db = await getDb();
    const record = await new Promise((resolve, reject) => {
      const request = db.transaction(AUDIO_STORE).objectStore(AUDIO_STORE).get(id);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    if (!record?.blob) return null;
    objectUrls.set(id, URL.createObjectURL(record.blob));
    return record.blob;
  }
  async function hydrateAudio() {
    try {
      const db = await getDb();
      const rows = await new Promise((resolve, reject) => {
        const request = db.transaction(AUDIO_STORE).objectStore(AUDIO_STORE).getAll();
        request.onsuccess = () => resolve(request.result || []); request.onerror = () => reject(request.error);
      });
      for (const item of rows) if (item.blob && !objectUrls.has(item.id)) objectUrls.set(item.id, URL.createObjectURL(item.blob));
      window.refreshLocalCantoCards?.();
    } catch (error) { console.warn('Não foi possível carregar os áudios locais:', error); }
  }
  const ready = hydrateAudio();
  window.browserBridgeReady = ready;
  window.addEventListener('pagehide', () => {
    stopLevelMonitor();
    for (const url of objectUrls.values()) URL.revokeObjectURL(url);
    objectUrls.clear();
  });

  function pcmWav(samples, sampleRate = 16000) {
    const out = new ArrayBuffer(44 + samples.length * 2), view = new DataView(out);
    const ascii = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
    ascii(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); ascii(8, 'WAVE');
    ascii(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    ascii(36, 'data'); view.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) {
      const value = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + i * 2, value < 0 ? value * 32768 : value * 32767, true);
    }
    return new Blob([out], { type: 'audio/wav' });
  }
  async function toWav(blob) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('Este Safari não oferece conversão de áudio para transcrição.');
    const context = new Audio();
    try {
      const decoded = await context.decodeAudioData((await blob.arrayBuffer()).slice(0));
      if (!decoded.duration || decoded.duration > 600) throw new Error('O áudio pode ter até 10 minutos.');
      const input = decoded.getChannelData(0), length = Math.ceil(decoded.duration * 16000), output = new Float32Array(length);
      const ratio = decoded.sampleRate / 16000;
      for (let i = 0; i < length; i++) {
        const position = i * ratio, left = Math.floor(position), mix = position - left;
        output[i] = input[left] * (1 - mix) + (input[Math.min(left + 1, input.length - 1)] || 0) * mix;
      }
      return { blob: pcmWav(output), duration: decoded.duration };
    } finally { await context.close().catch(() => {}); }
  }
  function randomId() {
    const data = new Uint8Array(16); crypto.getRandomValues(data);
    return [...data].map(value => value.toString(16).padStart(2, '0')).join('');
  }
  async function saveAudioBlob(inputBlob, title, source) {
    const id = randomId(), now = Date.now();
    emit('importing', source === 'microphone' ? 'Preparando a gravação…' : 'Preparando o áudio importado…');
    const converted = await toWav(inputBlob);
    const item = { id, title: String(title || 'Gravação').slice(0, 120), created: now, updated: now,
      schemaVersion: 1, syncState: 'local', duration: converted.duration, source, status: 'transcribing',
      rows: [], text: '', published: false, error: '' };
    upsert(item); await putAudio(id, converted.blob);
    emit('saved', 'Áudio salvo. Transcrição em andamento.', { id });
    transcribe(id);
    return id;
  }
  async function transcribe(id) {
    const item = getEntry(id); if (!item.id) return;
    upsert({ ...item, status: 'transcribing', error: '' });
    emit('transcribing', 'Enviando áudio ao servidor para transcrição aprimorada.');
    try {
      const blob = await getAudio(id);
      if (!blob) throw new Error('Áudio local indisponível.');
      const response = await fetch(API + '/api/transcribe', { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: blob, cache: 'no-store' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'A transcrição não foi concluída.');
      upsert({ ...getEntry(id), status: result.rows?.length ? 'ready' : 'pending', rows: result.rows || [], rawRows: result.rows || [], text: result.text || '',
        transcriptionEngine: result.engine || 'server', error: result.rows?.length ? '' : 'Nenhuma fala foi reconhecida. Edite os versos manualmente.', updated: Date.now() });
      emit('ready', 'Transcrição concluída no servidor. Revise os versos.');
    } catch (error) {
      upsert({ ...getEntry(id), status: 'pending', error: error.message || 'Falha na transcrição. O áudio continua salvo.', updated: Date.now() });
      emit('error', error.message || 'Falha na transcrição. O áudio continua salvo.');
    }
  }
  async function importFile(file) {
    if (!file) return;
    try { await saveAudioBlob(file, file.name.replace(/\.[^.]+$/, '') || 'Áudio importado', 'import'); }
    catch (error) { emit('error', error.message || 'Não foi possível importar o áudio.'); }
  }
  let filePicker;
  function getPicker() {
    if (filePicker) return filePicker;
    filePicker = document.createElement('input'); filePicker.type = 'file'; filePicker.accept = 'audio/*,.m4a,.wav,.mp3,.aac,.ogg,.opus'; filePicker.hidden = true;
    filePicker.addEventListener('change', () => { const file = filePicker.files?.[0]; filePicker.value = ''; if (file) importFile(file); });
    document.body.append(filePicker); return filePicker;
  }
  async function startRecording() {
    if (recorder && recorder.state !== 'inactive') return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { emit('error', 'Gravação pelo microfone não é compatível com este navegador. Use Importar áudio.'); return; }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
      const mimeType = types.find(type => MediaRecorder.isTypeSupported?.(type));
      recorder = mimeType ? new MediaRecorder(mediaStream, { mimeType }) : new MediaRecorder(mediaStream);
      chunks = []; recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
      recorder.onerror = () => { emit('error', 'Falha ao gravar. Confira a permissão de microfone do Safari.'); stopRecording(); };
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/mp4' });
        mediaStream?.getTracks().forEach(track => track.stop()); mediaStream = null; recorder = null; chunks = [];
        if (blob.size) await saveAudioBlob(blob, 'Gravação '+new Date().toLocaleString('pt-BR'), 'microphone').catch(error => emit('error', error.message));
      };
      recorder.start(1000); emit('recording', 'Gravando…');
    } catch (_) { mediaStream?.getTracks().forEach(track => track.stop()); mediaStream = null; emit('error', 'Não foi possível acessar o microfone. Permita o acesso nas configurações do Safari.'); }
  }
  function stopRecording() {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    else { mediaStream?.getTracks().forEach(track => track.stop()); mediaStream = null; }
  }
  async function startLevelMonitor() {
    if (monitorStream) return;
    if (!navigator.mediaDevices?.getUserMedia) { emit('trainingStatus', 'Este Safari não permite usar o microfone.'); return; }
    try {
      monitorStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const Audio = window.AudioContext || window.webkitAudioContext;
      monitorContext = new Audio(); const analyser = monitorContext.createAnalyser(); analyser.fftSize = 1024;
      monitorContext.createMediaStreamSource(monitorStream).connect(analyser); const buffer = new Uint8Array(analyser.fftSize);
      const step = () => { if (!monitorStream) return; analyser.getByteTimeDomainData(buffer); let sum = 0; for (const value of buffer) { const n = (value - 128) / 128; sum += n * n; }
        emit('trainingLevel', 'Nível captado.', { percent: Math.max(0, Math.min(100, Math.round(Math.sqrt(sum / buffer.length) * 260))) }); monitorFrame = requestAnimationFrame(step); };
      await monitorContext.resume(); step(); emit('trainingStatus', 'Detector de volume ativo.');
    } catch (_) { stopLevelMonitor(); emit('trainingStatus', 'Permissão de microfone negada ou indisponível.'); }
  }
  function stopLevelMonitor() {
    if (monitorFrame) cancelAnimationFrame(monitorFrame); monitorFrame = 0;
    monitorStream?.getTracks().forEach(track => track.stop()); monitorStream = null;
    if (monitorContext) monitorContext.close().catch(() => {}); monitorContext = null;
    emit('trainingLevel', 'Detector pausado.', { percent: 0 });
  }

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const response = await fetch(API + path, { ...options, headers, cache: 'no-store' });
    if (!response.ok) { const error = await response.json().catch(() => ({})); throw new Error(error.error || 'Falha HTTP ' + response.status); }
    return response;
  }
  window.ContributionWeb=async(path,body)=>(await request(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
  async function browse() {
    try { const data = await (await request('/api/catalog')).json(); cloud('catalog', 'Catálogo atualizado.', { songs: data.songs || [] }); }
    catch (error) { cloud('error', error.message || 'Não foi possível carregar os cantos publicados.'); }
  }
  async function details(id) {
    try { const song = await (await request('/api/songs/' + encodeURIComponent(id))).json(); cloud('songDetails', '', { songId: id, song }); }
    catch (error) { cloud('error', error.message || 'Letra indisponível.'); }
  }
  async function sha256(blob) {
    if (!crypto.subtle) throw new Error('A validação segura de arquivos precisa de HTTPS.');
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
  }
  async function upload(item, remote) {
    if (!token) return;
    const audio = await getAudio(item.id); if (!audio) throw new Error('Áudio ausente para '+item.title+'.');
    const meta = { title: item.title, singer: item.singer, category: item.category, duration: item.duration, rows: item.rows || [], text: item.text || '' };
    const encoded = new TextEncoder().encode(JSON.stringify(meta)), prefix = new Uint8Array(4);
    new DataView(prefix.buffer).setUint32(0, encoded.length, false);
    const response = await request('/api/songs/' + item.id, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream', [remote ? 'If-Match' : 'If-None-Match']: remote ? String(remote.revision) : '*' }, body: new Blob([prefix, encoded, audio], { type: 'application/octet-stream' }) });
    const result = await response.json(); upsert({ ...item, syncState: 'synced', serverRevision: result.revision || 1, serverSha: result.sha256 || await sha256(audio) });
  }
  async function downloadRemote(item, index, count) {
    const response = await request('/api/songs/' + item.id + '/audio');
    const total = Number(response.headers.get('Content-Length')) || Number(item.audioSize) || 0;
    let blob;
    if (response.body?.getReader) {
      const reader = response.body.getReader(), parts = []; let done = 0;
      while (true) { const result = await reader.read(); if (result.done) break; parts.push(result.value); done += result.value.byteLength;
        cloud('progress', 'Baixando '+item.title+'…', { bytesDone: done, bytesTotal: total, percent: total ? Math.floor(done * 100 / total) : -1 }); }
      blob = new Blob(parts, { type: response.headers.get('Content-Type') || 'audio/wav' });
    } else blob = await response.blob();
    const actual = await sha256(blob); if (item.sha256 && actual !== item.sha256) throw new Error('A validação do áudio falhou: '+item.title+'.');
    const meta = await (await request('/api/songs/' + item.id)).json();
    await putAudio(item.id, blob);
    upsert({ ...meta, published: true, status: 'ready', syncState: 'synced', serverRevision: item.revision, serverSha: item.sha256 || actual, created: meta.created || Date.now() });
    cloud('progress', 'Áudio validado.', { bytesDone: index + 1, bytesTotal: count, percent: count ? Math.floor((index + 1) * 100 / count) : 100 });
  }
  async function sync() {
    try {
      cloud('progress', 'Conferindo cantos publicados…');
      if (token) {
        try { const profile = await (await request('/api/me')).json(); accountName = profile.name || accountName; localStorage.setItem(SESSION_KEY, JSON.stringify({ token, name: accountName, verifiedAt: Date.now() })); cloud('account', 'Logado com sucesso · '+accountName); }
        catch (error) { if (/401|inválido/i.test(error.message)) { token = ''; accountName = ''; localStorage.removeItem(SESSION_KEY); cloud('loggedOut', 'Sessão expirada.'); } else throw error; }
      }
      const data = await (await request('/api/catalog')).json(), remote = data.songs || [], map = new Map(remote.map(item => [item.id, item]));
      if (token) for (const local of [...entries]) {
        if (!local.published || local.syncState === 'synced') continue;
        const existing = map.get(local.id); if (existing && existing.owner) {
          const me = await (await request('/api/me')).json(); if (existing.owner !== me.id) throw new Error('Este canto já está no servidor com outro responsável.');
        }
        await upload(local, existing || null);
      }
      for (const item of remote) {
        const local = getEntry(item.id);
        if (local.syncState === 'synced' && local.serverSha === item.sha256 && objectUrls.has(item.id) &&
            (Number(local.serverRevision) !== Number(item.revision) || !local.text)) {
          const meta = await (await request('/api/songs/'+item.id)).json();
          upsert({ ...local, ...meta, text: meta.text || (meta.rows || []).map(r => r.text).join('\n'),
            published: true, syncState: 'synced', serverRevision: item.revision, serverSha: item.sha256 });
        }
      }
      const missing = remote.filter(item => {
        const local = getEntry(item.id); return !(local.syncState === 'synced' && local.serverSha === item.sha256 && objectUrls.has(item.id));
      });
      for (let i = 0; i < missing.length; i++) await downloadRemote(missing[i], i, missing.length);
      cloud('catalog', 'Catálogo atualizado.', { songs: remote });
      cloud('done', missing.length ? 'Sincronização concluída. '+missing.length+' áudio(s) baixado(s) e conferido(s).' : 'Seus cantos estão atualizados.');
    } catch (error) { cloud('error', error.message || 'Falha na sincronização.'); }
  }
  async function authenticate(login, password, name, register) {
    const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),30000);
    try {
      const response = await fetch(API + (register ? '/api/register' : '/api/login'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: String(login || '').trim().toLowerCase(), password: String(password || ''), ...(register ? { name: String(name || '').trim() } : {}) }), cache: 'no-store', signal:controller.signal });
      const account = await response.json().catch(() => ({})); if (!response.ok || !account.token) throw new Error(account.error || 'Não foi possível entrar.');
      token = account.token; accountName = account.name || login; localStorage.setItem(SESSION_KEY, JSON.stringify({ token, name: accountName, verifiedAt: Date.now() }));
      cloud('authenticated', 'Logado com sucesso como '+accountName+'.'); await sync();
    } catch (error) { cloud('error', error.name==='AbortError'?'O servidor demorou para responder. Tente novamente.':error instanceof TypeError?'Sem conexão com o servidor. Verifique a internet e tente novamente.':error.message || 'Não foi possível entrar.'); }
    finally { clearTimeout(timeout); }
  }
  function logout() { token = ''; accountName = ''; localStorage.removeItem(SESSION_KEY); cloud('loggedOut', 'Sessão encerrada neste aparelho.'); }

  window.Recordings = {
    list: () => JSON.stringify(entries), get: id => JSON.stringify(getEntry(id)), audioUrl: id => objectUrls.get(id) || (getEntry(id).syncState === 'synced' ? API + '/api/songs/' + id + '/audio' : ''),
    isRecording: () => Boolean(recorder && recorder.state !== 'inactive'), start: startRecording, stop: stopRecording,
    pickAudio: () => getPicker().click(), transcribe, startLevelMonitor, stopLevelMonitor,
    rename(id, title) { const old = getEntry(id); if (!old.id) return 'Gravação não encontrada.'; if (old.published && old.syncState === 'synced') return 'Este canto sincronizado só pode ser alterado pelo administrador.'; const value = String(title || '').trim(); if (!value || value.length > 120) return 'Informe um nome de até 120 caracteres.'; upsert({ ...old, title: value, updated: Date.now(), syncState: 'local' }); return ''; },
    publish(id, title, singer, category) { const old = getEntry(id); if (!old.id) return 'Gravação não encontrada.'; if (old.published && old.syncState === 'synced') return 'Este canto sincronizado só pode ser alterado pelo administrador.'; const t = String(title || '').trim(), who = String(singer || '').trim(); if (!t || t.length > 120 || !who || who.length > 120) return 'Informe o nome do canto e quem cantou, até 120 caracteres.'; if (!CATEGORIES.includes(category)) return 'Selecione uma categoria.'; upsert({ ...old, title: t, singer: who, category, published: true, syncState: 'local', updated: Date.now() }); return ''; },
    unpublish(id) { const old = getEntry(id); if (!old.id) return 'Gravação não encontrada.'; if (old.syncState === 'synced') return 'Cantos sincronizados só podem ser retirados pelo administrador no site.'; upsert({ ...old, published: false, updated: Date.now() }); return ''; },
    restoreRaw(id) { const old = getEntry(id); if (!old.rawRows) return 'Transcrição original indisponível.'; upsert({ ...old, rows: old.rawRows, text: old.rawRows.map(row => row.text).join('\n'), status: old.rawRows.length ? 'ready' : 'pending', syncState: 'local', updated: Date.now() }); return ''; },
    save(id, title, json) { const old = getEntry(id); if (!old.id) return 'Gravação não encontrada.'; try { const rows = JSON.parse(json), t = String(title || '').trim(); let last = -1; for (const row of rows) { if (Number(row.start) < last || Number(row.end) <= Number(row.start) || Number(row.end) > Number(old.duration) + 0.05 || !String(row.text || '').trim()) return 'Tempos ou versos inválidos.'; last = Number(row.end); } if (!t || t.length > 120) return 'Informe um título de até 120 caracteres.'; upsert({ ...old, title: t, rows, text: rows.map(row => row.text).join('\n'), status: 'ready', error: '', syncState: 'local', updated: Date.now() }); return ''; } catch (_) { return 'Não foi possível salvar os versos.'; } },
    delete(id) { const old = getEntry(id); if (!old.id) return ''; if (old.syncState === 'synced') return 'Cantos sincronizados só podem ser removidos pelo administrador no site.'; entries = entries.filter(item => item.id !== id); persistEntries(); const url = objectUrls.get(id); if (url) URL.revokeObjectURL(url); objectUrls.delete(id); getDb().then(db => db.transaction(AUDIO_STORE, 'readwrite').objectStore(AUDIO_STORE).delete(id)); return ''; }
  };
  async function validateSession() {
    const saved=token;
    if(!saved){cloud('sessionRequired','Entre para continuar.');return}
    try {
      const response=await fetch(API+'/api/me',{headers:{Authorization:'Bearer '+saved},cache:'no-store'});
      if(token!==saved)return;
      if(response.status===401){token='';accountName='';localStorage.removeItem(SESSION_KEY);cloud('sessionRequired','Sessão expirada.');return}
      if(!response.ok)throw new Error('Servidor indisponível.');
      const profile=await response.json();accountName=profile.name||accountName;
      localStorage.setItem(SESSION_KEY,JSON.stringify({token:saved,name:accountName,verifiedAt:Date.now()}));
      cloud('sessionValid','Sessão validada.');
    }catch(_){if(token===saved){
      let age=Infinity;try{age=Date.now()-Number(JSON.parse(localStorage.getItem(SESSION_KEY)||'{}').verifiedAt||0)}catch(_){}
      cloud(age>=0&&age<7*86400000?'sessionOffline':'sessionUnavailable','Falha de conexão.');
    }}
  }
  window.CloudSync = { async offlineCheck(id) {
    const blob=await getAudio(id);if(!blob||blob.size<44)return false;
    const head=new Uint8Array(await blob.slice(0,12).arrayBuffer());
    return String.fromCharCode(...head.slice(0,4))==='RIFF'&&String.fromCharCode(...head.slice(8,12))==='WAVE';
  }, validateSession, configured: () => Boolean(token), accountName: () => accountName, authenticate, logout, sync, browse, details,
    streamUrl: id => objectUrls.get(id) || API + '/api/songs/' + encodeURIComponent(id) + '/audio?format=aac',
    async suggest(id, text) { try { await request('/api/songs/'+encodeURIComponent(id)+'/suggestions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: String(text || '').trim() }) }); cloud('suggestionSent', 'Sugestão enviada para revisão.'); } catch (error) { cloud('error', error.message || 'Não foi possível enviar a sugestão.'); } }
  };
  window.Reader = { read(text) { if (!('speechSynthesis' in window)) { window.readerEvent?.({ message: 'A narração não é compatível com este navegador.' }); return 'Narração indisponível.'; } speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(String(text || '')); utterance.lang = 'pt-BR'; utterance.onend = () => window.readerEvent?.({ message: 'Leitura concluída.' }); utterance.onerror = () => window.readerEvent?.({ message: 'Não foi possível iniciar a leitura.' }); speechSynthesis.speak(utterance); return ''; }, stop() { window.speechSynthesis?.cancel(); } };
  window.Updater = { check() { window.updateEvent?.({ type: 'opened', message: 'A versão web se atualiza automaticamente ao abrir o app com internet.' }); }, download() { window.updateEvent?.({ type: 'opened', message: 'Atualização do app web conferida.' }); } };
  const backupBytesToBase64 = bytes => { let binary = ''; for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)); return btoa(binary); };
  const backupBase64ToBytes = value => { const binary = atob(value); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i); return bytes; };
  async function backupKey(password, salt) {
    const source = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, source, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function exportBackup(password) {
    const box = document.getElementById('backupStatus');
    try {
      if (!crypto.subtle) throw new Error('O backup seguro precisa de HTTPS e de um navegador atualizado.');
      const recordings = [];
      let total=0;
      for (const item of entries) {
        let audio=await getAudio(item.id);if(!audio)continue;
        const magic=await audio.slice(0,4).text();
        if(magic!=='RIFF')audio=(await toWav(audio)).blob;
        total+=audio.size;if(total>250*1024*1024)throw Error('Backup excede o limite do navegador.');
        recordings.push({item,audio});
      }
      const file=await PortableBackup.encode(recordings,password);
      const url=URL.createObjectURL(file),anchor=document.createElement('a');
      anchor.href=url;anchor.download='ase-kwe-kesan-backup-'+new Date().toISOString().slice(0,10)+'.akbackup';anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      if (box) box.textContent = 'Backup criptografado criado. Guarde o arquivo e a senha em locais seguros.';
    } catch (error) { if (box) box.textContent = error.message || 'Não foi possível criar o backup.'; }
  }
  async function restoreBackup(password, file) {
    const box = document.getElementById('backupStatus');
    try {
      if (!crypto.subtle) throw new Error('A restauração segura precisa de HTTPS e de um navegador atualizado.');
      if (!file || file.size > 300 * 1024 * 1024) throw new Error('Arquivo inválido ou maior que 300 MB.');
      if(await PortableBackup.isPortable(file)){
        const records=await PortableBackup.decode(file,password);let count=0;
        for(const record of records){
          if(getEntry(record.item.id).id)continue;
          await putAudio(record.item.id,record.audio);
          upsert({...record.item,published:false,syncState:'local',status:'ready',source:'backup',serverRevision:undefined,serverSha:undefined,updated:Date.now()});
          count++;
        }
        if(box)box.textContent=count+' gravação(ões) restaurada(s). Arquivos existentes foram preservados.';
        window.refreshLocalCantoCards?.();return;
      }
      const envelope = JSON.parse(await file.text());
      if (envelope.format !== 'ase-kwe-kesan-encrypted-backup' || envelope.version !== 1) throw new Error('Este arquivo não é um backup web válido.');
      const key = await backupKey(password, backupBase64ToBytes(envelope.salt));
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: backupBase64ToBytes(envelope.iv) }, key, backupBase64ToBytes(envelope.data));
      const payload = JSON.parse(new TextDecoder().decode(plain));
      if (payload.format !== 'ase-kwe-kesan-web-backup' || payload.version !== 1 || !Array.isArray(payload.recordings)) throw new Error('O conteúdo do backup não é reconhecido.');
      for (const record of payload.recordings) {
        if (!record.item?.id || !record.item?.title || typeof record.audio !== 'string') continue;
        const blob = new Blob([backupBase64ToBytes(record.audio)], { type: record.mime || 'audio/wav' });
        await putAudio(record.item.id, blob); upsert(record.item);
      }
      if (box) box.textContent = payload.recordings.length+' gravação(ões) restaurada(s) neste navegador.';
      window.refreshLocalCantoCards?.();
    } catch (_) { if (box) box.textContent = 'Não foi possível abrir o backup. Confira o arquivo e a senha.'; }
  }
  let backupPicker;
  window.Backup = { exportBackup, chooseRestore(password) { backupPicker ||= Object.assign(document.createElement('input'), { type: 'file', accept: '.akbackup,.json,application/json,application/octet-stream' }); backupPicker.onchange = () => { const file = backupPicker.files?.[0]; backupPicker.value = ''; if (file) restoreBackup(password, file); }; backupPicker.click(); } };
})();
