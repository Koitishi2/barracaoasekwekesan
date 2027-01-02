"""Generate the web application from the Android shared UI. No credentials required."""
from pathlib import Path
import argparse, json, re, sys

ROOT = Path(__file__).resolve().parents[1]
ANDROID = ROOT / "android/app/src/main/assets"
WEB = ROOT / "servidor/web/mobile"
GRADLE = ROOT / "android/app/build.gradle"
WEB_REVISION = "illustrated42"
SHARED = (
    "abertura.mp4", "alignment.js", "app.js", "arte.jpg", "auth-gate.css",
    "auth-gate.js", "calendar.js", "contributions-adapter.js", "contributions-ui.js",
    "contributions.css", "emblema-hd.png", "enhancements.js", "header-art.svg",
    "intro.js", "knowledge.js", "logo.png", "painel-verde.webp", "qrcode.js",
    "recordings.js", "references.js", "style.css", "timeline.js", "tridente.svg",
    "illustrated.css", "house-layout.css", "preceitos-book.svg", "art-player-exu.webp", "art-player-caboclo.webp", "art-player-pombagira.webp", "art-player-elder.webp", "art-drum.webp", "art-exu.webp", "art-caboclo.webp", "art-elder.webp", "art-emblem.webp", "art-singer.webp", "art-owl.webp", "art-candles.webp", "update-notice.js", "recovery-ui.js", "learning.js", "preceitos.js", "learning.css", "practice-tools.js",
)

def version():
    source = GRADLE.read_text(encoding="utf-8")
    code = int(re.search(r"versionCode\s+(\d+)", source)[1])
    name = re.search(r"versionName\s+['\"]([^'\"]+)", source)[1]
    return code, name

def replace_once(s, old, new):
    if s.count(old) != 1:
        raise ValueError("Expected exactly one occurrence: " + old[:90])
    return s.replace(old, new, 1)

