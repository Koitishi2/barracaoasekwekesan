"""Authenticated Android installation activity. No hardware identifiers."""
import json
import re
import time
import uuid
from pathlib import Path

def initialize(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS app_installations(
      installation_id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      version_code INTEGER NOT NULL, version_name TEXT NOT NULL,
      first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS app_installations_user ON app_installations(user_id);
    CREATE TABLE IF NOT EXISTS app_version_notices(
      user_id TEXT PRIMARY KEY REFERENCES users(id), target_code INTEGER NOT NULL,
      version_name TEXT NOT NULL, notice_id TEXT NOT NULL, created INTEGER NOT NULL);
    """)

def latest():
    data=json.loads((Path(__file__).parent/'web/mobile/release.json').read_text(encoding='utf-8'))
    return int(data['versionCode']),str(data['versionName'])

def heartbeat(db, user_id, data, now=None):
    now=int(time.time()) if now is None else now
    if not isinstance(data,dict): raise ValueError('Dados inválidos.')
    try:
        ident=uuid.UUID(str(data.get('installationId','')))
    except (ValueError,AttributeError): raise ValueError('Instalação inválida.')
    code=data.get('versionCode'); name=data.get('versionName')
    if ident.version!=4 or str(ident)!=data.get('installationId') or type(code) is not int or not 0<code<2147483647 or not isinstance(name,str) or not re.fullmatch(r'[0-9]+(?:\.[0-9]+){1,4}',name):
        raise ValueError('Versão inválida.')
    db.execute("""INSERT INTO app_installations VALUES(?,?,?,?,?,?)
      ON CONFLICT(installation_id) DO UPDATE SET user_id=excluded.user_id,
      version_code=excluded.version_code,version_name=excluded.version_name,last_seen=excluded.last_seen""",
      (str(ident),user_id,code,name,now,now))
    notice=db.execute('SELECT * FROM app_version_notices WHERE user_id=? AND target_code>?',(user_id,code)).fetchone()
    return {'notice':dict(notice) if notice else None}

def usage(db, target_code, target_name, now=None):
    now=int(time.time()) if now is None else now
    users=[dict(r) for r in db.execute('SELECT id,name FROM users WHERE active=1 ORDER BY name')]
    rows=[dict(r) for r in db.execute("""SELECT a.* FROM app_installations a JOIN users u
       ON u.id=a.user_id WHERE u.active=1 ORDER BY a.last_seen DESC""")]
    byuser={u['id']:u for u in users}
    for u in users: u['devices']=[]
    versions={}
    for row in rows:
        row['outdated']=row['version_code']<target_code
        byuser[row['user_id']]['devices'].append(row)
        key=(row['version_code'],row['version_name'])
        v=versions.setdefault(key,{'versionCode':key[0],'versionName':key[1],'users':set(),'devices':0})
        v['users'].add(row['user_id']);v['devices']+=1
    return {'latest':{'versionCode':target_code,'versionName':target_name},
      'active7':len({r['user_id'] for r in rows if r['last_seen']>=now-7*86400}),
      'active30':len({r['user_id'] for r in rows if r['last_seen']>=now-30*86400}),
      'unknown':sum(not u['devices'] for u in users),
      'versions':[{**v,'users':len(v['users'])} for _,v in sorted(versions.items(),reverse=True)],
      'users':users}

def notify(db, user_id, code, name):
    if not db.execute('SELECT 1 FROM users WHERE id=? AND active=1',(user_id,)).fetchone():
        raise ValueError('Usuário não encontrado.')
    db.execute("""INSERT INTO app_version_notices VALUES(?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET target_code=excluded.target_code,
      version_name=excluded.version_name,notice_id=excluded.notice_id,created=excluded.created""",
      (user_id,code,name,str(uuid.uuid4()),int(time.time())))

def handle(handler, method, path, connect):
    user=handler.require(admin=path!='/api/versions/heartbeat')
    if not user: return
    try:
        with connect(handler.server.root) as db:
            if method=='GET' and path=='/api/versions/usage':
                result=usage(db,*latest())
            elif method=='POST' and path in ('/api/versions/heartbeat','/api/versions/notice'):
                data=json.loads(handler.read_exact(handler.length(4096)))
                if path.endswith('/heartbeat'): result=heartbeat(db,user['id'],data)
                else:
                    if not isinstance(data,dict) or not isinstance(data.get('userId'),str): raise ValueError('Usuário inválido.')
                    notify(db,data['userId'],*latest());result={'ok':True}
            else: return handler.reply(404,{'error':'Rota não encontrada.'})
        return handler.reply(200,result)
    except (ValueError,TypeError,KeyError):
        return handler.reply(400,{'error':'Dados inválidos.'})
