import binascii, hashlib, hmac, json, re, secrets, time, unicodedata, uuid
from datetime import datetime, timezone
from urllib.parse import parse_qs, urlsplit

def initialize(db):
    db.executescript('''
      CREATE TABLE IF NOT EXISTS contribution_settings(id INTEGER PRIMARY KEY CHECK(id=1), pix_key TEXT NOT NULL, merchant TEXT NOT NULL, city TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS contributions(user_id TEXT NOT NULL REFERENCES users(id), month TEXT NOT NULL,
        status TEXT NOT NULL, amount INTEGER NOT NULL, updated INTEGER NOT NULL, reviewed_by TEXT,
        PRIMARY KEY(user_id,month));
      CREATE TABLE IF NOT EXISTS contribution_audit(id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, created INTEGER NOT NULL);
    ''')

def month_value(value):
    value=str(value)
    if not re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])',value): raise ValueError('Mês inválido.')
    return value

def current_month():
    # The house operates in Rio de Janeiro (UTC-3).
    from datetime import timedelta
    return (datetime.now(timezone.utc)-timedelta(hours=3)).strftime('%Y-%m')

def clean_ascii(value,limit):
    value=unicodedata.normalize('NFKD',str(value)).encode('ascii','ignore').decode().upper()
    return re.sub(r'[^A-Z0-9 .-]','',value).strip()[:limit]

def pix_payload(settings,amount):
    def tlv(tag,value): return tag+f'{len(value):02d}'+value
    account=tlv('00','br.gov.bcb.pix')+tlv('01',settings['pix_key'])
    payload=tlv('00','01')+tlv('26',account)+tlv('52','0000')+tlv('53','986')+tlv('54',f'{amount:.2f}')+tlv('58','BR')
    payload+=tlv('59',settings['merchant'])+tlv('60',settings['city'])+tlv('62',tlv('05','***'))+'6304'
    return payload+f'{binascii.crc_hqx(payload.encode("ascii"),0xffff):04X}'

def audit(db,actor,action,target):
    db.execute('INSERT INTO contribution_audit VALUES(?,?,?,?,?)',(uuid.uuid4().hex,actor,action,target,int(time.time())))