def outputs():
    code, name = version()
    out = {}
    for file in SHARED:
        data = (ANDROID / file).read_bytes()
        if file.endswith((".js",".css")):
            data=data.replace(b"\r\n",b"\n")
        if file in ("app.js", "recordings.js"):
            s = data.decode("utf-8").replace("\r\n", "\n")
            if file == "app.js":
                local_audio = "'https://recordings.local/audio/'+encodeURIComponent(item.id)+'.wav'"
                if s.count(local_audio) != 2: raise ValueError("Referências de áudio local inesperadas.")
                s = s.replace(local_audio, "Recordings.audioUrl(item.id)")
            else:
                s = replace_once(s, "https://recordings.local/audio/'+esc(id)+'.wav", "'+Recordings.audioUrl(id)+'")
            data = s.encode()
        if file == "contributions-ui.js":
            ui = data.decode("utf8")
            ui = replace_once(ui, "let contents='';", """const pasted=el('textarea');pasted.placeholder='Cole aqui o conteúdo do extrato OFX';pasted.rows=5;pasted.setAttribute('aria-label','Conteúdo OFX');const pasteLabel=el('label','Ou cole o conteúdo OFX','contrib-field');pasteLabel.append(pasted);
   let contents='';""")
            ui = replace_once(ui, "file.onchange=()=>{contents='';result.textContent='';", "pasted.oninput=()=>{contents='';apply.disabled=true;result.textContent='';if(pasted.value)file.value=''};\n   file.onchange=()=>{if(file.files[0])pasted.value='';contents='';result.textContent='';")
            ui = replace_once(ui, "100 ou mais com identificador Pix correspondente. Confira a prévia antes de confirmar.','contrib-muted'),file,", "100 ou mais com identificador Pix correspondente. Confira a prévia antes de confirmar.','contrib-muted'),file,pasteLabel,")
            ui = replace_once(ui, "if(!file.files[0])throw Error('Selecione um extrato OFX.');\n     contents=await file.files[0].text();", "if(!file.files[0]&&!pasted.value.trim())throw Error('Selecione um extrato OFX ou cole seu conteúdo.');\n     contents=file.files[0]?await file.files[0].text():pasted.value.trim();if(contents.length>2*1024*1024)throw Error('Extrato acima de 2 MB.');")
            data=ui.encode()
        out[file] = data
    html = (ANDROID / "index.html").read_text(encoding="utf-8")
    html = html.replace('<script src="toques-ui.js"></script>', "")
    html = replace_once(html, "</head>", '<meta name="theme-color" content="#201323"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Asé Kwe Kesan"><link rel="apple-touch-icon" sizes="180x180" href="icons/icon-180.png"><link rel="manifest" href="app.webmanifest"><link rel="stylesheet" href="pwa.css"></head>')
    html = replace_once(html, '<div class="account-indicator"', '<button id="pwaInstall" class="pwa-install-btn" type="button">Adicionar à tela inicial</button><a id="androidApkDownload" class="android-apk-download" href="/" hidden>Baixar APK para Android</a><div class="account-indicator"')
    help_html = (ROOT / "tools/templates/pwa-install-help.html").read_text(encoding="utf-8")
    html = replace_once(html, '<main id="main">', help_html + '\n<main id="main">')
    html = replace_once(html, '<script src="intro.js">', '<script src="portable-backup.js"></script><script src="browser-bridge.js"></script><script src="web-version.js"></script><script src="intro.js">')
    html = replace_once(html, '<script src="update-notice.js">', '<script src="web-updates.js"></script><script src="pwa.js"></script><script src="update-notice.js">')
    html = re.sub(r'((?:src|href)=")([^"]+\.(?:js|css))(")', lambda m: m[1]+m[2]+"?v="+str(code)+"-"+WEB_REVISION+m[3], html)
    asset_revisions = {"pwa.css": "roxo3", "pwa.js": "install2", "recovery-ui.js": "phone2"}
    for asset, revision in asset_revisions.items():
        html = html.replace(asset + "?v=" + str(code) + "-" + WEB_REVISION,
                            asset + "?v=" + str(code) + "-" + revision)
    out["index.html"] = html.encode()
    out["web-version.js"] = ("window.ASE_WEB_VERSION="+json.dumps({"versionCode":code,"versionName":name},ensure_ascii=False)+";\n").encode()
    out["release.json"] = (json.dumps({"versionCode":code,"versionName":name},ensure_ascii=False)+"\n").encode()
    static = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png"]
    for file in sorted(set(SHARED) | {"browser-bridge.js","web-version.js","web-updates.js","portable-backup.js","pwa.js","pwa.css"}):
        static.append("./"+file+("?v="+str(code)+"-"+asset_revisions.get(file, WEB_REVISION) if file.endswith((".js",".css")) else ""))
    sw = """const CACHE_NAME = %s;
const SHELL = %s;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ase-kwe-kesan-web-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/updates/') || url.pathname.endsWith('/release.json')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
});
""" % (json.dumps("ase-kwe-kesan-web-"+str(code)+"-"+WEB_REVISION), json.dumps(static, ensure_ascii=False))
    out["sw.js"] = sw.encode()
    return out

def main():
    parser=argparse.ArgumentParser()
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write",action="store_true")
    mode.add_argument("--check",action="store_true")
    args=parser.parse_args()
    changed=[]
    for file,data in outputs().items():
        p=WEB/file
        existing=p.read_bytes() if p.exists() else None
        if existing is not None and file.endswith((".js",".css",".html",".json")):
            existing=existing.replace(b"\r\n",b"\n")
        if existing!=data:
            changed.append(file)
            if args.write: p.write_bytes(data)
    if changed:
        print(("Generated: " if args.write else "Out of sync: ")+", ".join(changed))
    else: print("Android/web shared interface synchronized.")
    if args.check and changed: sys.exit(1)

if __name__ == "__main__": main()















