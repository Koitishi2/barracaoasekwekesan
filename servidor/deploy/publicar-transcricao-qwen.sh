#!/usr/bin/env bash
set -Eeuo pipefail
BASE=$(cd "$(dirname "$0")" && pwd)
APP=/opt/ase-kwe-kesan-sync
SERVICE=ase-kwe-kesan-sync
cd "$BASE"
sha256sum -c checksums
python3 -m py_compile server.py transcription_quality.py
test -f "$APP/server.py" && test -f "$APP/web/index.html" && test -f "$APP/web/app.js"
BACK=$(mktemp -d /var/backups/ase-qwen-XXXXXX)
cp -a "$APP/server.py" "$BACK/server.py"
cp -a "$APP/transcription_quality.py" "$BACK/transcription_quality.py"
cp -a "$APP/web/index.html" "$BACK/index.html"
cp -a "$APP/web/app.js" "$BACK/app.js"
cp -a "$APP/web/style.css" "$BACK/style.css"
changed=0
rollback(){
  rc=$?; trap - EXIT
  if (( rc != 0 && changed == 1 )); then
    echo 'Falha na validacao. Restaurando arquivos anteriores.'
    install -m 644 "$BACK/server.py" "$APP/server.py"
    install -m 644 "$BACK/transcription_quality.py" "$APP/transcription_quality.py"
    install -m 644 "$BACK/index.html" "$APP/web/index.html"
    install -m 644 "$BACK/app.js" "$APP/web/app.js"
    install -m 644 "$BACK/style.css" "$APP/web/style.css"
    systemctl restart "$SERVICE" || true
  fi
  exit "$rc"
}
trap rollback EXIT
changed=1
install -m 644 server.py "$APP/server.py"
install -m 644 transcription_quality.py "$APP/transcription_quality.py"
install -m 644 index.html "$APP/web/index.html"
install -m 644 app.js "$APP/web/app.js"
install -m 644 style.css "$APP/web/style.css"
systemctl restart "$SERVICE"
ready=0
for i in $(seq 1 30); do
  if curl -fsS --max-time 5 http://127.0.0.1:8791/ >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
test "$ready" = 1
curl -fsS --max-time 15 https://cantos.umaamigaarquiteta.cloud/ | grep -q 'qwenWorkspace'
changed=0
echo "OK Qwen/Gemini publicados no servidor. Backup: $BACK. APK preservado."
