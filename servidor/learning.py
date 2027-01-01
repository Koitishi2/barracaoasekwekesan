"""Aprendizagem compartilhada entre Android e web. Pontuação calculada no servidor."""
import hashlib, json, secrets, time, uuid, unicodedata, re
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlsplit
import listening

# São Paulo não observa horário de verão desde 2019.
LOCAL = timezone(timedelta(hours=-3))
GROUPS = ("Exu", "Caboclo", "Preto Velho", "Pombagira", "Erê", "Orixá", "Vodum", "Boiadeiro", "Baiano", "Marinheiro", "Malandro", "Ritos", "Outros")

def group_key(value):
    return "".join(c for c in unicodedata.normalize("NFKD", str(value).casefold()) if not unicodedata.combining(c)).strip()

def learning_groups(songs):
    groups = [{"name": name, "songs": [], "more": []} for name in GROUPS]
    known={group_key(g["name"]) for g in groups}
    for song in songs:
        category=str(song.get("category") or "Outros").strip()
        if group_key(category) not in known:
            groups.append({"name":category,"songs":[],"more":[]})
            known.add(group_key(category))
    for group in groups:
        seen=set()
        for song in songs:
            title=group_key(song["title"])
            if group_key(song["category"]) != group_key(group["name"]) or not title or song["id"] in seen:
                continue
            (group["songs"] if len(group["songs"]) < 2 else group["more"]).append(song)
            seen.add(song["id"])
    return groups
PRECEITOS = ("vestimenta","alimentacao","intimidade","pensamentos","palavras","atitudes","ambientes","higiene","emocoes","espiritual")
BADGES = (
    ("preceitos-first", "Primeira leitura", "Conclua seu primeiro tema de preceitos.", "preceito", 1),
    ("preceitos-10", "Guardião dos Preceitos", "Conclua os 10 temas de preceitos.", "preceito", 10),
    ("first", "Primeiro ponto", "Aprenda seu primeiro ponto.", "learn", 1),
    ("three", "Memória em treino", "Aprenda 3 pontos diferentes.", "learn", 3),
    ("five", "Repertório", "Aprenda 5 pontos diferentes.", "learn", 5),
    ("ten", "Guardião do repertório", "Aprenda 10 pontos diferentes.", "learn", 10),
    ("record", "Primeira gravação", "Salve uma gravação no aparelho.", "record", 1),
    ("share", "Voz da comunidade", "Compartilhe 3 gravações aceitas.", "share", 3),
    ("week", "Semana de estudo", "Aprenda 3 pontos na mesma semana.", "week", 3),
)

def initialize(db):
    listening.initialize(db)
    db.executescript("""
    CREATE TABLE IF NOT EXISTS learning_events(
      user_id TEXT NOT NULL REFERENCES users(id), kind TEXT NOT NULL,
      ref TEXT NOT NULL, day TEXT NOT NULL, week TEXT NOT NULL, xp INTEGER NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(user_id,kind,ref));
    CREATE TABLE IF NOT EXISTS preceito_sessions(
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL, chapter TEXT NOT NULL, started INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS preceito_owner ON preceito_sessions(user_id,chapter);
    CREATE TABLE IF NOT EXISTS learning_progress(
      user_id TEXT NOT NULL REFERENCES users(id), song_id TEXT NOT NULL REFERENCES songs(id),
      passes INTEGER NOT NULL, due TEXT NOT NULL, PRIMARY KEY(user_id,song_id));
    CREATE TABLE IF NOT EXISTS learning_challenges(
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL, song_id TEXT NOT NULL,
      questions TEXT NOT NULL, expires INTEGER NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS learning_attempts(
      id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, song_id TEXT NOT NULL,
      correct INTEGER NOT NULL, total INTEGER NOT NULL, created INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS learning_attempt_user ON learning_attempts(user_id,created);
    CREATE TABLE IF NOT EXISTS learning_playlists(
      user_id TEXT PRIMARY KEY REFERENCES users(id), songs TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS learning_named_playlists(
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      name TEXT NOT NULL, songs TEXT NOT NULL, updated INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS learning_named_owner ON learning_named_playlists(user_id);
    CREATE INDEX IF NOT EXISTS learning_events_week ON learning_events(week,user_id);
    """)

