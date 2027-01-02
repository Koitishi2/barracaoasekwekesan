#!/usr/bin/env bash
set -Eeuo pipefail
BASE=$(cd "$(dirname "$0")" && pwd)
APP=/opt/ase-kwe-kesan-sync
SERVICE=ase-kwe-kesan-sync
PUBLIC=https://cantos.umaamigaarquiteta.cloud
cd "$BASE"
sha256sum -c checksums
python3 -m py_compile server.py transcription_quality.py contributions.py recovery.py learning.py listening.py karaoke_bank.py app_versions.py
# OCR local para comprovantes Pix. Instala apenas quando ausente.
if ! command -v tesseract >/dev/null || ! command -v pdftotext >/dev/null || ! command -v pdftoppm >/dev/null || ! tesseract --list-langs 2>/dev/null | grep -qx por; then
  command -v apt-get >/dev/null || { echo "Instale tesseract-ocr, tesseract-ocr-por e poppler-utils."; exit 1; }
  apt-get -q -o APT::Color=0 -o Dpkg::Use-Pty=0 update
  DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l apt-get -q -o APT::Color=0 -o Dpkg::Use-Pty=0 -o Dpkg::Progress-Fancy=0 install -y tesseract-ocr tesseract-ocr-por poppler-utils
fi
python3 - <<'PY'
import json,hashlib,pathlib
p=pathlib.Path(".")
a=json.loads((p/"latest.json").read_text())
w=json.loads((p/"web/mobile/release.json").read_text())
assert (a["versionCode"],a["versionName"])==(w["versionCode"],w["versionName"])
apk=p/("ase-kwe-kesan-"+a["versionName"]+".apk")
assert hashlib.sha256(apk.read_bytes()).hexdigest()==a["sha256"]
PY
test -f "$APP/server.py" && test -f "$APP/contributions.py" && test -f "$APP/updates/latest.json"
test ! -e "$APP/web.next" && test ! -e "$APP/web.previous"
BACK=$(mktemp -d /var/backups/ase-sync-XXXXXX)
cp -a "$APP/server.py" "$APP/contributions.py" "$APP/updates/latest.json" "$BACK/"
if [ -f "$APP/learning.py" ]; then cp -a "$APP/learning.py" "$BACK/"; fi
if [ -f "$APP/recovery.py" ]; then cp -a "$APP/recovery.py" "$BACK/"; fi
for f in transcription_quality.py listening.py karaoke_bank.py app_versions.py; do if [ -f "$APP/$f" ]; then cp -a "$APP/$f" "$BACK/"; fi; done
cp -a "$APP/web" "$BACK/web"
python3 - "$BACK" <<'PY'
import sqlite3,sys
with sqlite3.connect('/var/lib/ase-kwe-kesan-sync/catalog.sqlite') as src:
 with sqlite3.connect(sys.argv[1]+'/catalog.sqlite') as dst: src.backup(dst)
