#!/usr/bin/env bash
set -Eeuo pipefail
SOURCE=${1:?Informe listening.py}
EXPECTED=${2:?Informe SHA-256}
APP=/opt/ase-kwe-kesan-sync
SERVICE=ase-kwe-kesan-sync
test -f "$SOURCE"
echo "$EXPECTED  $SOURCE" | sha256sum -c -
python3 -m py_compile "$SOURCE"
BACK=$(mktemp -d /var/backups/ase-listening-XXXXXX)
cp -a "$APP/listening.py" "$BACK/listening.py"
rollback(){
 rc=$?
 trap - EXIT
 if (( rc != 0 )); then
  echo "Falha na validacao. Restaurando listening.py."
  install -m 644 "$BACK/listening.py" "$APP/listening.py"
  systemctl restart "$SERVICE" || true
 fi
 exit "$rc"
}
trap rollback EXIT
install -m 644 "$SOURCE" "$APP/listening.py"
systemctl restart "$SERVICE"
ready=0
for i in {1..30}; do
 if curl -fsS http://127.0.0.1:8791/api/catalog -o /dev/null; then ready=1; break; fi
 sleep 1
done
test "$ready" = 1
systemctl is-active --quiet "$SERVICE"
echo "OK protecao de escuta publicada. Backup: $BACK"
