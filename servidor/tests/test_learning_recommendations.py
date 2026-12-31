import json, sys, tempfile, unittest, time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import learning, server

class RecommendationTest(unittest.TestCase):
    def test_due_then_mistake_then_new(self):
        with tempfile.TemporaryDirectory() as root:
            server.initialize(Path(root))
            with server.connect(Path(root)) as db:
                db.execute("INSERT INTO learning_attempts(user_id,song_id,correct,total,created) VALUES(?,?,?,?,?)",
                           ("user","mistake",0,2,int(time.time())))
                songs=[{"id":i,"title":i,"category":g,"updated":1} for i,g in
                       [("new","Caboclo"),("mistake","Exu"),("due","Exu"),("done","Exu")]]
                progress={"due":{"due":"2020-01-01"},"done":{"due":"2099-01-01"}}
                result=learning.recommendations(db,"user",songs,progress,"2026-12-31")
                self.assertEqual([s["id"] for s in result],["due","mistake","new"])
                self.assertEqual(result[0]["reason"],"Revis"+chr(227)+"o prevista")
                self.assertNotIn("done",[s["id"] for s in result])

if __name__=="__main__": unittest.main()