def handle(h,method,path,connect,digest):
    user=h.require()
    if not user:return
    admin=user['role']=='admin'
    endpoint=path.removeprefix('/api/contributions/')
    if endpoint.startswith('admin/') and not admin:return h.reply(403,{'error':'Acesso administrativo necessário.'})
    try:
        data={}
        if method=='POST':
            data=json.loads(h.read_exact(h.length(8192)))
            if not isinstance(data,dict):raise ValueError('Dados inválidos.')
        with connect(h.server.root) as db:
            settings=db.execute('SELECT * FROM contribution_settings WHERE id=1').fetchone()
            if method=='GET' and endpoint=='me':
                month=month_value(parse_qs(urlsplit(h.path).query).get('month',[current_month()])[0])
                row=db.execute('SELECT status,amount FROM contributions WHERE user_id=? AND month=?',(user['id'],month)).fetchone()
                payment=dict(row) if row else {'status':'pending','amount':100}
                pix=None
                if settings:pix={'key':settings['pix_key'],'merchant':settings['merchant'],'payloads':{str(a):pix_payload(settings,a) for a in (50,100)}}
                return h.reply(200,{'role':'admin' if admin else 'filho','name':user['name'],'month':month,'payment':payment,'pix':pix})
            if method=='POST' and endpoint=='report':
                month=month_value(data.get('month',''));amount=data.get('amount')
                if amount not in (50,100):raise ValueError('Escolha R$ 50 ou R$ 100.')
                row=db.execute('SELECT status FROM contributions WHERE user_id=? AND month=?',(user['id'],month)).fetchone()
                if row and row['status']=='paid':return h.reply(409,{'error':'Pagamento já confirmado.'})
                db.execute('INSERT INTO contributions VALUES(?,?,?,?,?,NULL) ON CONFLICT(user_id,month) DO UPDATE SET status=excluded.status,amount=excluded.amount,updated=excluded.updated',
                  (user['id'],month,'review',amount,int(time.time())))
                audit(db,user['id'],'reported',user['id']+':'+month)
                return h.reply(200,{'ok':True})
            if method=='GET' and endpoint=='admin/list':
                month=month_value(parse_qs(urlsplit(h.path).query).get('month',[current_month()])[0])
                rows=db.execute('''SELECT u.id,u.name,u.login,u.role,u.active,c.status,c.amount FROM users u
                  LEFT JOIN contributions c ON c.user_id=u.id AND c.month=? ORDER BY u.name''',(month,)).fetchall()
                return h.reply(200,{'month':month,'users':[dict(r) for r in rows],
                  'settings':dict(settings) if settings else None})
            if method=='POST' and endpoint=='admin/user':
                uid=str(data.get('id',''));role=data.get('role','filho')
                if role not in ('admin','filho'):raise ValueError('Perfil inválido.')
                stored_role='admin' if role=='admin' else 'member'
                if uid:
                    if uid==user['id']:raise ValueError('Não é possível alterar seu próprio acesso aqui.')
                    active=data.get('active')
                    if not isinstance(active,bool):raise ValueError('Acesso inválido.')
                    cur=db.execute('UPDATE users SET role=?,active=? WHERE id=?',(stored_role,int(active),uid))
                    if not cur.rowcount:raise ValueError('Pessoa não encontrada.')
                    db.execute('DELETE FROM sessions WHERE user_id=?',(uid,))
                else:
                    name=str(data.get('name','')).strip();login=str(data.get('login','')).strip().lower();password=str(data.get('password',''))
                    if not 1<=len(name)<=100 or not re.fullmatch(r'[a-z0-9._-]{3,32}',login) or not 10<=len(password)<=200:raise ValueError('Informe nome, usuário e senha de pelo menos 10 caracteres.')
                    if db.execute('SELECT 1 FROM users WHERE login=?',(login,)).fetchone():raise ValueError('Usuário já cadastrado.')
                    uid=uuid.uuid4().hex;salt=secrets.token_bytes(16)
                    password_hash=hashlib.pbkdf2_hmac('sha256',password.encode(),salt,210000).hex()
                    db.execute('INSERT INTO users(id,name,token_hash,role,active,login,password_salt,password_hash) VALUES(?,?,?,?,1,?,?,?)',
                      (uid,name,digest(secrets.token_urlsafe(36)),stored_role,login,salt.hex(),password_hash))
                audit(db,user['id'],'user_updated',uid)
                return h.reply(200,{'ok':True})
            if method=='POST' and endpoint=='admin/payment':
                uid=str(data.get('id',''));month=month_value(data.get('month',''));status=data.get('status');amount=data.get('amount')
                target=db.execute('SELECT role FROM users WHERE id=?',(uid,)).fetchone()
                if not target or target['role']=='admin' or status not in ('paid','pending') or amount not in (50,100):raise ValueError('Pagamento inválido.')
                db.execute('INSERT INTO contributions VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,month) DO UPDATE SET status=excluded.status,amount=excluded.amount,updated=excluded.updated,reviewed_by=excluded.reviewed_by',
                  (uid,month,status,amount,int(time.time()),user['id']))
                audit(db,user['id'],'payment_'+status,uid+':'+month)
                return h.reply(200,{'ok':True})
            if method=='POST' and endpoint=='admin/pix':
                key=str(data.get('key','')).strip();merchant=clean_ascii(data.get('merchant',''),25);city=clean_ascii(data.get('city',''),15)
                if not re.fullmatch(r'[!-~]{1,77}',key) or not merchant or not city:raise ValueError('Informe chave Pix, nome do recebedor e cidade válidos.')
                db.execute('INSERT OR REPLACE INTO contribution_settings VALUES(1,?,?,?)',(key,merchant,city))
                audit(db,user['id'],'pix_updated','settings')
                return h.reply(200,{'ok':True})
        return h.reply(404,{'error':'Rota não encontrada.'})
    except (ValueError,TypeError,json.JSONDecodeError) as e:
        return h.reply(400,{'error':str(e)})