def dates():
    d = datetime.now(LOCAL).date()
    return d.isoformat(), (d-timedelta(days=d.weekday())).isoformat()

def add_event(db, uid, kind, ref, xp):
    day, week = dates()
    return db.execute("INSERT OR IGNORE INTO learning_events VALUES(?,?,?,?,?,?,?)",
               (uid,kind,ref,day,week,xp,int(time.time()))).rowcount

def recorded(db, uid, recording_id):
    day, _ = dates()
    n=db.execute("SELECT count(*) FROM learning_events WHERE user_id=? AND kind='record' AND day=?", (uid,day)).fetchone()[0]
    if n<3:
        return 15 if add_event(db,uid,"record",recording_id,15) else 0
    return 0

def shared_recording(db, uid, sha, recording_id):
    # A gravação pode ter sido registrada antes, inclusive sem publicar o áudio.
    recorded(db,uid,recording_id)
    day, _ = dates()
    n=db.execute("SELECT count(*) FROM learning_events WHERE user_id=? AND kind='share' AND day=?", (uid,day)).fetchone()[0]
    if n<3:
        add_event(db,uid,"share",sha,5)

def catalog(db):
    out=[]
    for r in db.execute("SELECT id,metadata,updated FROM songs WHERE active=1 ORDER BY updated DESC, rowid DESC"):
        m=json.loads(r["metadata"])
        out.append({"id":r["id"],"title":m.get("title",""),"category":m.get("category","Outros"),"singer":m.get("singer",""),"updated":r["updated"]})
    return out

