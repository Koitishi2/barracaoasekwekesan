#!/usr/bin/env python3
"""Private Asé Kwe Kesan catalog. Run behind an HTTPS reverse proxy."""
import argparse, base64, hashlib, hmac, json, math, os, re, secrets, shutil, sqlite3
import struct, subprocess, tempfile, threading, time, uuid, wave
import transcription_quality
import karaoke_bank
import app_versions
from concurrent.futures import ThreadPoolExecutor
import contributions
import recovery
import learning
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

MAX_AUDIO = 64 * 1024 * 1024
MAX_META = 2 * 1024 * 1024
CATEGORIES = {"Exu", "Caboclo", "Pombagira", "Preto Velho", "Erê", "Boiadeiro", "Baiano", "Marinheiro", "Malandro", "Ritos", "Orixá", "Vodum", "Outros"}
ID = re.compile(r"^[a-f0-9]{32}$")
WEB = Path(__file__).parent / "web"
UPLOADS = threading.BoundedSemaphore(3)
TRANSCRIPTIONS = threading.BoundedSemaphore(2)
TRANSCRIBE_LOCK = threading.Lock()
ALIGNMENT_JOBS = {}
ALIGNMENT_LOCK = threading.Lock()
TRANSCRIBE_REQUESTS = {}
SERVICE_CHECKS = {}
SERVICE_CHECK_LOCK = threading.Lock()
AUTH_ATTEMPTS = {}
AUTH_LOCK = threading.Lock()
SUGGESTION_ATTEMPTS = {}
SUGGESTION_LOCK = threading.Lock()


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


@contextmanager
def connect(root):
    db = sqlite3.connect(root / "catalog.sqlite", timeout=20)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def lyrics_text(rows):
    return "\n".join(str(row.get("text", "")).strip() for row in rows
                     if isinstance(row, dict) and str(row.get("text", "")).strip())


