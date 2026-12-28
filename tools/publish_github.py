"""Publish a signed Android package to the public GitHub Releases repository."""
from pathlib import Path
import argparse, hashlib, json, re, subprocess, tempfile

ROOT=Path(__file__).resolve().parents[1]
REPO="Koitishi2/barracaoasekwekesan"

def run(*args, capture=False):
    return subprocess.run(args,cwd=ROOT,check=True,text=True,capture_output=capture)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("package",type=Path)
    args=p.parse_args()
    package=args.package.resolve()
    manifest=json.loads((package/"latest.json").read_text(encoding="utf8"))
    name=manifest["versionName"];code=manifest["versionCode"]
    if not re.fullmatch(r"0\.0\.[0-9]{1,6}",name) or int(name.split(".")[-1])!=code:
        raise SystemExit("Versão incompatível com a convenção Android.")
    gradle=(ROOT/"android/app/build.gradle").read_text(encoding="utf8")
    if not re.search(r"versionCode\s+"+str(code)+r"\b",gradle) or not re.search(r"versionName\s+['\"]"+re.escape(name)+r"['\"]",gradle):
        raise SystemExit("Versão do código diferente do pacote.")
    apk=package/("ase-kwe-kesan-"+name+".apk")
    h=hashlib.sha256()
    with apk.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""):h.update(chunk)
    if h.hexdigest()!=manifest["sha256"]:raise SystemExit("SHA-256 inválido.")
    if run("git","status","--porcelain",capture=True).stdout.strip():
        raise SystemExit("Faça commit das alterações antes de publicar.")
    tag="android-v"+name
    existing=subprocess.run(["gh","release","view",tag,"--repo",REPO],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    if existing.returncode==0:raise SystemExit("Release já existe. Não será substituída.")
    changelog=(ROOT/"CHANGELOG.md").read_text(encoding="utf8")
    match=re.search(r"(?m)^## "+re.escape(name)+r"[^\n]*\n([\s\S]*?)(?=^## |\Z)",changelog)
    if not match:raise SystemExit("Registre esta versão no CHANGELOG.md.")
    commit=run("git","rev-parse","HEAD",capture=True).stdout.strip()
    run("git","push","origin","HEAD")
    with tempfile.NamedTemporaryFile(mode="w",encoding="utf8",suffix=".md",delete=False) as notes:
        notes.write(match.group(0));notes_path=Path(notes.name)
    try:
        run("gh","release","create",tag,str(apk),"--repo",REPO,"--target",commit,"--title","Android "+name,
            "--notes-file",str(notes_path),"--latest")
    finally:notes_path.unlink(missing_ok=True)
    print("Release publicada:",tag)

if __name__=="__main__":main()
