"""Transfer and install a release through one interactive SSH connection."""
from pathlib import Path
import re, subprocess, sys, tarfile, tempfile

root = Path(__file__).resolve().parents[1]
name = sys.argv[1]
if not re.fullmatch(r"ase-sync-[0-9.]+-[a-f0-9]{10}", name):
    raise SystemExit("Nome de pacote inválido.")
package = root / "dist" / name
if not (package / "publicar.sh").is_file():
    raise SystemExit("Pacote não encontrado.")
with tempfile.TemporaryFile() as archive:
    with tarfile.open(fileobj=archive, mode="w") as tar:
        tar.add(package, arcname=name)
    archive.seek(0)
    print("Digite a senha SSH uma única vez. Aguarde a transferência e instalação.", flush=True)
    command = f"tar -xf - -C /tmp && bash /tmp/{name}/publicar.sh"
    result = subprocess.run(["ssh", "-T", "root@2.24.124.76", command], stdin=archive)
    print(f"Publicação encerrada. Código SSH: {result.returncode}", flush=True)
    sys.exit(result.returncode)
