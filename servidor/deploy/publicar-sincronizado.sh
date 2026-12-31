#!/usr/bin/env bash
set -Eeuo pipefail
BASE=$(cd "$(dirname "$0")" && pwd)
APP=/opt/ase-kwe-kesan-sync
SERVICE=ase-kwe-kesan-sync
PUBLIC=https://cantos.umaamigaarquiteta.cloud
cd "$BASE"
sha256sum -c checksums
python3 -m py_compile server.py transcription_quality.py contributions.py recovery.py learning.py listening.py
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
for f in transcription_quality.py listening.py; do if [ -f "$APP/$f" ]; then cp -a "$APP/$f" "$BACK/"; fi; done
cp -a "$APP/web" "$BACK/web"
python3 - "$BACK" <<'PY'
import sqlite3,sys
with sqlite3.connect('/var/lib/ase-kwe-kesan-sync/catalog.sqlite') as src:
 with sqlite3.connect(sys.argv[1]+'/catalog.sqlite') as dst: src.backup(dst)
PY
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
  for f in transcription_quality.py listening.py; do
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
install -m 644 server.py transcription_quality.py contributions.py recovery.py learning.py listening.py "$APP/"
APK=$(python3 -c 'import json;print("ase-kwe-kesan-"+json.load(open("latest.json"))["versionName"]+".apk")')
install -m 644 "$APK" "$APP/updates/$APK"
mv "$APP/web" "$APP/web.previous"
mv "$APP/web.next" "$APP/web"
install -m 644 latest.json "$APP/updates/latest.json.next"
mv "$APP/updates/latest.json.next" "$APP/updates/latest.json"
systemctl restart "$SERVICE"
ready=0
for i in {1..30}; do
 if curl -fsS http://127.0.0.1:8791/api/catalog -o "$BACK/catalog-check"; then ready=1; break; fi
 sleep 1
done
test "$ready" = 1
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
mv "$APP/web.previous" "$BACK/previous-web"
changed=0
echo "OK APK e web publicados na mesma versao. Backup: $BACK"

