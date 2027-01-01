from pathlib import Path
import hashlib, shutil

root = Path(__file__).resolve().parents[1]
package = root / "dist" / "ase-player-web-42"
if package.exists():
    raise SystemExit("Pacote já existe. Confira o conteúdo antes de recriar.")
package.mkdir(parents=True)
shutil.copytree(root / "servidor/web/mobile", package / "mobile")
script = r"""#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"
sha256sum -c checksums
APP=/opt/ase-kwe-kesan-sync/web
test -d "$APP/mobile" && test ! -e "$APP/mobile.next" && test ! -e "$APP/mobile.previous"
BACK=$(mktemp -d /var/backups/ase-player-XXXXXX)
cp -a mobile "$APP/mobile.next"
chmod -R a+rX "$APP/mobile.next"
mv "$APP/mobile" "$APP/mobile.previous"
if ! mv "$APP/mobile.next" "$APP/mobile"; then
 mv "$APP/mobile.previous" "$APP/mobile"
 exit 1
fi
rollback(){
 rc=$?
 trap - EXIT
 if (( rc != 0 )); then
  mv "$APP/mobile" "$BACK/failed-mobile"
  mv "$APP/mobile.previous" "$APP/mobile"
  echo "Versão anterior restaurada."
 fi
 exit "$rc"
}
trap rollback EXIT
curl --retry 8 --retry-delay 2 --retry-all-errors -fsS "https://cantos.umaamigaarquiteta.cloud/mobile/app.js?verify=illustrated42" -o "$BACK/public-app.js"
cmp mobile/app.js "$BACK/public-app.js"
for asset in illustrated.css art-player-exu.webp art-player-caboclo.webp art-player-pombagira.webp; do
 curl --retry 8 --retry-delay 2 --retry-all-errors -fsS "https://cantos.umaamigaarquiteta.cloud/mobile/$asset?verify=illustrated42" -o "$BACK/$asset"
 cmp "mobile/$asset" "$BACK/$asset"
done
mv "$APP/mobile.previous" "$BACK/previous-mobile"
trap - EXIT
echo "OK player web publicado. Backup: $BACK"
"""
(package / "publicar.sh").write_text(script, encoding="utf8", newline="\n")
files = sorted(p for p in package.rglob("*") if p.is_file())
(package / "checksums").write_text("".join(hashlib.sha256(p.read_bytes()).hexdigest()+"  "+p.relative_to(package).as_posix()+"\n" for p in files), encoding="utf8", newline="\n")
print(package)
