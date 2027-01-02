"""Prepare a web/API deployment without uploading the Android APK."""
from pathlib import Path
import hashlib, shutil, sys
from sync_web import ROOT, version

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def main():
    code,name=version()
    dest=ROOT/'dist'/('ase-api-web-'+str(code))
    if dest.exists():shutil.rmtree(dest)
    dest.mkdir(parents=True)
    for f in ('server.py','transcription_quality.py','contributions.py','recovery.py','learning.py','listening.py','karaoke_bank.py','app_versions.py'):
        shutil.copy2(ROOT/'servidor'/f,dest/f)
    shutil.copytree(ROOT/'servidor/web',dest/'web')
    shutil.copy2(ROOT/'servidor/deploy/publicar-api-web-github.sh',dest/'publicar.sh')
    files=sorted(p for p in dest.rglob('*') if p.is_file())
    (dest/'checksums').write_text(''.join(digest(p)+'  '+p.relative_to(dest).as_posix()+'\n' for p in files),encoding='utf8',newline='\n')
    bat="""@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\\publish-ssh-logged.ps1" -PackageName ase-api-web-CODE
echo Codigo de saida: %ERRORLEVEL%
pause
""".replace('CODE',str(code))
    (ROOT/('Publicar-api-web-'+str(code)+'.bat')).write_bytes(bat.replace('\n','\r\n').encode('ascii','replace'))
    print(dest)
if __name__=='__main__':main()
