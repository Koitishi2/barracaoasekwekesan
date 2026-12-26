#!/usr/bin/env python3
"""Valida HTTPS e sincronização com um canto sintético temporário."""
import argparse
import hashlib
import io
import json
import math
import os
import struct
import sys
import urllib.error
import urllib.request
import uuid
import wave
from pathlib import Path
from urllib.parse import urlsplit

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--url",required=True)
    p.add_argument("--env",default="/etc/ase-kwe-kesan-sync.env")
    args=p.parse_args()
    parsed=urlsplit(args.url)
    if parsed.scheme!="https" or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path not in ("","/"):
        raise SystemExit("Informe uma origem HTTPS sem caminho.")
    origin=args.url.rstrip("/")
    values=dict(line.split("=",1) for line in Path(args.env).read_text().splitlines() if "=" in line)
    admin=values.get("ASE_ADMIN_TOKEN","")
    if len(admin)<32:
        raise SystemExit("Código administrativo ausente.")
    opener=urllib.request.build_opener(NoRedirect)
    def call(path,token,method="GET",data=None,headers=None,expected=200):
        h={**({"Authorization":"Bearer "+token} if token else {}),**(headers or {})}
        req=urllib.request.Request(origin+path,data=data,headers=h,method=method)
        try: response=opener.open(req,timeout=200)
        except urllib.error.HTTPError as e: response=e
        with response:
            body=response.read(64*1024*1024+1)
            if len(body)>64*1024*1024: raise RuntimeError("Resposta excessiva.")
            if response.status!=expected: raise RuntimeError(f"{method} {path.split('?')[0]}: HTTP {response.status}, esperado {expected}.")
            return body,response.headers
    def obj(path,token):
        return json.loads(call(path,token)[0])
    def json_call(path,token,method,data,expected):
        return json.loads(call(path,token,method,json.dumps(data).encode(),{"Content-Type":"application/json"},expected)[0])
    tag=uuid.uuid4().hex
    name="Verificação técnica "+tag
    song_id=uuid.uuid4().hex
    member_id=None
    attempted_song=False
    errors=[]
    try:
        assert obj("/api/me",admin)["role"]=="admin", "Acesso administrativo inválido."
        member=json_call("/api/users",admin,"POST",{"name":name,"role":"member"},201)
        member_id=member["id"];token=member["token"]
        raw=io.BytesIO()
        with wave.open(raw,"wb") as w:
            w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000)
            w.writeframes(b"".join(struct.pack("<h",round(1000*math.sin(2*math.pi*440*i/16000))) for i in range(16000)))
        meta=json.dumps({"title":name,"singer":"Teste técnico","category":"Outros",
            "rows":[{"start":0,"end":1,"text":"Teste","words":[{"word":"Teste","start":0,"end":1}]}]},ensure_ascii=False).encode()
        body=struct.pack(">I",len(meta))+meta+raw.getvalue()
        attempted_song=True
        call("/api/songs/"+song_id,token,"PUT",body,{"If-None-Match":"*","Content-Type":"application/octet-stream"})
        catalog,headers=call("/api/catalog","")
        assert any(s["id"]==song_id for s in json.loads(catalog)["songs"]), "Canto ausente do catálogo."
        call("/api/catalog","",headers={"If-None-Match":headers["ETag"]},expected=304)
        info=obj("/api/songs/"+song_id,"")
        audio,_=call("/api/songs/"+song_id+"/audio?format=aac","")
        assert hashlib.sha256(audio).hexdigest()==info["streamSha256"], "Hash do áudio divergente."
        print("OK HTTPS, autenticação, upload, catálogo, ETag e áudio AAC.")
    except Exception as e:
        errors.append(str(e))
    finally:
        if attempted_song:
            try:
                info=obj("/api/songs/"+song_id,admin)
                call("/api/songs/"+song_id,admin,"DELETE",headers={"If-Match":str(info["revision"])})
            except Exception as e:
                errors.append("Confira o canto de teste "+song_id+": "+str(e))
        if not member_id:
            try:
                users=obj("/api/users",admin)["users"]
                member_id=next((u["id"] for u in users if u["name"]==name),None)
            except Exception as e:
                errors.append("Confira o acesso de teste "+name+": "+str(e))
        if member_id:
            try: call("/api/users/"+member_id,admin,"DELETE")
            except Exception as e: errors.append("Confira o acesso de teste "+member_id+": "+str(e))
    if errors:
        for error in errors: print("ERRO:",error,file=sys.stderr)
        return 1
    print("OK canto sintético retirado e acesso de teste desativado.")
    return 0

if __name__=="__main__":
    sys.exit(main())