PY
# Read-only fingerprint of published lyrics, timing and audio identity.
# A concurrent catalog edit also stops deployment for manual verification.
karaoke_fingerprint(){
 python3 - <<'PYGUARD'
import sqlite3,json,hashlib
db=sqlite3.connect('file:/var/lib/ase-kwe-kesan-sync/catalog.sqlite?mode=ro',uri=True)
try:
 h=hashlib.sha256()
 for song_id,metadata,sha in db.execute('SELECT id,metadata,sha256 FROM songs ORDER BY id'):
  m=json.loads(metadata)
  payload=[song_id,sha,m.get('rows'),m.get('text')]
  h.update(json.dumps(payload,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode('utf-8')+b'\n')
 print(h.hexdigest())
finally:
 db.close()
PYGUARD
}
karaoke_before=$(karaoke_fingerprint)
changed=0
rollback(){
 rc=$?
 trap - EXIT
 if (( rc != 0 && changed == 1 )); then
  echo "Falha na validacao. Restaurando versao anterior."
  if [ -d "$APP/web.previous" ]; then
   if [ -d "$APP/web" ]; then mv "$APP/web" "$BACK/failed-web"; fi
   mv "$APP/web.previous" "$APP/web"
  fi
  install -m 644 "$BACK/server.py" "$BACK/contributions.py" "$APP/"
  if [ -f "$BACK/learning.py" ]; then install -m 644 "$BACK/learning.py" "$APP/"; else rm -f "$APP/learning.py"; fi
  if [ -f "$BACK/recovery.py" ]; then install -m 644 "$BACK/recovery.py" "$APP/"; else rm -f "$APP/recovery.py"; fi
  for f in transcription_quality.py listening.py karaoke_bank.py app_versions.py; do
   if [ -f "$BACK/$f" ]; then install -m 644 "$BACK/$f" "$APP/"; else rm -f "$APP/$f"; fi
  done
  install -m 644 "$BACK/latest.json" "$APP/updates/latest.json"
  systemctl restart "$SERVICE" || true
 fi
 exit "$rc"
}
trap rollback EXIT
cp -a web "$APP/web.next"
chmod -R a+rX "$APP/web.next"
changed=1
install -m 644 server.py transcription_quality.py contributions.py recovery.py learning.py listening.py karaoke_bank.py app_versions.py "$APP/"
APK=$(python3 -c 'import json;print("ase-kwe-kesan-"+json.load(open("latest.json"))["versionName"]+".apk")')
install -m 644 "$APK" "$APP/updates/$APK"
mv "$APP/web" "$APP/web.previous"
mv "$APP/web.next" "$APP/web"
install -m 644 latest.json "$APP/updates/latest.json.next"
mv "$APP/updates/latest.json.next" "$APP/updates/latest.json"
systemctl restart "$SERVICE"
ready=0
echo "Aguardando o servidor iniciar..."
for i in {1..30}; do
 if curl -fsS --connect-timeout 2 --max-time 5 http://127.0.0.1:8791/api/catalog -o "$BACK/catalog-check" 2>/dev/null; then ready=1; break; fi
 sleep 1
done
if [ "$ready" != 1 ]; then
 echo "O servidor nao iniciou. Estado do servico:" >&2
 systemctl status "$SERVICE" --no-pager --full >&2 || true
 journalctl -u "$SERVICE" -n 40 --no-pager >&2 || true
 curl -fsS --connect-timeout 2 --max-time 5 http://127.0.0.1:8791/api/catalog -o "$BACK/catalog-check" >&2 || true
 exit 1
fi
echo "Servidor pronto."
curl --retry 8 --retry-delay 2 --retry-all-errors -fsS "$PUBLIC/updates/latest.json" -o "$BACK/public-apk.json"
curl --retry 8 --retry-delay 2 --retry-all-errors -fsS "$PUBLIC/mobile/release.json" -o "$BACK/public-web.json"
curl --retry 8 --retry-delay 2 --retry-all-errors -fsS "$PUBLIC/mobile/" -o "$BACK/public-index.html"
python3 - "$BACK" "$BASE" <<'PY'
import json,sys,pathlib
b=pathlib.Path(sys.argv[1]);p=pathlib.Path(sys.argv[2])
expected=json.loads((p/'latest.json').read_text())
apk=json.loads((b/'public-apk.json').read_text());web=json.loads((b/'public-web.json').read_text())
assert apk['versionCode']==web['versionCode']==expected['versionCode']
assert apk['sha256']==expected['sha256']
assert 'auth-gate.js' in (b/'public-index.html').read_text()
PY
karaoke_after=$(karaoke_fingerprint)
if [ "$karaoke_before" != "$karaoke_after" ]; then
 echo "Os dados do karaokê mudaram durante a publicação. Verifique o backup e as alterações concorrentes." >&2
 exit 1
fi
mv "$APP/web.previous" "$BACK/previous-web"
changed=0
echo "OK APK e web publicados na mesma versao. Backup: $BACK"

