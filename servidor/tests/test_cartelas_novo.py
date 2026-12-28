import base64, json, sys, tempfile, threading, time, unittest, urllib.request, urllib.error
from pathlib import Path
sys.path.insert(0,str(Path.home()/'Downloads/barracaoasekwekesan/servidor'))
import server, contributions

class Cartelas(unittest.TestCase):
 def test_fluxo(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp);server.initialize(root);server.bootstrap(root,'a'*40,'admin','senha-administrativa-123')
   http=server.Server(('127.0.0.1',0),root)
   thread=threading.Thread(target=http.serve_forever,daemon=True);thread.start()
   def call(path,token='',data=None):
    req=urllib.request.Request('http://127.0.0.1:'+str(http.server_port)+path,
      data=None if data is None else json.dumps(data).encode(),
      headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
    try:res=urllib.request.urlopen(req,timeout=10)
    except urllib.error.HTTPError as e:res=e
    with res:return res.status,json.loads(res.read())
   try:
    admin='a'*40
    code,u=call('/api/register',data={'name':'Filho','login':'filho.teste','password':'senha-teste-12345'})
    self.assertEqual(code,201);token=u['token'];uid=u['id']
    self.assertEqual(call('/api/contributions/admin/deadline',token,{'day':5})[0],403)
    self.assertEqual(call('/api/contributions/admin/deadline',admin,{'day':15})[0],200)
    self.assertEqual(call('/api/contributions/admin/deadline',admin,{'day':31})[0],400)
    self.assertTrue(call('/api/contributions/me',token)[1]['deadline']['due'].endswith('-15'))
    payload={'month':'2026-12','amount':100,'receipt':{'mime':'application/pdf','data':base64.b64encode(b'%PDF-test').decode()}}
    self.assertEqual(call('/api/contributions/report',token,payload)[0],200)
    self.assertEqual(call('/api/contributions/admin/receipt?id='+uid+'&month=2026-12',token)[0],403)
    self.assertEqual(call('/api/contributions/admin/receipt?id='+uid+'&month=2026-12',admin)[1]['mime'],'application/pdf')
    self.assertEqual(call('/api/contributions/me?month=2026-12',token)[1]['payment']['status'],'review')
    self.assertEqual(call('/api/contributions/admin/payment',admin,{'id':uid,'month':'2026-12','amount':100,'status':'paid'})[0],200)
    self.assertEqual(call('/api/contributions/report',token,dict(payload,receipt={'mime':'image/png','data':'YWJj'}))[0],409)
    self.assertEqual(call('/api/contributions/admin/remove',token,{'id':uid})[0],403)
    self.assertEqual(call('/api/contributions/admin/remove',admin,{'id':uid})[0],200)
    self.assertEqual(call('/api/contributions/me',token)[0],401)
    with server.connect(root) as db:
     db.execute("INSERT INTO users(id,name,token_hash,role,active,created_at) VALUES('temp','Temporário','temp-hash','member',1,?)",(int(time.time())-86401,))
     contributions.expire_temporary(db)
     self.assertEqual(db.execute("SELECT active FROM users WHERE id='temp'").fetchone()[0],0)
   finally:
    http.shutdown();http.server_close();thread.join()

if __name__=='__main__':unittest.main()
