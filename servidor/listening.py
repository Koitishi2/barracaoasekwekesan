"""Server-side playback coverage and listening milestones."""
import json, math, secrets, hashlib, time
from datetime import datetime, timedelta, timezone

MILESTONES = (10, 50, 100)

def initialize(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS listen_sessions(
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL, song_id TEXT NOT NULL,
      created REAL NOT NULL, last_at REAL NOT NULL, position REAL NOT NULL,
      playing INTEGER NOT NULL, intervals TEXT NOT NULL, finished INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS listen_completions(
      session TEXT PRIMARY KEY, user_id TEXT NOT NULL, song_id TEXT NOT NULL,
      day TEXT NOT NULL, week TEXT NOT NULL, xp INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS listen_user_song ON listen_completions(user_id,song_id);
    CREATE INDEX IF NOT EXISTS listen_user_week ON listen_completions(user_id,week);
    """)
    columns={row[1] for row in db.execute("PRAGMA table_info(listen_sessions)")}
    if "credited_seconds" not in columns:
        db.execute("ALTER TABLE listen_sessions ADD COLUMN credited_seconds REAL NOT NULL DEFAULT 0")

def merge(intervals, a, b):
    if b <= a: return intervals
    result=[]
    for x,y in sorted(intervals+[[a,b]]):
        if result and x<=result[-1][1]+0.000001:
            result[-1][1]=max(result[-1][1],y)
        else: result.append([x,y])
    return result

def totals(db, uid, week):
    row=db.execute("SELECT count(*) n,coalesce(sum(xp),0) xp FROM listen_completions WHERE user_id=?",(uid,)).fetchone()
    weekly=db.execute("SELECT count(*) n,coalesce(sum(xp),0) xp FROM listen_completions WHERE user_id=? AND week=?",(uid,week)).fetchone()
    songs=[]
    for r in db.execute("""SELECT c.song_id,count(*) n,s.metadata FROM listen_completions c
        JOIN songs s ON s.id=c.song_id WHERE c.user_id=? GROUP BY c.song_id ORDER BY n DESC""",(uid,)):
        songs.append({"id":r["song_id"],"title":json.loads(r["metadata"]).get("title",""),"count":r["n"]})
    return {"listens":row["n"],"listenXp":row["xp"],"weeklyListens":weekly["n"],"weeklyListenXp":weekly["xp"],"listenedSongs":songs}

def handle(db, uid, path, data, day, week, reply):
    db.execute("BEGIN IMMEDIATE")
    now=time.time()
    def done(status, body):
        if 200<=status<300: db.commit()
        else: db.rollback()
        return reply(status,body)
    if path=="/api/learning/listen/start":
        sid=data.get("songId")
        row=db.execute("SELECT metadata FROM songs WHERE id=? AND active=1",(sid,)).fetchone()
        if not row:return done(404,{"error":"Ponto não encontrado."})
        duration=json.loads(row["metadata"]).get("duration",0)
        if not isinstance(duration,(float,int)) or not math.isfinite(duration) or duration<3:
            return done(400,{"error":"Duração inválida."})
        token=secrets.token_urlsafe(32);key=hashlib.sha256(token.encode()).hexdigest()
        db.execute("DELETE FROM listen_sessions WHERE created<?",(now-86400,))
        # Only one unfinished session per account can accrue listening time.
        db.execute("DELETE FROM listen_sessions WHERE user_id=? AND finished=0",(uid,))
        db.execute("""INSERT INTO listen_sessions
          (token,user_id,song_id,created,last_at,position,playing,intervals,finished,credited_seconds)
          VALUES(?,?,?,?,?,?,?, ?,0,0)""",(key,uid,sid,now,now,0,1,"[]"))
        return done(200,{"token":token})
    if path!="/api/learning/listen/tick":return done(404,{"error":"Rota não encontrada."})
    token=data.get("token","")
    if not isinstance(token,str) or len(token)>100:return done(400,{"error":"Sessão inválida."})
    key=hashlib.sha256(token.encode()).hexdigest()
    s=db.execute("SELECT * FROM listen_sessions WHERE token=? AND user_id=?",(key,uid)).fetchone()
    if not s or now-s["created"]>86400:return done(404,{"error":"Sessão de escuta expirada."})
    if s["finished"]:return done(200,{"completed":True,"xp":0,"duplicate":True})
    song=db.execute("SELECT metadata FROM songs WHERE id=? AND active=1",(s["song_id"],)).fetchone()
    if not song:return done(404,{"error":"Ponto removido."})
    duration=json.loads(song["metadata"]).get("duration",0)
    pos=data.get("position")
    if not isinstance(pos,(int,float)) or isinstance(pos,bool) or not math.isfinite(pos) or not 0<=pos<=duration+1:
        return done(400,{"error":"Posição inválida."})
    pos=min(pos,duration);elapsed=max(0,now-s["last_at"]);delta=pos-s["position"]
    intervals=json.loads(s["intervals"])
    credited=float(s["credited_seconds"])
    # The small jitter allowance only accepts a tick. It never creates credit.
    # Credit is bounded by server elapsed time and the supported 1.1x speed.
    if s["playing"] and not data.get("seek") and elapsed<=60 and 0<delta<=elapsed*1.1+0.25:
        advance=min(delta,elapsed*1.1)
        intervals=merge(intervals,s["position"],s["position"]+advance)
        credited+=min(elapsed,advance/1.1)
    coverage=sum(b-a for a,b in intervals)
    minimum_seconds=duration*.95/1.1
    complete=(bool(data.get("ended")) and pos>=duration-2 and coverage>=duration*.95
              and credited>=minimum_seconds and now-s["created"]>=minimum_seconds)
    xp=0
    if complete:
        xp=2
        db.execute("INSERT OR IGNORE INTO listen_completions VALUES(?,?,?,?,?,?)",(key,uid,s["song_id"],day,week,xp))
    db.execute("UPDATE listen_sessions SET last_at=?,position=?,playing=?,intervals=?,finished=?,credited_seconds=? WHERE token=?",
        (now,pos,int(bool(data.get("playing")) and not complete),json.dumps(intervals),int(complete),credited,key))
    count=db.execute("SELECT count(*) FROM listen_completions WHERE user_id=? AND song_id=?",(uid,s["song_id"])).fetchone()[0]
    return done(200,{"completed":complete,"xp":xp,"songCount":count,"coverage":round(coverage/duration,3) if duration else 0})
