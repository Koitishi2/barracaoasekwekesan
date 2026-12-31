"""Phone verification through TextBee or Twilio Verify."""
import base64, hashlib, hmac, json, os, re, secrets, time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

# Restarting the service invalidates outstanding TextBee codes.
OTP_SECRET = secrets.token_bytes(32)

def initialize(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS recovery_phones(
      user_id TEXT PRIMARY KEY REFERENCES users(id), phone TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS recovery_challenges(
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, purpose TEXT NOT NULL,
      phone TEXT NOT NULL, verification_sid TEXT NOT NULL, expires INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS recovery_limits(
      bucket TEXT NOT NULL, stamp INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS recovery_limits_idx ON recovery_limits(bucket,stamp);
    """)

def phone_number(value):
    digits=re.sub(r"[\s()+.-]","",str(value))
    if digits.startswith("55") and len(digits)==13: digits=digits[2:]
    if not re.fullmatch(r"[1-9][0-9]9[0-9]{8}",digits):
        raise ValueError("Informe um celular brasileiro com DDD e 9 dígitos.")
    return "+55"+digits

def hash_token(value):
    return hashlib.sha256(value.encode()).hexdigest()

def configured():
    return bool(os.environ.get("TEXTBEE_API_KEY")) or all(os.environ.get(k) for k in ("TWILIO_ACCOUNT_SID","TWILIO_AUTH_TOKEN","TWILIO_VERIFY_SERVICE_SID"))

def textbee_send(phone, code):
    key=os.environ.get("TEXTBEE_API_KEY","")
    if not key: raise RuntimeError("TextBee não configurado.")
    payload=json.dumps({"recipients":[phone],"message":"Ase Kwe Kesan: seu codigo de verificacao e "+code+". Expira em 10 minutos. Nao compartilhe."}).encode()
    req=Request("https://api.textbee.dev/api/v1/gateway/send-sms",data=payload,
        headers={"x-api-key":key,"Content-Type":"application/json"},method="POST")
    try:
        with urlopen(req,timeout=15) as response:
            if response.status not in (200,201,202): raise RuntimeError()
    except Exception:
        raise RuntimeError("TextBee indisponível. Tente novamente mais tarde.") from None

def otp_hash(token,code):
    return hmac.new(OTP_SECRET,(hash_token(token)+":"+code).encode(),hashlib.sha256).hexdigest()

def provider(endpoint, fields):
    if not configured(): raise RuntimeError("SMS ainda não configurado no servidor. Procure a administração.")
    sid=os.environ["TWILIO_VERIFY_SERVICE_SID"]
    if not re.fullmatch(r"VA[0-9a-fA-F]{32}",sid): raise RuntimeError("Configuração de SMS inválida.")
    credentials=(os.environ["TWILIO_ACCOUNT_SID"]+":"+os.environ["TWILIO_AUTH_TOKEN"]).encode()
    req=Request("https://verify.twilio.com/v2/Services/"+sid+"/"+endpoint,
        data=urlencode(fields).encode(),headers={"Authorization":"Basic "+base64.b64encode(credentials).decode()},method="POST")
    try:
        with urlopen(req,timeout=15) as r: return json.load(r)
    except Exception:
        raise RuntimeError("Serviço de SMS indisponível. Tente novamente mais tarde.") from None

def limit(db, address, phone, now):
    buckets=[("ip:"+hash_token(address),20),("phone:"+hash_token(phone),5)]
    db.execute("DELETE FROM recovery_limits WHERE stamp<?",(now-3600,))
    for bucket,maximum in buckets:
        rows=db.execute("SELECT count(*),max(stamp) FROM recovery_limits WHERE bucket=? AND stamp>?",(bucket,now-3600)).fetchone()
        if rows[0]>=maximum or (bucket.startswith("phone:") and rows[1] and now-rows[1]<60):
            raise ValueError("Aguarde antes de solicitar outro código.")
    for bucket,_ in buckets: db.execute("INSERT INTO recovery_limits VALUES (?,?)",(bucket,now))

def start(handler, data, connect, purpose):
    user=handler.user() if purpose=="link" else None
    if purpose=="link" and not user:
        return handler.reply(401,{"error":"Entre na sua conta."})
    if purpose=="link":
        password=str(data.get("password",""))
        with connect(handler.server.root) as db:
            cred=db.execute("SELECT password_salt,password_hash FROM users WHERE id=? AND active=1",(user["id"],)).fetchone()
        if not cred or not cred["password_salt"] or not hmac.compare_digest(
            hashlib.pbkdf2_hmac("sha256",password.encode(),bytes.fromhex(cred["password_salt"]),210000).hex(),cred["password_hash"] or ""):
            raise ValueError("Senha atual inválida.")
    phone=phone_number(data.get("phone",""))
    login=str(data.get("login","")).strip().lower()
    if purpose=="reset" and not re.fullmatch(r"[a-z0-9._-]{3,32}",login):
        raise ValueError("Informe seu nome de usuário.")
    if not configured(): raise RuntimeError("SMS ainda não configurado no servidor. Procure a administração.")
    now=int(time.time())
    peer=handler.client_address[0]
    address=handler.headers.get("X-Real-IP",peer) if peer in ("127.0.0.1","::1") else peer
    with connect(handler.server.root) as db:
        db.execute("BEGIN IMMEDIATE")
        limit(db,address[:64],phone,now)
        db.execute("DELETE FROM recovery_challenges WHERE expires<?",(now,))
        if purpose=="link":
            uid=user["id"]
            other=db.execute("SELECT user_id FROM recovery_phones WHERE phone=? AND user_id<>?",(phone,uid)).fetchone()
            if other: raise ValueError("Este celular já está vinculado a outra conta.")
        else:
            row=db.execute("SELECT u.id FROM users u JOIN recovery_phones p ON p.user_id=u.id WHERE u.login=? AND u.active=1 AND p.phone=?",(login,phone)).fetchone()
            uid=row["id"] if row else None
    token=secrets.token_urlsafe(32)
    if uid:
        if os.environ.get("TEXTBEE_API_KEY"):
            code=f"{secrets.randbelow(1000000):06d}"
            sid="tb:"+otp_hash(token,code)
            textbee_send(phone,code)
        else:
            response=provider("Verifications",{"To":phone,"Channel":"sms"})
            sid=response.get("sid","")
            if not re.fullmatch(r"VE[0-9a-fA-F]{32}",sid): raise RuntimeError("Falha ao iniciar a verificação.")
        with connect(handler.server.root) as db:
            db.execute("INSERT INTO recovery_challenges(token_hash,user_id,purpose,phone,verification_sid,expires) VALUES(?,?,?,?,?,?)",
                (hash_token(token),uid,purpose,phone,sid,now+600))
    return handler.reply(200,{"challenge":token,"message":"Se os dados estiverem vinculados, você receberá um código por SMS."})

def finish(handler, data, connect, purpose):
    user=handler.user() if purpose=="link" else None
    if purpose=="link" and not user: return handler.reply(401,{"error":"Entre na sua conta."})
    token=str(data.get("challenge","")); code=str(data.get("code",""))
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}",token) or not re.fullmatch(r"[0-9]{4,10}",code):
        raise ValueError("Código inválido ou expirado.")
    password=str(data.get("password",""))
    if purpose=="reset" and not 10<=len(password)<=200: raise ValueError("A senha deve ter de 10 a 200 caracteres.")
    now=int(time.time()); th=hash_token(token)
    with connect(handler.server.root) as db:
        db.execute("BEGIN IMMEDIATE")
        row=db.execute("SELECT * FROM recovery_challenges WHERE token_hash=? AND purpose=? AND expires>? AND attempts<5",(th,purpose,now)).fetchone()
        if not row or (purpose=="link" and row["user_id"]!=user["id"]):
            raise ValueError("Código inválido ou expirado.")
        db.execute("UPDATE recovery_challenges SET attempts=attempts+1 WHERE token_hash=?",(th,))
        challenge=dict(row)
    sid=challenge["verification_sid"]
    if sid.startswith("tb:"):
        if not hmac.compare_digest(sid[3:],otp_hash(token,code)): raise ValueError("Código inválido ou expirado.")
    else:
        result=provider("VerificationCheck",{"VerificationSid":sid,"Code":code})
        if result.get("status")!="approved": raise ValueError("Código inválido ou expirado.")
    with connect(handler.server.root) as db:
        db.execute("BEGIN IMMEDIATE")
        cur=db.execute("DELETE FROM recovery_challenges WHERE token_hash=? AND expires>?",(th,now))
        if cur.rowcount!=1: raise ValueError("Código já utilizado.")
        uid=challenge["user_id"]
        if not db.execute("SELECT 1 FROM users WHERE id=? AND active=1",(uid,)).fetchone(): raise ValueError("Conta indisponível.")
        if purpose=="link":
            other=db.execute("SELECT user_id FROM recovery_phones WHERE phone=? AND user_id<>?",(challenge["phone"],uid)).fetchone()
            if other: raise ValueError("Celular já vinculado.")
            db.execute("INSERT INTO recovery_phones(user_id,phone) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET phone=excluded.phone",(uid,challenge["phone"]))
        else:
            current=db.execute("SELECT phone FROM recovery_phones WHERE user_id=?",(uid,)).fetchone()
            if not current or current["phone"]!=challenge["phone"]: raise ValueError("Celular não está mais vinculado.")
            set_password(db,uid,password)
        db.execute("DELETE FROM recovery_challenges WHERE user_id=? AND purpose=?",(uid,purpose))
    return handler.reply(200,{"message":"Celular vinculado." if purpose=="link" else "Senha alterada. Entre novamente."})

def set_password(db,uid,password):
    salt=secrets.token_bytes(16)
    stored=hashlib.pbkdf2_hmac("sha256",password.encode(),salt,210000).hex()
    db.execute("UPDATE users SET password_salt=?,password_hash=?,token_hash=? WHERE id=?",(salt.hex(),stored,hash_token(secrets.token_urlsafe(36)),uid))
    db.execute("DELETE FROM sessions WHERE user_id=?",(uid,))

def admin_reset(handler,data,connect):
    admin=handler.user()
    if not admin or admin["role"]!="admin": return handler.reply(403,{"error":"Acesso administrativo necessário."})
    uid=str(data.get("id","")); password=str(data.get("password",""))
    if not re.fullmatch(r"[a-f0-9]{32}",uid) or not 10<=len(password)<=200: raise ValueError("Informe uma senha temporária de 10 a 200 caracteres.")
    with connect(handler.server.root) as db:
        row=db.execute("SELECT id FROM users WHERE id=? AND active=1 AND id<>'admin' AND id<>?",(uid,admin["id"])).fetchone()
        if not row: raise ValueError("Conta não encontrada.")
        set_password(db,uid,password)
        db.execute("DELETE FROM recovery_challenges WHERE user_id=?",(uid,))
    return handler.reply(200,{"message":"Senha temporária definida. Compartilhe por canal seguro."})

def handle(handler,path,connect):
    try:
        data=json.loads(handler.read_exact(handler.length(8192)))
        if path=="/api/recovery/admin-reset": return admin_reset(handler,data,connect)
        match=re.fullmatch(r"/api/recovery/(link|reset)/(start|finish)",path)
        if not match: return handler.reply(404,{"error":"Rota não encontrada."})
        return (start if match[2]=="start" else finish)(handler,data,connect,match[1])
    except (ValueError,TypeError,json.JSONDecodeError) as e: return handler.reply(400,{"error":str(e)})
    except RuntimeError as e: return handler.reply(503,{"error":str(e)})
