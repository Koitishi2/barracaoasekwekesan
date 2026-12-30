import json, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server, learning, listening

class ListeningTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
        server.initialize(self.root)
        self.uid='a'*32;self.sid='b'*32
        with server.connect(self.root) as db:
            db.execute("INSERT INTO users(id,name,token_hash,role,active) VALUES(?,?,?,'member',1)",(self.uid,'Teste','hash'))
            db.execute("INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES(?,?,?,1,1,?)",
              (self.sid,json.dumps({'title':'Teste','duration':30,'category':'Exu'}),'sha',self.uid))
        self.now=1000
    def tearDown(self):self.tmp.cleanup()
    def call(self,path,data,uid=None):
        with patch('listening.time.time',return_value=self.now):
            with server.connect(self.root) as db:
                return listening.handle(db,uid or self.uid,'/api/learning/listen/'+path,data,'2026-12-28','2026-12-28',lambda a,b:(a,b))
    def start(self):return self.call('start',{'songId':self.sid})[1]['token']
    def full(self,token):
        for pos in (10,20,30):
            self.now+=10
            status,result=self.call('tick',{'token':token,'position':pos,'playing':pos<30,'ended':pos==30})
            self.assertEqual(status,200)
        return result
    def test_full_replay_badges_and_daily_xp(self):
        for i in range(10):
            token=self.start();r=self.full(token)
            self.assertTrue(r['completed']);self.assertEqual(r['songCount'],i+1)
            self.assertEqual(r['xp'],2)
            self.assertTrue(self.call('tick',{'token':token,'position':30,'ended':True})[1]['duplicate'])
        with server.connect(self.root) as db:s=learning.stats(db,self.uid)
        self.assertEqual((s['listens'],s['listenXp']),(10,20))
        self.assertTrue(next(b for b in s['badges'] if b['id']=='listen10')['earned'])
        self.assertFalse(next(b for b in s['badges'] if b['id']=='listen50')['earned'])
    def test_seek_and_foreign_session_rejected(self):
        token=self.start()
        self.assertEqual(self.call('tick',{'token':token,'position':30},'c'*32)[0],404)
        self.now+=1
        r=self.call('tick',{'token':token,'position':30,'ended':True})[1]
        self.assertFalse(r['completed']);self.assertEqual(r['coverage'],0)
    def test_invalid_duration_and_song(self):
        self.assertEqual(self.call('start',{'songId':'c'*32})[0],404)
        token=self.start()
        self.assertEqual(self.call('tick',{'token':token,'position':float('nan')})[0],400)

    def test_fast_ticks_cannot_create_time_credit(self):
        token=self.start()
        for i in range(1,301):
            self.now+=0.001
            r=self.call('tick',{'token':token,'position':i/10,'playing':True,'ended':i==300})[1]
        self.assertFalse(r['completed']);self.assertEqual(r['xp'],0)
        self.assertLess(r['coverage'],0.012)
    def test_beginning_and_end_with_seek_get_no_xp(self):
        token=self.start()
        self.now+=3
        self.call('tick',{'token':token,'position':3,'playing':True})
        self.now+=1
        self.call('tick',{'token':token,'position':27,'playing':True,'seek':True})
        self.now+=3
        r=self.call('tick',{'token':token,'position':30,'playing':False,'ended':True})[1]
        self.assertFalse(r['completed']);self.assertEqual(r['xp'],0)
        self.assertLess(r['coverage'],0.3)
    def test_parallel_sessions_do_not_accrue(self):
        first=self.start();second=self.start()
        self.now+=10
        self.assertEqual(self.call('tick',{'token':first,'position':10})[0],404)
        self.assertEqual(self.call('tick',{'token':second,'position':10})[0],200)
    def test_paused_time_cannot_count(self):
        token=self.start()
        self.call('tick',{'token':token,'position':0,'playing':False})
        self.now+=30
        r=self.call('tick',{'token':token,'position':30,'ended':True})[1]
        self.assertFalse(r['completed']);self.assertEqual(r['xp'],0)
    def test_supported_speed_is_accepted(self):
        token=self.start()
        for pos in (11,22,30):
            self.now+=pos/1.1-(0 if pos==11 else (11 if pos==22 else 22)/1.1)+0.01
            r=self.call('tick',{'token':token,'position':pos,'playing':pos<30,'ended':pos==30})[1]
        self.assertTrue(r['completed'])
