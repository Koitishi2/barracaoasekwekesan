#!/usr/bin/env bash
set -Eeuo pipefail
BASE=$(cd "$(dirname "$0")" && pwd)
APP=/opt/ase-kwe-kesan-sync
SERVICE=ase-kwe-kesan-sync
PUBLIC=https://cantos.umaamigaarquiteta.cloud
cd "$BASE"
sha256sum -c checksums
python3 -m py_compile server.py
test -f "$APP/server.py" && test -d "$APP/web"
test ! -e "$APP/web.next" && test ! -e "$APP/web.previous"
BACK=$(mktemp -d /var/backups/ase-web-XXXXXX)
cp -a "$APP/server.py" "$BACK/server.py"
cp -a "$APP/web" "$BACK/web"
changed=0
rollback(){
 rc=$?
 trap - EXIT
 if (( rc != 0 && changed == 1 )); then
  echo "Falha na validacao. Restaurando site anterior."
  if [ -d "$APP/web.previous" ]; then
   if [ -d "$APP/web" ]; then mv "$APP/web" "$BACK/failed-web"; fi
   mv "$APP/web.previous" "$APP/web"
  fi
  install -m 644 "$BACK/server.py" "$APP/server.py"
  systemctl restart "$SERVICE" || true
 fi
 exit "$rc"
}
trap rollback EXIT
cp -a web "$APP/web.next"
chmod -R a+rX "$APP/web.next"
changed=1
install -m 644 server.py "$APP/server.py"
mv "$APP/web" "$APP/web.previous"
mv "$APP/web.next" "$APP/web"
systemctl restart "$SERVICE"
ready=0
for i in {1..30}; do
 if curl -fsS http://127.0.0.1:8791/api/catalog -o /dev/null; then ready=1; break; fi
 sleep 1
done
test "$ready" = 1
curl --retry 8 --retry-delay 2 --retry-all-errors -fsS "$PUBLIC/" -o "$BACK/root.html"
curl --retry 8 --retry-delay 2 --retry-all-errors -fsS "$PUBLIC/mobile/release.json" -o "$BACK/web-release.json"
grep -q "api.github.com" "$APP/web/app.js"
grep -q "api.github.com" "$APP/web/mobile/pwa.js"
mv "$APP/web.previous" "$BACK/previous-web"
changed=0
echo "OK site atualizado. APK e banco preservados. Backup: $BACK"
