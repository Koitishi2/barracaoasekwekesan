#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]] || { echo "Execute como root." >&2; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for p in /opt/ase-kwe-kesan-sync /var/lib/ase-kwe-kesan-sync /etc/ase-kwe-kesan-sync.env /etc/systemd/system/ase-kwe-kesan-sync.service; do
  [[ ! -e "$p" ]] || { echo "Já existe $p. Instalação interrompida para preservar dados." >&2; exit 1; }
done
command -v python3 >/dev/null
python3 -c 'import sys; assert sys.version_info >= (3,11), "Python 3.11+ necessário"'
command -v ffmpeg >/dev/null || { echo "Instale ffmpeg antes de continuar." >&2; exit 1; }
if ss -ltn 2>/dev/null | grep -q ':8791 '; then echo "Porta 8791 ocupada." >&2; exit 1; fi
id ase-kwe-kesan >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin ase-kwe-kesan
install -d -m 755 /opt/ase-kwe-kesan-sync /opt/ase-kwe-kesan-sync/web /opt/ase-kwe-kesan-sync/updates
install -m 644 "$ROOT/server.py" /opt/ase-kwe-kesan-sync/server.py
install -m 644 "$ROOT"/web/* /opt/ase-kwe-kesan-sync/web/
install -m 644 "$ROOT"/updates/* /opt/ase-kwe-kesan-sync/updates/
install -d -m 700 -o ase-kwe-kesan -g ase-kwe-kesan /var/lib/ase-kwe-kesan-sync
(umask 077; python3 -c 'import secrets; print("ASE_ADMIN_TOKEN="+secrets.token_urlsafe(48)); print("ASE_ADMIN_LOGIN=admin"); print("ASE_ADMIN_PASSWORD="+secrets.token_urlsafe(24))' > /etc/ase-kwe-kesan-sync.env)
install -m 644 "$ROOT/deploy/ase-kwe-kesan-sync.service" /etc/systemd/system/ase-kwe-kesan-sync.service
systemctl daemon-reload
systemctl enable --now ase-kwe-kesan-sync.service
echo "Serviço local iniciado. Configure HTTPS no subdomínio exclusivo antes de usar o APK."
echo "O código de administrador está em /etc/ase-kwe-kesan-sync.env (acesso root)."
echo "Painel web, usuário admin. Senha inicial abaixo, copie e guarde em local seguro."
grep '^ASE_ADMIN_PASSWORD=' /etc/ase-kwe-kesan-sync.env | cut -d= -f2-
