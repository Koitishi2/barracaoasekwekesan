import json, sys, tempfile, threading, unittest, urllib.request, urllib.error, time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server, learning

class PreceitosTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=Path(self.tmp.name)
        server.initialize(self.root)
        self.admin='a'*40
        server.bootstrap(self.root,self.admin,'admin','senha-admin-de-teste-123')
        self.http=server.Server(('127.0.0.1',0),self.root)
        self.thread=threading.Thread(target=self.http.serve_forever,daemon=True);self.thread.start()
    def tearDown(self):
        self.http.shutdown();self.http.server_close();self.thread.join();self.tmp.cleanup()
    def call(self,path,data=None,token=None):
        headers={}
        if token:headers['Authorization']='Bearer '+token
        req=urllib.request.Request('http://127.0.0.1:'+str(self.http.server_port)+path,
            data=json.dumps(data).encode() if data is not None else None,headers=headers)
        try:r=urllib.request.urlopen(req,timeout=10)
        except urllib.error.HTTPError as e:r=e
        with r:return r.status,json.loads(r.read())
    def test_reading_and_badges(self):
        base='/api/learning/preceitos'
        self.assertEqual(self.call(base)[0],401)
        self.assertEqual(self.call(base,token=self.admin)[1]['read'],[])
        self.assertEqual(self.call(base+'/start',{'chapter':'invalid'},self.admin)[0],400)
        for chapter in learning.PRECEITOS:
            code,s=self.call(base+'/start',{'chapter':chapter},self.admin)
            self.assertEqual(code,200)
            payload={'chapter':chapter,'token':s['token']}
            self.assertEqual(self.call(base+'/complete',payload,self.admin)[0],409)
            with server.connect(self.root) as db:
                db.execute('UPDATE preceito_sessions SET started=? WHERE token=?',(int(time.time())-15,s['token']))
            code,r=self.call(base+'/complete',payload,self.admin)
            self.assertEqual(code,200);self.assertEqual(r['xpAwarded'],5)
            self.assertEqual(self.call(base+'/complete',payload,self.admin)[1]['xpAwarded'],0)
        _,r=self.call(base,token=self.admin)
        self.assertEqual(len(r['read']),10)
        self.assertEqual(r['stats']['xp'],50)
        self.assertTrue(next(b for b in r['stats']['badges'] if b['id']=='preceitos-10')['earned'])
        self.assertEqual(self.call('/api/learning/home',token=self.admin)[1]['stats']['preceitosRead'],10)
if __name__=='__main__':unittest.main()
