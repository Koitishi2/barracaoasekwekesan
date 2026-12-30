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
    for f in ('server.py','transcription_quality.py','contributions.py','recovery.py','learning.py','listening.py'):
        shutil.copy2(ROOT/'servidor'/f,dest/f)
    shutil.copytree(ROOT/'servidor/web',dest/'web')
    shutil.copy2(ROOT/'servidor/deploy/publicar-api-web-github.sh',dest/'publicar.sh')
    files=sorted(p for p in dest.rglob('*') if p.is_file())
    (dest/'checksums').write_text(''.join(digest(p)+'  '+p.relative_to(dest).as_posix()+'\n' for p in files),encoding='utf8',newline='\n')
    bat='''@echo off
title Asé Kwe Kesan - API e web
cd /d "%USERPROFILE%\\Downloads\\barracaoasekwekesan\\dist"
echo Digite a senha SSH quando solicitada. Nenhum APK sera enviado.
scp -r ase-api-web-CODE root@2.24.124.76:/tmp/
if errorlevel 1 goto erro
ssh -t root@2.24.124.76 "bash /tmp/ase-api-web-CODE/publicar.sh"
if errorlevel 1 goto erro
echo Publicacao concluida.
pause
exit /b 0
:erro
echo Falha na publicacao. Confira a mensagem acima.
pause
exit /b 1
'''.replace('CODE',str(code))
    (ROOT/('Publicar-api-web-'+str(code)+'.bat')).write_bytes(bat.replace('\n','\r\n').encode('ascii','replace'))
    print(dest)
if __name__=='__main__':main()
