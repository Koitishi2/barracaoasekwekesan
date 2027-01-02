"""Build and optionally publish a single signed Android + web release."""
from pathlib import Path
import argparse, hashlib, json, os, re, shutil, subprocess, sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
from sync_web import version

def run(args, **kw):
    subprocess.run([str(x) for x in args],check=True,**kw)

def digest(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""): h.update(chunk)
    return h.hexdigest()

def signer():
    sdk=os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    if not sdk and os.environ.get("LOCALAPPDATA"):
        sdk=str(Path(os.environ["LOCALAPPDATA"])/"Android/Sdk")
    if not sdk: raise RuntimeError("Configure ANDROID_HOME para verificar a assinatura.")
    exe="apksigner.bat" if os.name=="nt" else "apksigner"
    choices=list((Path(sdk)/"build-tools").glob("*/"+exe))
    if not choices: raise RuntimeError("apksigner não encontrado.")
    return sorted(choices,key=lambda p:tuple(int(x) for x in re.findall(r"\d+",p.parent.name)))[-1]

def publish(package, host):
    if not re.fullmatch(r"[a-zA-Z0-9_.-]+@[a-zA-Z0-9_.:-]+",host):
        raise RuntimeError("Destino SSH inválido.")
    for line in (package/"checksums").read_text(encoding="utf8").splitlines():
        expected,relative=line.split("  ",1)
        file=(package/relative).resolve()
        if not file.is_relative_to(package.resolve()) or digest(file)!=expected:
            raise RuntimeError("Checksum inválido: "+relative)
    if not re.fullmatch(r"ase-sync-[0-9.]+-[a-f0-9]{10}",package.name):
        raise RuntimeError("Nome de pacote inválido.")
    run(["scp","-r",package.name,host+":/tmp/"],cwd=package.parent)
    run(["ssh","-t",host,"bash /tmp/"+package.name+"/publicar.sh"])

def bump():
    code,name=version()
    parts=name.split(".")
    if len(parts)!=3 or not all(x.isdigit() for x in parts):
        raise RuntimeError("Versão sem formato numérico de três partes.")
    parts[-1]=str(int(parts[-1])+1)
    gradle=ROOT/"android/app/build.gradle"
    text=gradle.read_text(encoding="utf8")
    text=re.sub(r"(versionCode\s+)\d+",lambda m:m[1]+str(code+1),text,count=1)
    text=re.sub(r"(versionName\s+)['\"][^'\"]+['\"]",lambda m:m[1]+"'"+'.'.join(parts)+"'",text,count=1)
    gradle.write_text(text,encoding="utf8")

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--publish",help="Destino SSH, por exemplo root@servidor")
    ap.add_argument("--next",action="store_true",help="Incrementar versão Android e web")
    ap.add_argument("--package",type=Path,help="Reenviar um pacote já construído")
    args=ap.parse_args()
    if args.package:
        if not args.publish or args.next: raise RuntimeError("Use --package com --publish, sem --next.")
        publish(args.package.resolve(),args.publish)
        return
    for key in ("ASE_KEYSTORE_PATH","ASE_KEYSTORE_PASSWORD","ASE_KEY_ALIAS","ASE_KEY_PASSWORD"):
        if not os.environ.get(key): raise RuntimeError("Configure "+key+" antes de gerar o release.")
    if not Path(os.environ["ASE_KEYSTORE_PATH"]).is_file(): raise RuntimeError("Keystore não encontrada.")
    if args.next: bump()
    code,name=version()
    run([sys.executable,ROOT/"tools/sync_web.py","--write"])
    run([sys.executable,ROOT/"tools/sync_web.py","--check"])
    run([sys.executable,"-m","unittest","discover","-s","servidor/tests"],cwd=ROOT)
    run(["node","tests/update-notice.test.cjs"],cwd=ROOT)
    run(["node","tests/portable-backup.test.cjs"],cwd=ROOT)
    run(["node","tests/listening.test.cjs"],cwd=ROOT)
    run(["python","-m","unittest","discover","-s","tests","-p","test_karaoke_startup.py"],cwd=ROOT)
    run(["node","tests/karaoke-timing.test.cjs"],cwd=ROOT)
    run(["node","tests/karaoke-player.test.cjs"],cwd=ROOT)
    gradle=ROOT/"android"/("gradlew.bat" if os.name=="nt" else "gradlew")
    run([gradle,":app:assembleRelease"],cwd=ROOT/"android")
    apk=ROOT/"android/app/build/outputs/apk/release/app-release.apk"
    run([signer(),"verify","--verbose",apk])
    sha=digest(apk)
    dist=ROOT/"dist"
    dist.mkdir(exist_ok=True)
    package=dist/("ase-sync-"+name+"-"+sha[:10])
    if package.exists():
        raise RuntimeError("Pacote já existe. Confira "+str(package)+" antes de repetir.")
    package.mkdir()
    shutil.copy2(apk,package/("ase-kwe-kesan-"+name+".apk"))
    for f in ("server.py","transcription_quality.py","contributions.py","recovery.py","learning.py","listening.py","karaoke_bank.py","app_versions.py"):
        shutil.copy2(ROOT/"servidor"/f,package/f)
    shutil.copytree(ROOT/"servidor/web",package/"web")
    (package/"publicar.sh").write_bytes((ROOT/"servidor/deploy/publicar-sincronizado.sh").read_bytes().replace(b"\r\n",b"\n"))
    latest={"versionCode":code,"versionName":name,"apkUrl":"https://cantos.umaamigaarquiteta.cloud/updates/ase-kwe-kesan-"+name+".apk","sha256":sha}
    (package/"latest.json").write_text(json.dumps(latest,indent=2)+"\n",encoding="utf8")
    files=sorted(p for p in package.rglob("*") if p.is_file())
    (package/"checksums").write_text("".join(digest(p)+"  "+p.relative_to(package).as_posix()+"\n" for p in files),encoding="utf8",newline="\n")
    print("Pacote sincronizado:",package,flush=True)
    if args.publish:
        publish(package,args.publish)

if __name__=="__main__":
    main()