def stats(db, uid):
    counts={r["kind"]:r["n"] for r in db.execute("SELECT kind,count(*) n FROM learning_events WHERE user_id=? GROUP BY kind",(uid,))}
    _,week=dates()
    weekly=db.execute("SELECT count(*) FROM learning_events WHERE user_id=? AND kind='week' AND week=?",(uid,week)).fetchone()[0]
    values=dict(counts,week=weekly)
    badges=[{"id":i,"title":t,"description":d,"earned":values.get(k,0)>=n,"value":min(values.get(k,0),n),"target":n} for i,t,d,k,n in BADGES]
    listen=listening.totals(db,uid,week)
    daily={r["day"]:r["xp"] for r in db.execute(
        "SELECT day,sum(xp) xp FROM (SELECT day,xp FROM learning_events WHERE user_id=? AND week=? UNION ALL SELECT day,xp FROM listen_completions WHERE user_id=? AND week=?) GROUP BY day",
        (uid,week,uid,week))}
    week_start=datetime.fromisoformat(week).date()
    weekly_days=[{"day":(week_start+timedelta(days=i)).isoformat(),"xp":daily.get((week_start+timedelta(days=i)).isoformat(),0)} for i in range(7)]
    peak=max((x["count"] for x in listen["listenedSongs"]),default=0)
    for target in listening.MILESTONES:
        badges.append({"id":"listen"+str(target),"title":"Ouvinte · "+str(target),
            "description":"Ouça o mesmo ponto completo "+str(target)+" vezes.",
            "earned":peak>=target,"value":min(peak,target),"target":target})
    xp=db.execute("SELECT coalesce(sum(xp),0) FROM learning_events WHERE user_id=?",(uid,)).fetchone()[0]+listen["listenXp"]
    weekly_xp=db.execute("SELECT coalesce(sum(xp),0) FROM learning_events WHERE user_id=? AND week=?",(uid,week)).fetchone()[0]+listen["weeklyListenXp"]
    return {**listen,"weeklyDays":weekly_days,"weeklyXp":weekly_xp,"xp":xp,"level":1+xp//100,"preceitosRead":counts.get("preceito",0),"learned":counts.get("learn",0),"recorded":counts.get("record",0),"weekly":weekly,"badges":badges}

def recommendations(db, uid, songs, progress, day):
    """Due reviews first, then recent mistakes, then new points from unstudied groups."""
    misses={r["song_id"]:r["misses"] for r in db.execute(
        "SELECT song_id,count(*) misses FROM learning_attempts WHERE user_id=? AND correct<total AND created>? GROUP BY song_id",
        (uid,int(time.time())-30*86400))}
    studied={group_key(s["category"]) for s in songs if s["id"] in progress}
    ranked=[]
    for song in songs:
        sid=song["id"]; p=progress.get(sid)
        if p and p["due"]<=day: priority,reason=0,"Revisão prevista"
        elif misses.get(sid): priority,reason=1,"Reforçar após tentativa"
        elif not p and group_key(song["category"]) not in studied: priority,reason=2,"Explorar novo grupo"
        elif not p: priority,reason=3,"Ponto novo"
        else: continue
        ranked.append((priority,-misses.get(sid,0),-song.get("updated",0),{**song,"reason":reason}))
    ranked.sort(key=lambda x:x[:3])
    return [x[3] for x in ranked[:5]]

def public_profile(db, row):
    s=stats(db,row["id"])
    badges=[b for b in s["badges"] if b["earned"] and not b["id"].startswith("listen")]
    for song in s["listenedSongs"]:
        for target in listening.MILESTONES:
            if song["count"]>=target:
                badges.append({"id":"listen-"+song["id"]+"-"+str(target),"title":song["title"]+" · "+str(target)+" escutas",
                    "description":"Escutas completas","earned":True,"value":target,"target":target})
    return {"id":row["id"],"name":row["name"],"level":s["level"],"weekly":s["weekly"],
            "weeklyListens":s["weeklyListens"],"weeklyXp":s["weeklyXp"],"badges":badges}

def handle(h, method, path, connect):
    user=h.require()
    if not user:return
    uid=user["id"]
    if path=="/api/learning/admin" and user["role"]!="admin":
        return h.reply(403,{"error":"Acesso administrativo necessário."})
    try:
        data={}
        if method=="POST":
            data=json.loads(h.read_exact(h.length(8192)))
            if not isinstance(data,dict):raise ValueError("Dados inválidos.")
        with connect(h.server.root) as db:
            day,week=dates()
            if method=="POST" and path.startswith("/api/learning/listen/"):
                return listening.handle(db,uid,path,data,day,week,h.reply)
            def committed_reply(status,body):
                if 200<=status<300:db.commit()
                else:db.rollback()
                return h.reply(status,body)
            def preceitos_reply(xp=0):
                ids=[r[0] for r in db.execute("SELECT ref FROM learning_events WHERE user_id=? AND kind='preceito'",(uid,))]
                return committed_reply(200,{"read":ids,"xpAwarded":xp,"stats":stats(db,uid)})
            if method=="GET" and path=="/api/learning/preceitos":
                return preceitos_reply()
            if method=="POST" and path=="/api/learning/preceitos/start":
                chapter=data.get("chapter")
                if chapter not in PRECEITOS:raise ValueError("Tema inválido.")
                now=int(time.time())
                db.execute("BEGIN IMMEDIATE")
                db.execute("DELETE FROM preceito_sessions WHERE started<?",(now-3600,))
                row=db.execute("SELECT token FROM preceito_sessions WHERE user_id=? AND chapter=?",(uid,chapter)).fetchone()
                token=row["token"] if row else secrets.token_urlsafe(32)
                if not row:db.execute("INSERT INTO preceito_sessions VALUES(?,?,?,?)",(token,uid,chapter,now))
                return committed_reply(200,{"token":token})
            if method=="POST" and path=="/api/learning/preceitos/complete":
                chapter=data.get("chapter");token=data.get("token")
                if chapter not in PRECEITOS or not isinstance(token,str) or len(token)>100:raise ValueError("Leitura inválida.")
                db.execute("BEGIN IMMEDIATE")
                if db.execute("SELECT 1 FROM learning_events WHERE user_id=? AND kind='preceito' AND ref=?",(uid,chapter)).fetchone():
                    return preceitos_reply()
                row=db.execute("SELECT started FROM preceito_sessions WHERE token=? AND user_id=? AND chapter=?",(token,uid,chapter)).fetchone()
                now=int(time.time())
                if not row or now-row["started"]>3600:return committed_reply(409,{"error":"Leitura expirada. Abra o tema novamente."})
                if now-row["started"]<12:return committed_reply(409,{"error":"Aguarde o tempo de leitura e tente novamente."})
                awarded=5 if add_event(db,uid,"preceito",chapter,5) else 0
                db.execute("DELETE FROM preceito_sessions WHERE user_id=? AND chapter=?",(uid,chapter))
                return preceitos_reply(awarded)
            if path=="/api/learning/playlists":
                available={s["id"]:s for s in catalog(db)}
                def unpack(row):
                    return {"id":row["id"],"name":row["name"],"songs":[available[i] for i in json.loads(row["songs"]) if i in available]}
                if method=="GET":
                    lists=[unpack(r) for r in db.execute("SELECT * FROM learning_named_playlists WHERE user_id=? ORDER BY updated DESC",(uid,))]
                    legacy=db.execute("SELECT songs FROM learning_playlists WHERE user_id=?",(uid,)).fetchone()
                    if legacy and json.loads(legacy["songs"]):
                        lists.append({"id":"legacy","name":"Minha playlist","songs":[available[i] for i in json.loads(legacy["songs"]) if i in available]})
                    return committed_reply(200,{"playlists":lists})
                if method=="POST":
                    action=data.get("action","save"); pid=data.get("id","")
                    if not isinstance(pid,str) or (pid and pid!="legacy" and not re.fullmatch(r"[a-f0-9]{32}",pid)):
                        raise ValueError("Playlist inválida.")
                    if pid and pid!="legacy" and not db.execute("SELECT 1 FROM learning_named_playlists WHERE id=? AND user_id=?",(pid,uid)).fetchone():
                        return committed_reply(404,{"error":"Playlist não encontrada."})
                    if action=="delete":
                        if pid=="legacy":db.execute("DELETE FROM learning_playlists WHERE user_id=?",(uid,))
                        elif pid:db.execute("DELETE FROM learning_named_playlists WHERE id=? AND user_id=?",(pid,uid))
                        else:raise ValueError("Playlist inválida.")
                        return committed_reply(200,{"deleted":True})
                    if action!="save":raise ValueError("Ação inválida.")
                    name=data.get("name",""); ids=data.get("ids")
                    if not isinstance(name,str) or not 1<=len(name.strip())<=80:raise ValueError("Informe um nome de até 80 caracteres.")
                    if not isinstance(ids,list) or not 1<=len(ids)<=100 or any(not isinstance(i,str) for i in ids) or len(set(ids))!=len(ids) or any(i not in available for i in ids):
                        raise ValueError("Selecione de 1 a 100 músicas disponíveis, sem repetir.")
                    if not pid and db.execute("SELECT count(*) FROM learning_named_playlists WHERE user_id=?",(uid,)).fetchone()[0]>=20:
                        raise ValueError("Limite de 20 playlists atingido.")
                    if not pid or pid=="legacy":
                        if pid=="legacy":db.execute("DELETE FROM learning_playlists WHERE user_id=?",(uid,))
                        pid=uuid.uuid4().hex
                    db.execute("INSERT INTO learning_named_playlists(id,user_id,name,songs,updated) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,songs=excluded.songs,updated=excluded.updated",(pid,uid,name.strip(),json.dumps(ids),int(time.time())))
                    return committed_reply(200,{"saved":True,"id":pid})
            if path=="/api/learning/playlist":
                if method=="GET":
                    row=db.execute("SELECT songs FROM learning_playlists WHERE user_id=?",(uid,)).fetchone()
                    ids=json.loads(row["songs"]) if row else []
                    available={s["id"]:s for s in catalog(db)}
                    return committed_reply(200,{"songs":[available[i] for i in ids if i in available]})
                if method=="POST":
                    ids=data.get("ids")
                    if not isinstance(ids,list) or len(ids)>100 or any(not isinstance(i,str) for i in ids) or len(set(ids))!=len(ids):
                        raise ValueError("Lista de músicas inválida.")
                    available={s["id"] for s in catalog(db)}
                    if any(i not in available for i in ids):raise ValueError("Uma música não está mais disponível.")
                    db.execute("INSERT INTO learning_playlists(user_id,songs) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET songs=excluded.songs",(uid,json.dumps(ids)))
                    return committed_reply(200,{"saved":True})
            if method=="GET" and path=="/api/learning/home":
                songs=catalog(db)
                progress={r["song_id"]:{"passes":r["passes"],"due":r["due"]} for r in db.execute("SELECT * FROM learning_progress WHERE user_id=?",(uid,))}
                groups=learning_groups(songs)
                selected=[s for g in groups for s in g["songs"]+g["more"]]
                for i,s in enumerate(selected):
                    s["progress"]=progress.get(s["id"])
                    s["unlocked"]=True
                    s["stage"]=1+i//2
                ranks=[public_profile(db,r) for r in db.execute("SELECT id,name FROM users WHERE active=1 AND login IS NOT NULL AND role!='temporary' AND id!='admin'")]
                ranks=sorted((r for r in ranks if (r["weeklyXp"]>0 or r["weekly"]>0 or r["weeklyListens"]>0)),key=lambda r:(-r["weeklyXp"],-r["weekly"],-r["weeklyListens"],r["name"].casefold()))[:20]
                return committed_reply(200,{"songs":selected,"groups":groups,"stats":stats(db,uid),"ranking":ranks,"role":user["role"],"week":week,"recommendations":recommendations(db,uid,selected,progress,day)})
            if method=="GET" and path=="/api/learning/profile":
                target=parse_qs(urlsplit(h.path).query).get("id",[""])[0]
                row=db.execute("SELECT id,name FROM users WHERE id=? AND active=1 AND login IS NOT NULL AND id!='admin'",(target,)).fetchone()
                if not row:return committed_reply(404,{"error":"Perfil não encontrado."})
                return committed_reply(200,public_profile(db,row))
            if method=="GET" and path=="/api/learning/admin":
                people=[dict(public_profile(db,r),stats=stats(db,r["id"])) for r in db.execute("SELECT id,name FROM users WHERE active=1 AND login IS NOT NULL AND id!='admin'")]
                return committed_reply(200,{"people":people,"rules":stats(db,uid)["badges"]})
            if method=="POST" and path=="/api/learning/record":
                rid=data.get("id","")
                if not isinstance(rid,str) or len(rid)!=32 or any(c not in "0123456789abcdef" for c in rid):
                    raise ValueError("Identificador de gravação inválido.")
                db.execute("BEGIN IMMEDIATE")
                awarded=recorded(db,uid,rid)
                return committed_reply(200,{"xpAwarded":awarded,"stats":stats(db,uid)})
            if method=="POST" and path=="/api/learning/start":
                song=next((s for s in catalog(db) if s["id"]==data.get("songId")),None)
                if not song:return committed_reply(404,{"error":"Ponto não encontrado."})
                selected={s["id"] for g in learning_groups(catalog(db)) for s in g["songs"]+g["more"]}
                if song["id"] not in selected:
                    return committed_reply(403,{"error":"Este ponto ainda não está disponível na aprendizagem."})
                db.execute("BEGIN IMMEDIATE")
                now=int(time.time())
                db.execute("DELETE FROM learning_challenges WHERE expires<?",(now,))
                n=db.execute("SELECT count(*) FROM learning_challenges WHERE user_id=? AND created>?",(uid,now-3600)).fetchone()[0]
                if n>=40:return committed_reply(429,{"error":"Limite de exercícios atingido. Tente mais tarde."})
                rng=secrets.SystemRandom()
                cats=sorted(set(["Exu","Pombagira","Preto Velho","Ritos","Orixá","Vodum","Outros"]+[song["category"]]))
                titles=sorted(set(s["title"] for s in catalog(db) if s["title"]!=song["title"]))
                questions=[]
                for prompt,answer,others in [
                    ("Qual é o grupo deste ponto?",song["category"],cats),
                    ("Qual é o nome deste ponto?",song["title"],titles)]:
                    alternatives=[x for x in others if x!=answer]
                    if not alternatives:continue
                    options=[answer]+rng.sample(alternatives,min(3,len(alternatives)))
                    rng.shuffle(options)
                    questions.append({"prompt":prompt,"options":options,"answer":options.index(answer)})
                token=secrets.token_urlsafe(32)
                db.execute("INSERT INTO learning_challenges VALUES(?,?,?,?,?,?)",
                    (hashlib.sha256(token.encode()).hexdigest(),uid,song["id"],json.dumps(questions),now+600,now))
                return committed_reply(200,{"token":token,"song":song,"questions":[{"prompt":q["prompt"],"options":q["options"]} for q in questions]})
            if method=="POST" and path=="/api/learning/complete":
                token=data.get("token","")
                if not isinstance(token,str) or len(token)>100:raise ValueError("Exercício inválido.")
                key=hashlib.sha256(token.encode()).hexdigest()
                db.execute("BEGIN IMMEDIATE")
                c=db.execute("SELECT * FROM learning_challenges WHERE token=? AND user_id=? AND expires>=?",(key,uid,int(time.time()))).fetchone()
                if not c:return committed_reply(409,{"error":"Exercício expirado ou já concluído."})
                qs=json.loads(c["questions"]);answers=data.get("answers")
                if not isinstance(answers,list) or len(answers)!=len(qs) or any(type(a)!=int or not 0<=a<len(q["options"]) for a,q in zip(answers,qs)):
                    raise ValueError("Respostas inválidas.")
                db.execute("DELETE FROM learning_challenges WHERE token=?",(key,))
                if not db.execute("SELECT 1 FROM songs WHERE id=? AND active=1",(c["song_id"],)).fetchone():
                    return committed_reply(404,{"error":"Ponto removido."})
                correct=sum(a==q["answer"] for a,q in zip(answers,qs)); xp=0
                db.execute("INSERT INTO learning_attempts(user_id,song_id,correct,total,created) VALUES(?,?,?,?,?)",
                    (uid,c["song_id"],correct,len(qs),int(time.time())))
                if correct==len(qs):
                    old=db.execute("SELECT * FROM learning_progress WHERE user_id=? AND song_id=?",(uid,c["song_id"])).fetchone()
                    today=datetime.fromisoformat(day).date()
                    if not old:
                        add_event(db,uid,"learn",c["song_id"],20);xp=20
                        passes=1
                    elif old["due"]<=day:
                        add_event(db,uid,"review",c["song_id"]+":"+day,5);xp=5
                        passes=old["passes"]+1
                    else:passes=old["passes"]
                    if not old or xp:
                        due=(today+timedelta(days=[1,3,7,14][min(passes-1,3)])).isoformat()
                        db.execute("INSERT OR REPLACE INTO learning_progress VALUES(?,?,?,?)",(uid,c["song_id"],passes,due))
                    add_event(db,uid,"week",c["song_id"]+":"+week,0)
                return committed_reply(200,{"correct":correct,"total":len(qs),"xp":xp,"stats":stats(db,uid)})
        return h.reply(404,{"error":"Rota não encontrada."})
    except (ValueError,TypeError,KeyError,json.JSONDecodeError) as e:
        return h.reply(400,{"error":str(e)})
