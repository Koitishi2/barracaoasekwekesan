#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"
APP=/opt/ase-kwe-kesan-sync
SERVICE=ase-kwe-kesan-sync
PUBLIC=https://cantos.umaamigaarquiteta.cloud
sha256sum -c checksums
python3 -m py_compile server.py transcription_quality.py contributions.py recovery.py learning.py listening.py karaoke_bank.py app_versions.py
# OCR local para comprovantes Pix. Instala apenas quando ausente.
if ! command -v tesseract >/dev/null || ! command -v pdftotext >/dev/null || ! command -v pdftoppm >/dev/null || ! tesseract --list-langs 2>/dev/null | grep -qx por; then
  command -v apt-get >/dev/null || { echo "Instale tesseract-ocr, tesseract-ocr-por e poppler-utils."; exit 1; }
  apt-get -q -o APT::Color=0 -o Dpkg::Use-Pty=0 update
  DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l apt-get -q -o APT::Color=0 -o Dpkg::Use-Pty=0 -o Dpkg::Progress-Fancy=0 install -y tesseract-ocr tesseract-ocr-por poppler-utils
fi
test -d "$APP/web" && test ! -e "$APP/web.next" && test ! -e "$APP/web.previous"
BACK=$(mktemp -d /var/backups/ase-api-web-XXXXXX)
files=(server.py transcription_quality.py contributions.py recovery.py learning.py listening.py karaoke_bank.py app_versions.py)
for f in "${files[@]}"; do if [ -f "$APP/$f" ]; then cp -a "$APP/$f" "$BACK/$f"; fi; done
cp -a "$APP/web" "$BACK/web"
python3 - "$BACK" <<'PY'
import sqlite3,sys
with sqlite3.connect('/var/lib/ase-kwe-kesan-sync/catalog.sqlite') as src:
 with sqlite3.connect(sys.argv[1]+'/catalog.sqlite') as dst: src.backup(dst)
PY
changed=0
rollback(){
 rc=$?
 if (( rc != 0 && changed == 1 )); then
  for f in "${files[@]}"; do if [ -f "$BACK/$f" ]; then cp -a "$BACK/$f" "$APP/$f"; else rm -f "$APP/$f"; fi; done
  if [ -d "$APP/web.previous" ]; then if [ -d "$APP/web" ]; then mv "$APP/web" "$BACK/failed-web"; fi; mv "$APP/web.previous" "$APP/web"; fi
  systemctl restart "$SERVICE" || true
  echo "Versao anterior restaurada. Backup: $BACK"
 fi
 exit "$rc"
}
trap rollback EXIT
cp -a web "$APP/web.next"
chmod -R a+rX "$APP/web.next"
changed=1
for f in "${files[@]}"; do install -m 644 "$f" "$APP/$f"; done
mv "$APP/web" "$APP/web.previous"
mv "$APP/web.next" "$APP/web"
systemctl restart "$SERVICE"
ready=0
for i in {1..30}; do
 if curl -fsS http://127.0.0.1:8791/api/catalog -o /dev/null; then ready=1; break; fi
 sleep 1
done
test "$ready" = 1
curl --retry 8 --retry-delay 2 --retry-all-errors -fsS "$PUBLIC/mobile/release.json" -o "$BACK/public-web.json"
python3 - "$BACK" <<'PY'
import json,sys
assert json.load(open(sys.argv[1]+'/public-web.json'))['versionCode']==json.load(open('web/mobile/release.json'))['versionCode']
PY
mv "$APP/web.previous" "$BACK/previous-web"
changed=0
echo "OK API e web publicadas. Banco e APK preservados. Backup: $BACK"
