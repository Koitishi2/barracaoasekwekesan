import hashlib, json, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server, learning

class Handler:
    def __init__(self,root,user):
        self.server=type("Server",(),{"root":root})()
        self.actor=user;self.path="";self.body=b""
    def require(self):return self.actor
    def reply(self,status,data):return status,data
    def length(self,n):return len(self.body)
    def read_exact(self,n):return self.body

class LearningTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);server.initialize(self.root)
        self.uid="a"*32; self.admin="b"*32
        with server.connect(self.root) as db:
            for uid,role in [(self.uid,"member"),(self.admin,"admin")]:
                db.execute("INSERT INTO users(id,name,token_hash,role,active,login) VALUES(?,?,?,?,1,?)",(uid,role,uid,role,role))
            for i in range(5):
                db.execute("INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES(?,?,?,1,1,?)",
                    (f"{i:032x}",json.dumps({"title":f"Ponto {i}","category":"Exu","singer":"Teste"}),str(i),self.uid))
        self.h=Handler(self.root,{"id":self.uid,"role":"member"})
    def tearDown(self):self.tmp.cleanup()
    def call(self,path,body=None,h=None):
        h=h or self.h;h.path=path;h.body=json.dumps(body or {}).encode()
        return learning.handle(h,"GET" if body is None else "POST",path,server.connect)
    def test_stage_and_security(self):
        status,home=self.call("/api/learning/home")
        self.assertEqual(status,200);self.assertEqual(sum(s["unlocked"] for s in home["songs"]),5)
        self.assertEqual([g["name"] for g in home["groups"][:3]],["Exu","Caboclo","Preto Velho"])
        self.assertEqual([len(g["songs"]) for g in home["groups"][:4]],[2,0,0,0])
        self.assertEqual(self.call("/api/learning/admin")[0],403)
        self.assertEqual(self.call("/api/learning/start",{"songId":f"{4:032x}"})[0],200)
        self.assertEqual(self.call("/api/learning/start",{"songId":"f"*32})[0],404)
        admin=Handler(self.root,{"id":self.admin,"role":"admin"})
        self.assertEqual(self.call("/api/learning/admin",h=admin)[0],200)
    def test_learning_and_replay(self):
        sid=f"{0:032x}"
        status,q=self.call("/api/learning/start",{"songId":sid})
        self.assertEqual(status,200);self.assertNotIn("answer",q["questions"][0])
        key=hashlib.sha256(q["token"].encode()).hexdigest()
        with server.connect(self.root) as db:
            answers=[x["answer"] for x in json.loads(db.execute("SELECT questions FROM learning_challenges WHERE token=?",(key,)).fetchone()[0])]
        status,r=self.call("/api/learning/complete",{"token":q["token"],"answers":answers})
        self.assertEqual((status,r["xp"],r["stats"]["learned"]),(200,20,1))
        self.assertEqual(self.call("/api/learning/complete",{"token":q["token"],"answers":answers})[0],409)
        _,q=self.call("/api/learning/start",{"songId":sid})
        key=hashlib.sha256(q["token"].encode()).hexdigest()
        with server.connect(self.root) as db:
            answers=[x["answer"] for x in json.loads(db.execute("SELECT questions FROM learning_challenges WHERE token=?",(key,)).fetchone()[0])]
        _,r=self.call("/api/learning/complete",{"token":q["token"],"answers":answers})
        self.assertEqual((r["xp"],r["stats"]["weekly"]),(0,1))
    def test_recording_rewards_and_dedup(self):
        with server.connect(self.root) as db:
            learning.recorded(db,self.uid,"id1");learning.shared_recording(db,self.uid,"hash1","id1");learning.shared_recording(db,self.uid,"hash1","id1")
            s=learning.stats(db,self.uid)
            self.assertEqual((s["xp"],s["recorded"]),(20,1))
            self.assertTrue(next(b for b in s["badges"] if b["id"]=="record")["earned"])
    def test_wrong_answers_no_credit(self):
        _,q=self.call("/api/learning/start",{"songId":f"{0:032x}"})
        key=hashlib.sha256(q["token"].encode()).hexdigest()
        with server.connect(self.root) as db:
            qs=json.loads(db.execute("SELECT questions FROM learning_challenges WHERE token=?",(key,)).fetchone()[0])
        _,r=self.call("/api/learning/complete",{"token":q["token"],"answers":[(x["answer"]+1)%len(x["options"]) for x in qs]})
        self.assertEqual(r["xp"],0);self.assertEqual(r["stats"]["learned"],0)
    def test_group_selection(self):
        songs=[{"id":str(i),"title":f"Ponto {i}","category":c} for i,c in enumerate(
            ["EXU","Exu","Exu","Caboclo","Caboclo","Preto Velho","Preto Velho","Pombagira"])]
        groups=learning.learning_groups(songs)
        self.assertEqual([len(g["songs"]) for g in groups[:4]],[2,2,2,1])
        self.assertEqual(len(groups[0]["more"]),1)