def initialize(root):
    root.mkdir(parents=True, exist_ok=True)
    (root / "audio").mkdir(exist_ok=True)
    (root / "tmp").mkdir(exist_ok=True)
    with connect(root) as db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE, role TEXT NOT NULL, active INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS songs(id TEXT PRIMARY KEY, metadata TEXT NOT NULL,
          sha256 TEXT NOT NULL, revision INTEGER NOT NULL, updated INTEGER NOT NULL,
          owner TEXT NOT NULL REFERENCES users(id), active INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS service_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS song_reviews(song_id TEXT PRIMARY KEY REFERENCES songs(id),
          status TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, reviewed INTEGER, reviewer TEXT);
        CREATE TABLE IF NOT EXISTS song_revision_history(song_id TEXT NOT NULL REFERENCES songs(id),
          revision INTEGER NOT NULL, metadata TEXT NOT NULL, saved INTEGER NOT NULL, PRIMARY KEY(song_id,revision));
        CREATE TABLE IF NOT EXISTS song_suggestions(id TEXT PRIMARY KEY, song_id TEXT NOT NULL, body TEXT NOT NULL, created REAL NOT NULL, status TEXT NOT NULL DEFAULT 'pending');
        """)
        columns={row[1] for row in db.execute("PRAGMA table_info(users)")}
        if "login" not in columns: db.execute("ALTER TABLE users ADD COLUMN login TEXT")
        if "password_salt" not in columns: db.execute("ALTER TABLE users ADD COLUMN password_salt TEXT")
        if "password_hash" not in columns: db.execute("ALTER TABLE users ADD COLUMN password_hash TEXT")
        db.execute("INSERT OR IGNORE INTO song_reviews(song_id,status,created) SELECT id,'pending',updated FROM songs WHERE active=1")
        contributions.initialize(db)
        recovery.initialize(db)
        learning.initialize(db)
        karaoke_bank.initialize(db, root)
        app_versions.initialize(db)
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS users_login_unique ON users(login) WHERE login IS NOT NULL")
        db.execute("DELETE FROM service_settings WHERE key='openai_transcription'")
        # Published lyrics and timing are immutable during startup and updates.


def bootstrap(root, token, admin_login="", admin_password=""):
    if len(token) < 32:
        raise ValueError("ASE_ADMIN_TOKEN precisa ter pelo menos 32 caracteres aleatórios.")
    with connect(root) as db:
        row = db.execute("SELECT id,password_hash FROM users WHERE id='admin'").fetchone()
        if row:
            db.execute("UPDATE users SET token_hash=?,active=1 WHERE id='admin'", (digest(token),))
        else:
            db.execute("INSERT INTO users(id,name,token_hash,role,active) VALUES ('admin','Administrador',?,'admin',1)", (digest(token),))
        if admin_login and admin_password and (not row or not row["password_hash"]):
            if not re.fullmatch(r"[a-z0-9._-]{3,32}",admin_login) or len(admin_password)<16:
                raise ValueError("Credencial administrativa inválida.")
            salt=secrets.token_bytes(16);password_hash=hashlib.pbkdf2_hmac("sha256",admin_password.encode(),salt,210000).hex()
            db.execute("UPDATE users SET login=?,password_salt=?,password_hash=? WHERE id='admin'",(admin_login,salt.hex(),password_hash))


def karaoke_changed(previous, current, previous_sha=None, current_sha=None):
    """Only audio or lyric/timing changes invalidate a review."""
    return previous_sha != current_sha or previous.get("rows", []) != current.get("rows", [])


def validate_meta(data):
    if not isinstance(data, dict):
        raise ValueError("Metadados inválidos.")
    title, singer, category = (str(data.get(k, "")).strip() for k in ("title", "singer", "category"))
    if not 1 <= len(title) <= 120 or not 1 <= len(singer) <= 120 or category not in CATEGORIES:
        raise ValueError("Informe nome, cantor e categoria válidos.")
    rows = data.get("rows", [])
    if not isinstance(rows, list) or len(rows) > 10000:
        raise ValueError("Versos inválidos.")
    notes = data.get("notes", "")
    if not isinstance(notes, str) or len(notes) > 30000:
        raise ValueError("Texto complementar inválido.")
    return {"title": title, "singer": singer, "category": category, "rows": rows, "text": lyrics_text(rows), "notes": notes}


def transcription_keys(root):
    with connect(root) as db:
        rows={r["key"]:r["value"] for r in db.execute("SELECT key,value FROM service_settings WHERE key IN ('gemini_primary','gemini_fallback','qwen_key','qwen_workspace','qwen_region')")}
    return {"gemini_primary":rows.get("gemini_primary","") or os.environ.get("GEMINI_API_KEY","").strip(),
            "gemini_fallback":rows.get("gemini_fallback","") or os.environ.get("GEMINI_API_KEY_FALLBACK","").strip(),
            "qwen_key":rows.get("qwen_key", ""), "qwen_workspace":rows.get("qwen_workspace", ""),
            "qwen_region":rows.get("qwen_region", "singapore")}


def save_transcription_keys(root,data):
    if not isinstance(data,dict):raise ValueError("Configuração inválida.")
    if data.get("clear") is True:
        with connect(root) as db:db.execute("DELETE FROM service_settings WHERE key IN ('gemini_primary','gemini_fallback','qwen_key','qwen_workspace','qwen_region','deepseek_fallback')")
        return
    values=[]
    for field in ("primaryKey","fallbackKey","qwenKey"):
        value=data.get(field,"")
        if not isinstance(value,str):raise ValueError("Confira as chaves Gemini.")
        value=value.strip()
        if value and (len(value)<20 or len(value)>512 or any(c.isspace() for c in value)):raise ValueError("Confira a chave Gemini.")
        values.append(value)
    workspace=data.get("qwenWorkspace", "")
    region=data.get("qwenRegion", "")
    if not isinstance(workspace,str) or (workspace and not re.fullmatch(r'[A-Za-z0-9-]{3,100}',workspace)):
        raise ValueError("Workspace Qwen inválido.")
    if region and region not in ('singapore','frankfurt','beijing'): raise ValueError("Região Qwen inválida.")
    with connect(root) as db:
        for field,value in zip(("gemini_primary","gemini_fallback","qwen_key","qwen_workspace","qwen_region"),values+[workspace,region]):
            if value:db.execute("INSERT INTO service_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",(field,value))


def key_status(value):
    return {"configured":bool(value),"hint":("••••"+value[-4:] if value else "")}


def transcription_status(root):
    keys=transcription_keys(root)
    return {"provider":"Qwen / Gemini","model":"qwen-audio-3.1-asr-flash","primary":key_status(keys["gemini_primary"]),"fallback":key_status(keys["gemini_fallback"]),
            "qwen":key_status(keys["qwen_key"]),"qwenWorkspace":keys["qwen_workspace"],"qwenRegion":keys["qwen_region"]}


def check_transcription_services(root):
    keys=transcription_keys(root)
    regions={'singapore':'ap-southeast-1','frankfurt':'eu-central-1','beijing':'cn-beijing'}
    workspace=keys['qwen_workspace']; region=keys['qwen_region']
    def check(item):
        name,key=item
        if not key:return name,{'state':'unconfigured','message':'Não configurada'}
        if name=='qwen' and (not re.fullmatch(r'[A-Za-z0-9-]{3,100}',workspace or '') or region not in regions):
            return name,{'state':'unconfigured','message':'Configure workspace e região'}
        cache_key=hashlib.sha256((name+key+workspace+region).encode()).hexdigest()
        with SERVICE_CHECK_LOCK:
            cached=SERVICE_CHECKS.get(cache_key)
            if cached and time.time()-cached[0]<60:return name,cached[1]
        if name=='qwen':
            url=f'https://{workspace}.{regions[region]}.maas.aliyuncs.com/api/v1/models'
            headers={'Authorization':'Bearer '+key}
        else:
            url='https://generativelanguage.googleapis.com/v1beta/models/gemini-transcribe-1'
            headers={'x-goog-api-key':key}
        try:
            with urlopen(Request(url,headers=headers),timeout=10) as response:
                response.read(1024)
            result={'state':'online','message':'Online · chave aceita'}
        except HTTPError as e:
            message='Chave ou acesso recusado' if e.code in (401,403) else ('Limite de uso atingido' if e.code==429 else 'API indisponível')
            result={'state':'error','message':message}
        except (URLError,TimeoutError,OSError):result={'state':'error','message':'Sem conexão com a API'}
        result['checkedAt']=int(time.time())
        with SERVICE_CHECK_LOCK:
            if len(SERVICE_CHECKS)>100:SERVICE_CHECKS.clear()
            SERVICE_CHECKS[cache_key]=(time.time(),result)
        return name,result
    with ThreadPoolExecutor(max_workers=3) as pool:
        return dict(pool.map(check,[('qwen',keys['qwen_key']),('gemini',keys['gemini_primary']),('geminiFallback',keys['gemini_fallback'])]))


def _gemini_json(request, timeout=100):
    with urlopen(request,timeout=timeout) as response:
        return json.loads(response.read()),response.headers


def _qwen_one(key, workspace, region, audio, duration):
    domains={'singapore':'ap-southeast-1','frankfurt':'eu-central-1','beijing':'cn-beijing'}
    if not re.fullmatch(r'[A-Za-z0-9-]{3,100}',workspace or '') or region not in domains:
        raise RuntimeError('Configure o workspace e a região Qwen.')
    url=f'https://{workspace}.{domains[region]}.maas.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation'
    payload={'model':'qwen-audio-3.1-asr-flash','input':{'messages':[{'role':'user','content':[
        {'type':'input_audio','input_audio':{'data':'data:audio/wav;base64,'+base64.b64encode(audio).decode('ascii')}}]}]},
        'parameters':{'format':'wav','language_hints':['pt'],'vocabulary':{word:3 for word in
        ['Exu','Tranca-Ruas','Maria Mulambo','Pombagira','Tata Caveira','Zé Pilintra','Ogã','atabaque','Jurema','Aguê','Xirê','Asé']}}}
    req=Request(url,data=json.dumps(payload,ensure_ascii=False).encode(),headers={
        'Authorization':'Bearer '+key,'Content-Type':'application/json','X-DashScope-SSE':'disable'},method='POST')
    result,_=_gemini_json(req,150)
    output=result.get('output') or {}
    transcript=str(output.get('text') or '').strip()
    sentences=output.get('sentences') or ([output['sentence']] if isinstance(output.get('sentence'),dict) else [])
    timed=[]
    for sentence in sentences:
        for word in sentence.get('words',[]) or []:
            try:
                label=str(word.get('text') or '').strip()
                start=float(word['begin_time'])/1000; end=float(word['end_time'])/1000
                if label and 0<=start<end<=duration+1:
                    timed.append({'word':label,'start':start,'end':end})
            except (KeyError,TypeError,ValueError): continue
    if not transcript or not timed: raise RuntimeError('Qwen não retornou texto com tempos válidos.')
    return transcription_verses(transcript,duration,timed),transcript


def _gemini_upload(key, audio):
    mime='audio/wav'
    metadata=json.dumps({"file":{"display_name":"ase-kwe-kesan-transcription.wav"}}).encode()
    start=Request("https://generativelanguage.googleapis.com/upload/v1beta/files",data=metadata,headers={
        "x-goog-api-key":key,"X-Goog-Upload-Protocol":"resumable","X-Goog-Upload-Command":"start",
        "X-Goog-Upload-Header-Content-Length":str(len(audio)),"X-Goog-Upload-Header-Content-Type":mime,
        "Content-Type":"application/json"},method="POST")
    with urlopen(start,timeout=30) as response:
        headers=response.headers
    upload_url=headers.get('x-goog-upload-url')
    if not upload_url: raise RuntimeError("Gemini não forneceu endereço para o áudio.")
    finish=Request(upload_url,data=audio,headers={"Content-Length":str(len(audio)),"X-Goog-Upload-Offset":"0",
        "X-Goog-Upload-Command":"upload, finalize","Content-Type":mime},method="POST")
    result,_=_gemini_json(finish,60)
    file=result.get('file',result)
    if not file.get('uri'): raise RuntimeError("Gemini não confirmou o recebimento do áudio.")
    return file.get('name',''),file['uri'],file.get('mimeType',mime)


def _gemini_delete_file(key,name):
    if not name: return
    try:
        req=Request("https://generativelanguage.googleapis.com/v1beta/"+name,headers={"x-goog-api-key":key},method="DELETE")
        with urlopen(req,timeout=15): pass
    except Exception: pass


def _gemini_one(key,audio,duration):
    name,uri,mime=_gemini_upload(key,audio)
    try:
        payload={"model":"gemini-transcribe-1","input":[{"type":"audio","uri":uri,"mime_type":mime}],
            "generation_config":{"transcription_config":{"language_codes":["pt-BR"],
                "custom_vocabulary":["Asé Kwe San","Exu","Tranca-Ruas","Maria Mulambo","Tata Caveira","Zé Pilintra","Pombagira","Ogã","atabaque","Jurema","Legba","Aizan","Bessém","Dan","Sogbô","Hevioso","Azonsu","Sakpatá","Mawu","Lissá","Loko","Agué","Agbê","Tobossi","Vodunsi","Doté","Doné","Huntó","Sató","Bravum","Adarrum","Zandró","Dorozan","Xirê","Asé","Ekédi"],
                "mode":{"type":"verbatim","timestamp_granularities":["word"]}}}}
        req=Request("https://generativelanguage.googleapis.com/v1beta/interactions",data=json.dumps(payload,ensure_ascii=False).encode(),
            headers={"x-goog-api-key":key,"Content-Type":"application/json"},method="POST")
        result,_=_gemini_json(req,150)
        steps=result.get('steps',[]) or []
        transcript=str(result.get('output_text') or '').strip()
        if not transcript:
            transcript="\n".join(str(content.get('text','')) for step in steps for content in (step.get('content',[]) or []) if content.get('text')).strip()
        timed=[]
        for step in steps:
            for content in step.get('content',[]) or []:
                for ann in content.get('annotations',[]) or []:
                    if ann.get('type')!='word_info' or not ann.get('text'): continue
                    try:
                        start=float(str(ann.get('start_offset','0s')).removesuffix('s'))
                        end=float(str(ann.get('end_offset','0s')).removesuffix('s'))
                    except (ValueError,TypeError): continue
                    timed.append({"word":str(ann['text']),"start":max(0,start),"end":max(start,end)})
        if not transcript: raise RuntimeError("Gemini não retornou texto de transcrição.")
        return transcription_verses(transcript,duration,timed),transcript
    finally:
        _gemini_delete_file(key,name)


def transcribe_audio(root,audio,duration,validator=None):
    if len(audio)>100*1024*1024:raise RuntimeError("O áudio excede o limite de 100 MiB.")
    keys=transcription_keys(root)
    errors=[];quality_error=None
    def check(rows):
        if validator:
            try:validator(rows)
            except ValueError as e:
                nonlocal quality_error
                quality_error=str(e)
                raise
    if keys['qwen_key'] and keys['qwen_workspace']:
        try:
            rows,transcript=_qwen_one(keys['qwen_key'],keys['qwen_workspace'],keys['qwen_region'],audio,duration)
            check(rows)
            return rows,transcript,'qwen-audio-3.1-asr-flash'
        except HTTPError as e: errors.append(('qwen',e.code))
        except (URLError,TimeoutError): errors.append(('qwen','network'))
        except (ValueError,RuntimeError,TypeError,AttributeError): errors.append(('qwen','response'))
    candidates=list(dict.fromkeys(k for k in (keys['gemini_primary'],keys['gemini_fallback']) if k))
    if not candidates and not errors:raise RuntimeError('Configure Qwen ou Gemini no painel administrativo.')
    for key in candidates:
        try:
            rows,transcript=_gemini_one(key,audio,duration)
            check(rows)
            return rows,transcript,"gemini-transcribe-1"
        except HTTPError as e:errors.append(('gemini',e.code))
        except (URLError,TimeoutError):errors.append(('gemini',"network"))
        except (ValueError,RuntimeError):errors.append(('gemini',"response"))
    if quality_error:raise ValueError(quality_error)
    if ('gemini',429) in errors or (not candidates and ('qwen',429) in errors):raise RuntimeError("O serviço de transcrição atingiu o limite de uso. Confira a configuração e tente novamente.")
    if any(code in (401,403) for _,code in errors):raise RuntimeError("Uma chave de transcrição foi recusada. Confira a configuração no painel.")
    raise RuntimeError("Transcrição indisponível ou sem resultado válido. O áudio foi preservado; tente novamente.")

def transcribe_segmented(root, audio, duration):
    """Re-estimate long recordings from short overlapping audio windows."""
    import io, wave
    annotations=[]
    with wave.open(io.BytesIO(audio), 'rb') as source:
        rate=source.getframerate();total=source.getnframes()
        params=source.getparams()
        if not rate or params.comptype!='NONE':raise ValueError('Formato de áudio inválido.')
        step=40;overlap=1.5
        for base in range(0, int(total/rate)+1, step):
            stop=min(total/rate,base+step)
            if stop<=base:break
            start=max(0,base-overlap);end=min(total/rate,stop+overlap)
            source.setpos(int(start*rate))
            frames=source.readframes(int(end*rate)-int(start*rate))
            buf=io.BytesIO()
            with wave.open(buf,'wb') as out:
                out.setparams(params);out.writeframes(frames)
            def valid(rows):
                if not any(r.get('words') for r in rows):
                    raise ValueError('Trecho sem tempos de palavras.')
            rows,_,_=transcribe_audio(root,buf.getvalue(),end-start,validator=valid)
            for row in rows:
                for word in row.get('words',[]):
                    a=float(word['start'])+start;b=float(word['end'])+start
                    midpoint=(a+b)/2
                    if base<=midpoint<stop and b>a:
                        annotations.append({'word':word['word'],'start':a,'end':min(b,duration)})
    annotations.sort(key=lambda w:w['start'])
    return [{'words':annotations}]


def transcription_verses(transcript,duration,timed_words=None):
    lines=[line.strip(" \t-•") for line in str(transcript).replace("\r","\n").split("\n") if line.strip(" \t-•")]
    if not lines: raise RuntimeError("Gemini retornou uma transcrição vazia.")
    if len(lines)==1:
        phrases=[part.strip() for part in re.split(r"(?<=[.!?;])\s+",lines[0]) if part.strip()]
        if len(phrases)>1: lines=phrases
    return transcription_quality.align_transcript(lines, duration, timed_words or [])


def allow_transcription(address):
    now=time.time()
    with TRANSCRIBE_LOCK:
        recent=[x for x in TRANSCRIBE_REQUESTS.get(address,[]) if now-x<3600]
        if len(recent)>=12: TRANSCRIBE_REQUESTS[address]=recent;return False
        recent.append(now);TRANSCRIBE_REQUESTS[address]=recent
        if len(TRANSCRIBE_REQUESTS)>4096:
            for key,values in list(TRANSCRIBE_REQUESTS.items()):
                if not values or now-values[-1]>3600: TRANSCRIBE_REQUESTS.pop(key,None)
    return True


def wav_duration(path):
    try:
        with wave.open(str(path), "rb") as f:
            if f.getnchannels() != 1 or f.getsampwidth() != 2 or f.getframerate() != 16000 or f.getcomptype() != "NONE":
                return None
            return f.getnframes() / f.getframerate()
    except (wave.Error, EOFError, OSError):
        return None


def normalize_audio(source, target):
    duration = wav_duration(source)
    if duration is not None:
        shutil.copyfile(source, target)
    else:
        with source.open("rb") as f:
            magic = f.read(16)
        if magic.startswith(b"RIFF") and magic[8:12] == b"WAVE":
            fmt = "wav"
        elif magic.startswith(b"OggS"):
            fmt = "ogg"
        elif magic.startswith(b"fLaC"):
            fmt = "flac"
        elif magic.startswith(b"ID3") or (len(magic) > 1 and magic[0] == 255 and magic[1] & 0xE0 == 0xE0):
            fmt = "mp3"
        elif magic[4:8] == b"ftyp":
            fmt = "mov"
        else:
            raise ValueError("Formato de áudio não reconhecido.")
        try:
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y",
                "-protocol_whitelist", "file,pipe", "-f", fmt, "-i", str(source), "-vn",
                "-t", "1801", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(target)],
                check=True, timeout=180, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except (OSError, subprocess.SubprocessError):
            raise ValueError("Áudio inválido. Envie WAV mono 16 kHz ou instale ffmpeg no servidor.")
        duration = wav_duration(target)
    if duration is None or not 0 < duration <= 1800 or target.stat().st_size > MAX_AUDIO:
        raise ValueError("O áudio deve ter até 30 minutos e 64 MiB.")
    return duration


def make_stream(wav, target):
    """Create a compact AAC copy for mobile playback."""
    try:
        subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-i",str(wav),
                        "-vn","-ac","1","-ar","16000","-c:a","aac","-b:a","64k",
                        "-movflags","+faststart",str(target)], check=True, timeout=180,
                       stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError):
        raise ValueError("Não foi possível compactar o áudio. Verifique o ffmpeg.")
    with target.open("rb") as f:
        sha=hashlib.file_digest(f,"sha256").hexdigest()
    return sha, target.stat().st_size


def validate_rows(rows, duration):
    last = 0
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Verso inválido.")
        start, end = row.get("start"), row.get("end")
        if not isinstance(start, (int, float)) or not isinstance(end, (int, float)) or not math.isfinite(start) or not math.isfinite(end):
            raise ValueError("Tempo inválido.")
        if start < last - .001 or end <= start or end > duration + .1:
            raise ValueError("Tempos dos versos fora do áudio.")
        if not isinstance(row.get("text"), str) or len(row["text"]) > 3000:
            raise ValueError("Texto inválido.")
        words = row.get("words", [])
        if not isinstance(words, list) or len(words) > 1000:
            raise ValueError("Palavras inválidas.")
        for w in words:
            if not isinstance(w, dict) or not isinstance(w.get("word"), str):
                raise ValueError("Palavra inválida.")
            a, b = w.get("start"), w.get("end")
            if not isinstance(a, (int, float)) or not isinstance(b, (int, float)) or not math.isfinite(a) or not math.isfinite(b) or a < start-.1 or b > end+.1 or b < a:
                raise ValueError("Tempo de palavra inválido.")
        last = end


class Server(ThreadingHTTPServer):
    daemon_threads = True
    def __init__(self, address, root):
        self.root = root
        super().__init__(address, Handler)


class Handler(BaseHTTPRequestHandler):
    server_version = "AseSync/1"
    def setup(self):
        super().setup()
        self.connection.settimeout(30)

    def log_message(self, fmt, *args):
        # Never log authorization headers or request bodies.
        super().log_message(fmt, *args)

    def reply(self, code, data=None, headers=None):
        body = b"" if data is None else json.dumps(data, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (headers or {}).items():
            self.send_header(k, str(v))
        self.end_headers()
        if body:
            self.wfile.write(body)

    def user(self):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer ") or len(auth) > 512:
            return None
        token_hash = digest(auth[7:])
        with connect(self.server.root) as db:
            row=db.execute("SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>? AND u.active=1",(token_hash,int(time.time()))).fetchone()
            return row or db.execute("SELECT id,name,role FROM users WHERE token_hash=? AND active=1", (token_hash,)).fetchone()

    def require(self, admin=False):
        user = self.user()
        if user is None:
            self.reply(401, {"error": "Token inválido ou ausente."})
            return None
        if admin and user["role"] != "admin":
            self.reply(403, {"error": "Acesso administrativo necessário."})
            return None
        return user

    def read_exact(self, n):
        data = self.rfile.read(n)
        if len(data) != n:
            raise ValueError("Envio interrompido.")
        return data

    def length(self, maximum):
        try:
            n = int(self.headers.get("Content-Length", "-1"))
        except ValueError:
            n = -1
        if n < 0 or n > maximum:
            raise ValueError("Tamanho de envio inválido.")
        return n

    def do_GET(self):
        contribution_path=urlsplit(self.path).path
        if contribution_path.startswith("/api/versions/"): return app_versions.handle(self,"GET",contribution_path,connect)
        if contribution_path=="/api/recovery/status": return recovery.sms_status(self)
        if contribution_path.startswith("/api/learning/"):
            return learning.handle(self,"GET",contribution_path,connect)
        if contribution_path.startswith("/api/contributions/"):
            return contributions.handle(self,"GET",contribution_path,connect,digest)
        path = urlsplit(self.path).path
        if path == "/updates/latest.json" or re.fullmatch(r"/updates/ase-kwe-kesan-[0-9.]+\.apk", path):
            filename=path.rsplit("/",1)[-1];file=Path(__file__).parent/"updates"/filename
            if not file.is_file():return self.reply(404,{"error":"Atualização não encontrada."})
            start=0;end=file.stat().st_size-1;partial=False
            range_header=self.headers.get("Range","")
            if range_header:
                match=re.fullmatch(r"bytes=(\d+)-(\d*)",range_header.strip())
                if not match:return self.reply(416,headers={"Content-Range":f"bytes */{file.stat().st_size}"})
                start=int(match.group(1));end=min(int(match.group(2)) if match.group(2) else end,end)
                if start> end or start>=file.stat().st_size:return self.reply(416,headers={"Content-Range":f"bytes */{file.stat().st_size}"})
                partial=True
            self.send_response(206 if partial else 200)
            self.send_header("Content-Type","application/json; charset=utf-8" if filename.endswith(".json") else "application/vnd.android.package-archive")
            self.send_header("Content-Length",str(end-start+1));self.send_header("Accept-Ranges","bytes")
            if partial:self.send_header("Content-Range",f"bytes {start}-{end}/{file.stat().st_size}")
            self.send_header("Cache-Control","no-store");self.send_header("X-Content-Type-Options","nosniff");self.end_headers()
            with file.open("rb") as stream:
                stream.seek(start);remaining=end-start+1
                while remaining:
                    chunk=stream.read(min(65536,remaining))
                    if not chunk:break
                    self.wfile.write(chunk);remaining-=len(chunk)
            return
        if path == "/mobile" or path.startswith("/mobile/"):
            root = (WEB / "mobile").resolve()
            relative = (path[len("/mobile/"):] or "index.html") if path.startswith("/mobile/") else "index.html"
            file = (root / relative).resolve()
            if not file.is_relative_to(root) or file.is_dir():
                return self.reply(404, {"error":"Arquivo não encontrado."})
            if not file.is_file():
                return self.reply(404, {"error":"Arquivo não encontrado."})
            content_types = {
                ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8",
                ".css":"text/css; charset=utf-8", ".json":"application/manifest+json; charset=utf-8",
                ".webmanifest":"application/manifest+json; charset=utf-8", ".svg":"image/svg+xml",
                ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp",
                ".mp4":"video/mp4", ".pdf":"application/pdf"
            }
            content_type = content_types.get(file.suffix.lower(), "application/octet-stream")
            body = file.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-cache" if file.name in ("index.html", "sw.js", "app.webmanifest") else "public, max-age=3600")
            self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://api.github.com; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'")
            self.send_header("Permissions-Policy", "microphone=(self)")
            self.send_header("X-Content-Type-Options", "nosniff")
            if file.name == "sw.js": self.send_header("Service-Worker-Allowed", "/mobile/")
            self.end_headers()
            self.wfile.write(body)
            return
        if path in ("/", "/gestao/", "/app.js", "/style.css", "/qrcode.js", "/karaoke-timing.js", "/contributions-ui.js", "/contributions.css"):
            file = WEB / ({"/": "index.html", "/gestao/": "index.html"}.get(path, path[1:]))
            body = file.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"}[file.suffix])
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Content-Security-Policy", "default-src 'self'; connect-src 'self' https://api.github.com; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)
            return
        # Public catalog access is read-only. Uploads and account-specific
        # operations remain protected by authentication in their handlers.
        user = self.user()
        proposal_detail=re.fullmatch(r"/api/karaoke/proposals/([a-f0-9]{32})",path)
        if proposal_detail:
            if not self.require(admin=True):return
            with connect(self.server.root) as db: result=karaoke_bank.detail(db,proposal_detail[1])
            return self.reply(200,result) if result else self.reply(404,{"error":"Proposta não encontrada."})
        if path == "/api/karaoke/bank":
            if not self.require(admin=True): return
            with connect(self.server.root) as db: return self.reply(200, karaoke_bank.inventory(db, self.server.root))
        if path == "/api/me":
            if not user:
                return self.reply(401, {"error":"Token inválido ou ausente."})
            return self.reply(200, dict(user))
        job=re.fullmatch(r'/api/admin/alignment-jobs/([a-f0-9]{32})',path)
        if job:
            if not self.require(admin=True):return
            with ALIGNMENT_LOCK:result=ALIGNMENT_JOBS.get(job[1])
            return self.reply(200,result) if result else self.reply(404,{'error':'Trabalho não encontrado.'})
        if path == "/api/admin/transcription-keys":
            if not self.require(admin=True): return
            return self.reply(200,transcription_status(self.server.root))
        if path == "/api/admin/reviews":
            if not self.require(admin=True):return
            with connect(self.server.root) as db:
                rows=db.execute("SELECT s.id,s.metadata,s.revision,r.created,u.name AS uploader FROM song_reviews r JOIN songs s ON s.id=r.song_id LEFT JOIN users u ON u.id=s.owner WHERE r.status='pending' AND s.active=1 ORDER BY r.created DESC").fetchall()
            return self.reply(200,{"reviews":[{"id":r["id"],"title":json.loads(r["metadata"]).get("title",""),"revision":r["revision"],"created":r["created"],"uploader":r["uploader"] or "Não identificado"} for r in rows]})
        history=re.fullmatch(r'/api/admin/songs/([a-f0-9]{32})/history',path)
        if history:
            if not self.require(admin=True):return
            with connect(self.server.root) as db:
                rows=db.execute('SELECT revision,metadata,saved FROM song_revision_history WHERE song_id=? ORDER BY revision DESC LIMIT 10',(history[1],)).fetchall()
            return self.reply(200,{'versions':[{'revision':r['revision'],'saved':r['saved'],'metadata':json.loads(r['metadata'])} for r in rows]})
        if path == "/api/admin/suggestions":
            if not self.require(admin=True):return
            with connect(self.server.root) as db:
                rows=db.execute("SELECT q.id,q.song_id,q.body,q.created,s.metadata FROM song_suggestions q JOIN songs s ON s.id=q.song_id WHERE q.status='pending' ORDER BY q.created DESC").fetchall()
            return self.reply(200,{"suggestions":[{"id":r["id"],"songId":r["song_id"],"body":r["body"],"created":r["created"],"title":json.loads(r["metadata"]).get("title","")} for r in rows]})
        if path == "/api/catalog":
            with connect(self.server.root) as db:
                rows = db.execute("SELECT id,metadata,sha256,revision,updated,owner FROM songs WHERE active=1 ORDER BY updated DESC").fetchall()
            entries = []
            for r in rows:
                meta = json.loads(r["metadata"])
                entries.append({"id":r["id"], "title":meta["title"], "singer":meta["singer"], "category":meta["category"],
                                "duration":meta["duration"], "sha256":r["sha256"], "revision":r["revision"], "updated":r["updated"], "owner":r["owner"]})
            tag = '"' + digest(json.dumps(entries, sort_keys=True)) + '"'
            if self.headers.get("If-None-Match") == tag:
                return self.reply(304, headers={"ETag":tag})
            return self.reply(200, {"songs":entries}, {"ETag":tag})
        if path == "/api/users":
            if not self.require(admin=True):
                return
            with connect(self.server.root) as db:
                rows = db.execute("SELECT id,name,role,active FROM users WHERE id!=? ORDER BY name", ("admin",)).fetchall()
            return self.reply(200, {"users":[dict(r) for r in rows]})
        m = re.fullmatch(r"/api/songs/([a-f0-9]{32})(/audio)?", path)
        if m:
            with connect(self.server.root) as db:
                row = db.execute("SELECT * FROM songs WHERE id=? AND active=1", (m[1],)).fetchone()
            if not row:
                return self.reply(404, {"error":"Canto não encontrado."})
            if not m[2]:
                return self.reply(200, {"id":row["id"], "revision":row["revision"], "sha256":row["sha256"], **json.loads(row["metadata"])})
            compact = urlsplit(self.path).query == "format=aac"
            file = self.server.root / "audio" / (row["sha256"] + (".m4a" if compact else ".wav"))
            if not file.is_file():
                return self.reply(500, {"error":"Áudio indisponível."})
            start=0;end=file.stat().st_size-1;partial=False
            range_header=self.headers.get("Range","")
            if range_header:
                match=re.fullmatch(r"bytes=(\d+)-(\d*)",range_header.strip())
                if not match:return self.reply(416,headers={"Content-Range":f"bytes */{file.stat().st_size}"})
                start=int(match.group(1));end=min(int(match.group(2)) if match.group(2) else end,end)
                if start>end or start>=file.stat().st_size:return self.reply(416,headers={"Content-Range":f"bytes */{file.stat().st_size}"})
                partial=True
            self.send_response(206 if partial else 200)
            self.send_header("Content-Type", "audio/mp4" if compact else "audio/wav")
            self.send_header("Content-Length", str(end-start+1))
            self.send_header("Accept-Ranges","bytes")
            if partial:self.send_header("Content-Range",f"bytes {start}-{end}/{file.stat().st_size}")
            self.send_header("Cache-Control", "private, no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            with file.open("rb") as f:
                f.seek(start);remaining=end-start+1
                while remaining:
                    chunk=f.read(min(65536,remaining))
                    if not chunk:break
                    self.wfile.write(chunk);remaining-=len(chunk)
            return
        sm=re.fullmatch(r"/api/songs/([a-f0-9]{32})/suggestions",path)
        if sm:
            with connect(self.server.root) as db:
                if not db.execute("SELECT 1 FROM songs WHERE id=? AND active=1",(sm[1],)).fetchone():return self.reply(404,{"error":"Canto não encontrado."})
                rows=db.execute("SELECT id,body,created,status FROM song_suggestions WHERE song_id=? ORDER BY created DESC",(sm[1],)).fetchall() if user and user.get("role")=="admin" else None
            if rows is not None:return self.reply(200,{"suggestions":[dict(r) for r in rows]})
            if self.command!="POST":return self.reply(405,{"error":"Método não permitido."})
            data=json.loads(self.read_exact(self.length(4096)));body=str(data.get("body","")).strip()
            if len(body)<4 or len(body)>1000:return self.reply(400,{"error":"A sugestão precisa ter entre 4 e 1000 caracteres."})
            import uuid
            sid=uuid.uuid4().hex
            with connect(self.server.root) as db:db.execute("INSERT INTO song_suggestions(id,song_id,body,created) VALUES(?,?,?,?)",(sid,sm[1],body,time.time()))
            return self.reply(201,{"id":sid,"message":"Sugestão enviada para revisão."})
        self.reply(404, {"error":"Rota não encontrada."})

    def do_POST(self):
        learning_path=urlsplit(self.path).path
        if learning_path.startswith("/api/versions/"): return app_versions.handle(self,"POST",learning_path,connect)
        if learning_path.startswith("/api/learning/"):
            return learning.handle(self,"POST",learning_path,connect)
        recovery_path=urlsplit(self.path).path
        if recovery_path.startswith("/api/recovery/"):
            return recovery.handle(self,recovery_path,connect)
        contribution_path=urlsplit(self.path).path
        if contribution_path.startswith("/api/contributions/"):
            return contributions.handle(self,"POST",contribution_path,connect,digest,lambda: transcription_keys(self.server.root))
        path = urlsplit(self.path).path
        if path == "/api/karaoke/bank/verify":
            if not self.require(admin=True):return
            with connect(self.server.root) as db: return self.reply(200,{"assets":karaoke_bank.verify(db,self.server.root)})
        if path == "/api/karaoke/proposals" or re.fullmatch(r"/api/karaoke/proposals/[a-f0-9]{32}/review",path):
            user=self.require(admin=True)
            if not user:return
            try:
                data=json.loads(self.read_exact(self.length(MAX_META)))
                with connect(self.server.root) as db:
                    db.execute("BEGIN IMMEDIATE")
                    if path == "/api/karaoke/proposals":
                        result=karaoke_bank.submit(db,data,validate_rows)
                    else:
                        result=karaoke_bank.review(db,path.split("/")[-2],data.get("decisions"),user["id"],validate_rows)
                return self.reply(200,result)
            except (ValueError,TypeError,KeyError,json.JSONDecodeError) as exc:
                return self.reply(400,{"error":str(exc)})
        suggestion=re.fullmatch(r"/api/songs/([a-f0-9]{32})/suggestions",path)
        if suggestion:
            address=self.client_address[0];now=int(time.time())
            with SUGGESTION_LOCK:
                recent=[t for t in SUGGESTION_ATTEMPTS.get(address,[]) if t>now-3600]
                if len(recent)>=6:return self.reply(429,{"error":"Limite de sugestões atingido. Tente novamente mais tarde."})
                SUGGESTION_ATTEMPTS[address]=recent+[now]
            with connect(self.server.root) as db:
                if not db.execute("SELECT 1 FROM songs WHERE id=? AND active=1",(suggestion[1],)).fetchone():return self.reply(404,{"error":"Canto não encontrado."})
            try:
                data=json.loads(self.read_exact(self.length(4096)));body=str(data.get("body","")).strip()
                if len(body)<4 or len(body)>1000:return self.reply(400,{"error":"A sugestão precisa ter entre 4 e 1000 caracteres."})
                sid=uuid.uuid4().hex
                with connect(self.server.root) as db:db.execute("INSERT INTO song_suggestions(id,song_id,body,created) VALUES(?,?,?,?)",(sid,suggestion[1],body,time.time()))
                return self.reply(201,{"id":sid,"message":"Sugestão enviada para revisão."})
            except (ValueError,json.JSONDecodeError) as exc:return self.reply(400,{"error":str(exc)})
        if path in ("/api/login","/api/register"):
            try:
                n=self.length(4096);data=json.loads(self.read_exact(n))
                login=str(data.get("login","")).strip().lower();password=str(data.get("password",""));name=str(data.get("name","")).strip()
                if not re.fullmatch(r"[a-z0-9._-]{3,32}",login): raise ValueError("Nome de usuário inválido. Use de 3 a 32 letras, números, ponto, traço ou sublinhado.")
                if not 10<=len(password)<=200: raise ValueError("A senha deve ter de 10 a 200 caracteres.")
                if path=="/api/register" and login==(os.environ.get("ASE_ADMIN_LOGIN") or "admin").lower():return self.reply(409,{"error":"Esse nome de usuário está reservado."})
                address=self.client_address[0];now=int(time.time())
                with AUTH_LOCK:
                    # A conexão pode vir do mesmo proxy para todos os usuários.
                    account_key=(address,login); proxy_key=(address,"")
                    recent=[t for t in AUTH_ATTEMPTS.get(account_key,[]) if t>now-900]
                    total=[t for t in AUTH_ATTEMPTS.get(proxy_key,[]) if t>now-900]
                    if len(recent)>=8 or len(total)>=120:return self.reply(429,{"error":"Muitas tentativas. Aguarde alguns minutos e tente novamente."})
                    AUTH_ATTEMPTS[account_key]=recent+[now]
                    AUTH_ATTEMPTS[proxy_key]=total+[now]
                    if len(AUTH_ATTEMPTS)>4096:
                        for key in list(AUTH_ATTEMPTS):
                            if not any(t>now-900 for t in AUTH_ATTEMPTS[key]): del AUTH_ATTEMPTS[key]
                with connect(self.server.root) as db:
                    row=db.execute("SELECT id,name,role,password_salt,password_hash FROM users WHERE login=? AND active=1",(login,)).fetchone()
                    if path=="/api/register":
                        if not 1<=len(name)<=100: raise ValueError("Informe seu nome, com até 100 caracteres.")
                        if row: return self.reply(409,{"error":"Esse nome de usuário já está em uso."})
                        uid=uuid.uuid4().hex;salt=secrets.token_bytes(16);stored=hashlib.pbkdf2_hmac("sha256",password.encode(),salt,210000).hex()
                        db.execute("INSERT INTO users(id,name,token_hash,role,active,login,password_salt,password_hash) VALUES (?,?,?,'member',1,?,?,?)",(uid,name,digest(secrets.token_urlsafe(36)),login,salt.hex(),stored))
                        row=db.execute("SELECT id,name,role FROM users WHERE id=?",(uid,)).fetchone()
                    else:
                        if not row or not row["password_salt"] or not row["password_hash"]: return self.reply(401,{"error":"Usuário ou senha incorretos."})
                        candidate=hashlib.pbkdf2_hmac("sha256",password.encode(),bytes.fromhex(row["password_salt"]),210000).hex()
                        if not hmac.compare_digest(candidate,row["password_hash"]): return self.reply(401,{"error":"Usuário ou senha incorretos."})
                    token=secrets.token_urlsafe(36)
                    db.execute("INSERT INTO sessions(token_hash,user_id,expires) VALUES (?,?,?)",(digest(token),row["id"],now+90*24*60*60))
                with AUTH_LOCK: AUTH_ATTEMPTS.pop(account_key,None)
                return self.reply(201 if path=="/api/register" else 200,{"id":row["id"],"name":row["name"],"role":row["role"],"token":token,"expiresIn":90*24*60*60})
            except (ValueError,TypeError,json.JSONDecodeError) as e:
                return self.reply(400,{"error":str(e)})
        if path == "/api/transcribe":
            peer=self.client_address[0]
            address=(self.headers.get("X-Real-IP",peer) if peer in ("127.0.0.1","::1") else peer).split(",",1)[0].strip()[:64]
            if not allow_transcription(address): return self.reply(429,{"error":"Limite temporário de transcrições atingido. Tente mais tarde."})
            if not TRANSCRIPTIONS.acquire(blocking=False): return self.reply(503,{"error":"Transcrição ocupada. Tente novamente em instantes."})
            try:
                raw=self.read_exact(self.length(16*1024*1024))
                with tempfile.TemporaryDirectory() as tmp:
                    source=Path(tmp)/"input.wav";source.write_bytes(raw);duration=wav_duration(source)
                if duration is None or duration>600: return self.reply(400,{"error":"Envie áudio WAV mono de 16 kHz com até 10 minutos."})
                rows,transcript,engine=transcribe_audio(self.server.root,raw,duration)
                return self.reply(200,{"engine":engine,"timing":transcription_quality.timing_mode(rows),"rows":rows,"text":transcript})
            except (ValueError,RuntimeError) as e:
                return self.reply(503,{"error":str(e)})
            finally: TRANSCRIPTIONS.release()
        user = self.require(admin=True)
        if not user:
            return
        try:
            if path == '/api/admin/transcription-health':
                return self.reply(200,check_transcription_services(self.server.root))
            if path == "/api/admin/transcription-keys":
                data=json.loads(self.read_exact(self.length(4096)))
                save_transcription_keys(self.server.root,data)
                return self.reply(200,transcription_status(self.server.root))
            song_sync=re.fullmatch(r'/api/songs/([a-f0-9]{32})/sync-lyrics',path)
            if song_sync:
                if self.headers.get('X-Alignment-Mode')=='segmented':
                    with connect(self.server.root) as db:
                        row=db.execute('SELECT metadata,revision,sha256 FROM songs WHERE id=? AND active=1',(song_sync[1],)).fetchone()
                    if not row:return self.reply(404,{'error':'Canto não encontrado.'})
                    if self.headers.get('If-Match')!=str(row['revision']):return self.reply(409,{'error':'Canto alterado. Atualize a revisão.'})
                    audio_path=self.server.root/'audio'/(row['sha256']+'.wav')
                    if not audio_path.is_file():return self.reply(404,{'error':'Áudio original não encontrado.'})
                    if not TRANSCRIPTIONS.acquire(blocking=False):return self.reply(503,{'error':'Transcrição ocupada.'})
                    meta=json.loads(row['metadata']);lines=[r['text'] for r in meta.get('rows',[]) if r.get('text','').strip()]
                    duration=float(meta.get('duration',0));job_id=uuid.uuid4().hex
                    with ALIGNMENT_LOCK:
                        if len(ALIGNMENT_JOBS)>=8:
                            for key in list(ALIGNMENT_JOBS):
                                if ALIGNMENT_JOBS[key]['status']!='running':del ALIGNMENT_JOBS[key];break
                        ALIGNMENT_JOBS[job_id]={'status':'running'}
                    def work():
                        try:
                            generated=transcribe_segmented(self.server.root,audio_path.read_bytes(),duration)
                            aligned=transcription_quality.align_existing_lyrics(lines,duration,generated)
                            if transcription_quality.same_alignment(meta.get('rows',[]),aligned):
                                raise ValueError('Tempos repetidos. É necessária revisão manual ouvindo o áudio.')
                            result={'status':'done','rows':aligned,'revision':row['revision'],'timing':transcription_quality.timing_mode(aligned)}
                        except (ValueError,RuntimeError,OSError) as e:result={'status':'error','error':str(e)}
                        except Exception:result={'status':'error','error':'Falha ao alinhar os segmentos.'}
                        finally:TRANSCRIPTIONS.release()
                        with ALIGNMENT_LOCK:ALIGNMENT_JOBS[job_id]=result
                    threading.Thread(target=work,daemon=True).start()
                    return self.reply(202,{'job':job_id})
                if not TRANSCRIPTIONS.acquire(blocking=False):return self.reply(503,{'error':'Transcrição ocupada. Tente novamente.'})
                try:
                    with connect(self.server.root) as db:
                        row=db.execute('SELECT metadata,revision,sha256 FROM songs WHERE id=? AND active=1',(song_sync[1],)).fetchone()
                    if not row:return self.reply(404,{'error':'Canto não encontrado.'})
                    if self.headers.get('If-Match')!=str(row['revision']):return self.reply(409,{'error':'Canto alterado. Atualize a revisão.'})
                    meta=json.loads(row['metadata']);lines=[r['text'] for r in meta.get('rows',[]) if r.get('text','').strip()]
                    if not lines:return self.reply(400,{'error':'Cadastre a letra antes de sincronizar.'})
                    audio_path=self.server.root/'audio'/(row['sha256']+'.wav')
                    if not audio_path.is_file():return self.reply(404,{'error':'Áudio original não encontrado.'})
                    duration=float(meta.get('duration',0))
                    def validate(rows):
                        aligned=transcription_quality.align_existing_lyrics(lines,duration,rows)
                        if transcription_quality.same_alignment(meta.get('rows',[]),aligned):
                            raise ValueError('A IA repetiu os tempos publicados. Use Revisar texto e tempos → Marcar versos ouvindo para corrigir manualmente.')
                        return aligned
                    if self.headers.get('X-Alignment-Mode')=='segmented':
                        generated=transcribe_segmented(self.server.root,audio_path.read_bytes(),duration);engine='segmentos'
                    else:
                        generated,_,engine=transcribe_audio(self.server.root,audio_path.read_bytes(),duration,validator=validate)
                    try:aligned=validate(generated)
                    except ValueError as e:return self.reply(422,{'error':str(e)})
                    return self.reply(200,{'rows':aligned,'engine':engine,'timing':transcription_quality.timing_mode(aligned)})
                except ValueError as e:return self.reply(422,{'error':str(e)})
                except RuntimeError as e:return self.reply(503,{'error':str(e)})
                finally:TRANSCRIPTIONS.release()
            song_transcribe=re.fullmatch(r"/api/songs/([a-f0-9]{32})/transcribe",path)
            if song_transcribe:
                song_id=song_transcribe[1]
                if not TRANSCRIPTIONS.acquire(blocking=False):return self.reply(503,{"error":"Transcrição ocupada. Tente novamente em instantes."})
                try:
                    with connect(self.server.root) as db:
                        row=db.execute("SELECT metadata,revision,sha256 FROM songs WHERE id=? AND active=1",(song_id,)).fetchone()
                        if not row:return self.reply(404,{"error":"Canto não encontrado."})
                        expected=row["revision"]
                        if self.headers.get("If-Match")!=str(expected):return self.reply(409,{"error":"Canto alterado. Atualize o catálogo."})
                        audio_path=self.server.root/"audio"/(row["sha256"]+".wav")
                        if not audio_path.is_file():return self.reply(404,{"error":"Áudio original não encontrado."})
                        audio_bytes=audio_path.read_bytes();meta=json.loads(row["metadata"])
                    rows,transcript,engine=transcribe_audio(self.server.root,audio_bytes,float(meta.get("duration",0)))
                    # Return a preview. An administrator must explicitly save via PATCH.
                    return self.reply(200,{"id":song_id,"revision":expected,"engine":engine,
                        "timing":transcription_quality.timing_mode(rows),
                        "rows":rows,"text":transcript,"reviewRequired":True})
                finally: TRANSCRIPTIONS.release()
            if path == "/api/users":
                n = self.length(4096)
                data = json.loads(self.read_exact(n))
                name = str(data.get("name", "")).strip()
                role = data.get("role", "member")
                if not 1 <= len(name) <= 100 or role not in ("member", "admin"):
                    raise ValueError("Nome ou perfil inválido.")
                token, uid = secrets.token_urlsafe(36), uuid.uuid4().hex
                with connect(self.server.root) as db:
                    db.execute("INSERT INTO users(id,name,token_hash,role,active) VALUES (?,?,?,?,1)", (uid,name,digest(token),role))
                return self.reply(201, {"id":uid, "name":name, "role":role, "token":token})
            return self.reply(404, {"error":"Rota não encontrada."})
        except (ValueError, TypeError, json.JSONDecodeError) as e:
            self.reply(400, {"error":str(e)})

    def do_DELETE(self):
        path = urlsplit(self.path).path
        song = re.fullmatch(r"/api/songs/([a-f0-9]{32})", path)
        if song:
            user = self.require()
            if not user:
                return
            with connect(self.server.root) as db:
                db.execute("BEGIN IMMEDIATE")
                row = db.execute("SELECT owner,revision FROM songs WHERE id=? AND active=1", (song[1],)).fetchone()
                if not row:
                    return self.reply(404, {"error":"Canto não encontrado."})
                if user["role"] != "admin":
                    return self.reply(403, {"error":"Somente o administrador pode remover cantos publicados."})
                if self.headers.get("If-Match") != str(row["revision"]):
                    return self.reply(409, {"error":"Canto alterado. Atualize o catálogo."})
                db.execute("UPDATE songs SET active=0,revision=revision+1,updated=? WHERE id=?",
                           (int(time.time()),song[1]))
            return self.reply(200, {"ok":True})
        user = self.require(admin=True)
        if not user:
            return
        m = re.fullmatch(r"/api/users/([a-f0-9]{32})", path)
        if not m:
            return self.reply(404, {"error":"Rota não encontrada."})
        with connect(self.server.root) as db:
            changed = db.execute("UPDATE users SET active=0 WHERE id=? AND id!='admin' AND id!=?", (m[1],user["id"])).rowcount
        self.reply(200 if changed else 404, {"ok":bool(changed)})

    def do_PUT(self):
        m = re.fullmatch(r"/api/songs/([a-f0-9]{32})", urlsplit(self.path).path)
        if not m:
            return self.reply(404, {"error":"Rota não encontrada."})
        user = self.require()
        if not user:
            return
        if not UPLOADS.acquire(blocking=False):
            return self.reply(503, {"error":"Servidor ocupado. Tente novamente."})
        try:
            size = self.length(MAX_AUDIO + MAX_META + 4)
            if size < 5:
                raise ValueError("Envio incompleto.")
            meta_len = struct.unpack(">I", self.read_exact(4))[0]
            if not 0 < meta_len <= MAX_META or size <= meta_len + 4 or size-meta_len-4 > MAX_AUDIO:
                raise ValueError("Tamanho inválido.")
            meta = validate_meta(json.loads(self.read_exact(meta_len)))
            with tempfile.TemporaryDirectory(dir=self.server.root / "tmp") as temp:
                raw, wav = Path(temp)/"input", Path(temp)/"audio.wav"
                remaining = size-meta_len-4
                with raw.open("wb") as f:
                    while remaining:
                        chunk = self.read_exact(min(65536, remaining))
                        f.write(chunk)
                        remaining -= len(chunk)
                duration = normalize_audio(raw, wav)
                validate_rows(meta["rows"], duration)
                meta["duration"] = duration
                with wav.open("rb") as f:
                    sha = hashlib.file_digest(f, "sha256").hexdigest()
                dest = self.server.root / "audio" / (sha + ".wav")
                compact = Path(temp)/"stream.m4a"
                stream_sha, stream_size = make_stream(wav, compact)
                meta["streamSha256"],meta["streamBytes"] = stream_sha,stream_size
                with connect(self.server.root) as db:
                    db.execute("BEGIN IMMEDIATE")
                    old = db.execute("SELECT revision,owner,metadata,sha256 FROM songs WHERE id=?", (m[1],)).fetchone()
                    if old:
                        if user["role"] != "admin":
                            return self.reply(403, {"error":"Cantos enviados não podem ser alterados por membros."})
                        if self.headers.get("If-Match") != str(old["revision"]):
                            return self.reply(409, {"error":"Canto alterado no servidor. Sincronize antes de reenviar."})
                    elif self.headers.get("If-None-Match") != "*":
                        return self.reply(409, {"error":"Criação exige If-None-Match: *."})
                    # Only accepted writes enter content-addressed storage.
                    if not dest.exists():
                        os.replace(wav, dest)
                    stream_dest = dest.with_suffix(".m4a")
                    if not stream_dest.exists():
                        os.replace(compact, stream_dest)
                    else:
                        with stream_dest.open("rb") as f:
                            meta["streamSha256"] = hashlib.file_digest(f,"sha256").hexdigest()
                        meta["streamBytes"] = stream_dest.stat().st_size
                    karaoke_bank.register(db, self.server.root, sha)
                    if old:
                        revision = old["revision"] + 1
                        db.execute("UPDATE songs SET metadata=?,sha256=?,revision=?,updated=?,active=1 WHERE id=?",
                                   (json.dumps(meta,ensure_ascii=False),sha,revision,int(time.time()),m[1]))
                    else:
                        revision = 1
                        db.execute("INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES (?,?,?,?,?,?)",
                                   (m[1],json.dumps(meta,ensure_ascii=False),sha,revision,int(time.time()),user["id"]))
                        learning.shared_recording(db,user["id"],sha,m[1])
                    if not old or karaoke_changed(json.loads(old["metadata"]), meta, old["sha256"], sha):
                        db.execute("INSERT INTO song_reviews(song_id,status,created) VALUES(?,'pending',?) ON CONFLICT(song_id) DO UPDATE SET status='pending',created=excluded.created,reviewed=NULL,reviewer=NULL",(m[1],int(time.time())))
                return self.reply(200, {"id":m[1], "revision":revision, "sha256":sha})
        except (ValueError, TypeError, json.JSONDecodeError, OSError) as e:
            self.reply(400, {"error":str(e)})
        finally:
            UPLOADS.release()

    def do_PATCH(self):
        review=re.fullmatch(r"/api/admin/reviews/([a-f0-9]{32})",urlsplit(self.path).path)
        if review:
            user=self.require(admin=True)
            if not user:return
            with connect(self.server.root) as db:
                db.execute("BEGIN IMMEDIATE")
                row=db.execute("SELECT revision,metadata FROM songs WHERE id=? AND active=1",(review[1],)).fetchone()
                if not row:return self.reply(404,{"error":"Canto não encontrado."})
                if self.headers.get("If-Match")!=str(row["revision"]):return self.reply(409,{"error":"O canto mudou. Atualize a revisão."})
                if not json.loads(row["metadata"]).get("rows"):return self.reply(400,{"error":"Salve os versos antes de aprovar."})
                db.execute("UPDATE song_reviews SET status='reviewed',reviewed=?,reviewer=? WHERE song_id=?",(int(time.time()),user["id"],review[1]))
            return self.reply(200,{"ok":True})
        suggestion=re.fullmatch(r"/api/admin/suggestions/([a-f0-9]{32})",urlsplit(self.path).path)
        if suggestion:
            if not self.require(admin=True):return
            with connect(self.server.root) as db:changed=db.execute("UPDATE song_suggestions SET status='reviewed' WHERE id=? AND status='pending'",(suggestion[1],)).rowcount
            return self.reply(200 if changed else 404,{"ok":bool(changed)})
        m=re.fullmatch(r"/api/songs/([a-f0-9]{32})",urlsplit(self.path).path)
        if not m:return self.reply(404,{"error":"Rota não encontrada."})
        user=self.require(admin=True)
        if not user:return
        try:
            size=self.length(MAX_META);data=json.loads(self.read_exact(size));meta=validate_meta(data)
            with connect(self.server.root) as db:
                db.execute("BEGIN IMMEDIATE")
                old=db.execute("SELECT metadata,revision FROM songs WHERE id=? AND active=1",(m[1],)).fetchone()
                if not old:return self.reply(404,{"error":"Canto não encontrado."})
                if self.headers.get("If-Match")!=str(old["revision"]):return self.reply(409,{"error":"Canto alterado. Atualize antes de salvar."})
                current=json.loads(old["metadata"]);meta["duration"]=current["duration"]
                validate_rows(meta["rows"],meta["duration"])
                meta["streamSha256"]=current.get("streamSha256","");meta["streamBytes"]=current.get("streamBytes",0)
                revision=old["revision"]+1
                db.execute('INSERT OR IGNORE INTO song_revision_history(song_id,revision,metadata,saved) VALUES(?,?,?,?)',(m[1],old['revision'],old['metadata'],int(time.time())))
                db.execute("UPDATE songs SET metadata=?,revision=?,updated=? WHERE id=?",(json.dumps(meta,ensure_ascii=False),revision,int(time.time()),m[1]))
                if karaoke_changed(current, meta):
                    db.execute("INSERT INTO song_reviews(song_id,status,created) VALUES(?,'pending',?) ON CONFLICT(song_id) DO UPDATE SET status='pending',created=excluded.created,reviewed=NULL,reviewer=NULL",(m[1],int(time.time())))
            return self.reply(200,{"id":m[1],"revision":revision})
        except (ValueError,TypeError,json.JSONDecodeError) as e:
            return self.reply(400,{"error":str(e)})


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--data", default=os.environ.get("ASE_DATA", "./data"))
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8791)
    args = p.parse_args()
    root = Path(args.data).resolve()
    initialize(root)
    bootstrap(root, os.environ.get("ASE_ADMIN_TOKEN", ""), os.environ.get("ASE_ADMIN_LOGIN", ""), os.environ.get("ASE_ADMIN_PASSWORD", ""))
    def cleanup_temporary():
        while True:
            try:
                with connect(root) as db:
                    contributions.expire_temporary(db)
                    contributions.refresh_reminders(db)
            except sqlite3.Error:
                pass
            time.sleep(60)
    threading.Thread(target=cleanup_temporary,daemon=True).start()
    print(f"Catálogo em http://{args.host}:{args.port}; use HTTPS no proxy.", flush=True)
    Server((args.host, args.port), root).serve_forever()


if __name__ == "__main__":
    main()

