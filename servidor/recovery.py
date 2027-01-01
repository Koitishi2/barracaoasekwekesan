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

def textbee_send(phone, code, message=None):
    key=os.environ.get("TEXTBEE_API_KEY","")
    if not key: raise RuntimeError("TextBee não configurado.")
    payload=json.dumps({"recipients":[phone],"message":message or "Ase Kwe Kesan: seu codigo de verificacao e "+code+". Expira em 10 minutos. Nao compartilhe."}).encode()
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
        row=db.execute("SELECT id FROM users WHERE id=? AND removed_at IS NULL AND id<>'admin' AND id<>?",(uid,admin["id"])).fetchone()
        if not row: raise ValueError("Conta não encontrada.")
        set_password(db,uid,password)
        db.execute("DELETE FROM recovery_challenges WHERE user_id=?",(uid,))
        from contributions import audit
        audit(db,admin["id"],"password_reset",uid)
    return handler.reply(200,{"message":"Senha temporária definida. Compartilhe por canal seguro."})

def sms_status(handler):
    user=handler.require(admin=True)
    if not user: return
    key=os.environ.get("TEXTBEE_API_KEY","")
    result={"provider":"TextBee" if key else "Twilio" if configured() else None,
            "configured":configured(),"api":"unverified","devices":[],"checkedAt":int(time.time()),
            "delivery":"not_tested"}
    if not key: return handler.reply(200,result)
    try:
        req=Request("https://api.textbee.dev/api/v1/gateway/devices",headers={"x-api-key":key,"Accept":"application/json"})
        with urlopen(req,timeout=12) as response: payload=json.load(response)
        if not isinstance(payload.get("data"),list): raise ValueError()
        result["api"]="online"
        for item in payload["data"]:
            if not isinstance(item,dict): continue
            stamp=item.get("lastHeartbeat")
            try:
                from datetime import datetime
                heartbeat=datetime.fromisoformat(stamp.replace("Z","+00:00")).timestamp()
                age=time.time()-heartbeat
                interval=max(1,min(1440,int(item.get("heartbeatIntervalMinutes") or 30)))*60
                recent=0<=age<=2*interval
            except (ValueError,TypeError,AttributeError,OverflowError):
                recent=False
            result["devices"].append({"name":str(item.get("name") or item.get("model") or "Aparelho")[:100],
                "enabled":item.get("enabled") is True,"default":item.get("isDefault") is True,
                "lastHeartbeat":stamp if isinstance(stamp,str) else None,
                "recent":recent,"heartbeatEnabled":item.get("heartbeatEnabled") is True})
    except Exception as exc:
        from urllib.error import HTTPError
        result["api"]="invalid_key" if isinstance(exc,HTTPError) and exc.code in (401,403) else "unavailable"
    return handler.reply(200,result)

def test_sms(handler,data,connect):
    user=handler.require(admin=True)
    if not user: return
    if not os.environ.get("TEXTBEE_API_KEY"): raise ValueError("Teste disponível apenas com TextBee configurado.")
    phone=phone_number(data.get("phone",""))
    if data.get("confirm") is not True: raise ValueError("Confirme o envio de um SMS de teste.")
    now=int(time.time())
    with connect(handler.server.root) as db:
        db.execute("BEGIN IMMEDIATE")
        limit(db,"admin-test:"+user["id"],phone,now)
    textbee_send(phone,"",message="Ase Kwe Kesan: SMS de teste do painel. Nenhum codigo necessario.")
    with connect(handler.server.root) as db:
        from contributions import audit
        audit(db,user["id"],"sms_test_requested",hash_token(phone))
    return handler.reply(200,{"message":"Envio solicitado ao TextBee. Confira a chegada no celular."})

def change_password(handler,data,connect):
    user=handler.user()
    if not user: return handler.reply(401,{"error":"Entre na sua conta."})
    current=str(data.get("current","")); password=str(data.get("password",""))
    if not 10<=len(password)<=200: raise ValueError("A senha deve ter de 10 a 200 caracteres.")
    with connect(handler.server.root) as db:
        db.execute("BEGIN IMMEDIATE")
        row=db.execute("SELECT password_salt,password_hash FROM users WHERE id=? AND active=1",(user["id"],)).fetchone()
        if not row or not row["password_salt"] or not hmac.compare_digest(
            hashlib.pbkdf2_hmac("sha256",current.encode(),bytes.fromhex(row["password_salt"]),210000).hex(),row["password_hash"] or ""):
            raise ValueError("Senha atual inválida.")
        set_password(db,user["id"],password)
        db.execute("DELETE FROM recovery_challenges WHERE user_id=?",(user["id"],))
        from contributions import audit
        audit(db,user["id"],"password_changed",user["id"])
    return handler.reply(200,{"message":"Senha alterada. Entre novamente com a nova senha."})

def handle(handler,path,connect):
    try:
        data=json.loads(handler.read_exact(handler.length(8192)))
        if path=="/api/recovery/admin-reset": return admin_reset(handler,data,connect)
        if path=="/api/recovery/change": return change_password(handler,data,connect)
        if path=="/api/recovery/test-sms": return test_sms(handler,data,connect)
        match=re.fullmatch(r"/api/recovery/(link|reset)/(start|finish)",path)
        if not match: return handler.reply(404,{"error":"Rota não encontrada."})
        return (start if match[2]=="start" else finish)(handler,data,connect,match[1])
    except (ValueError,TypeError,json.JSONDecodeError) as e: return handler.reply(400,{"error":str(e)})
    except RuntimeError as e: return handler.reply(503,{"error":str(e)})
