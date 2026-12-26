import binascii, json, sys, tempfile, threading, unittest, urllib.request, urllib.error
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server, contributions

class ContributionsTest(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.tmp=tempfile.TemporaryDirectory();cls.root=Path(cls.tmp.name)
  server.initialize(cls.root);server.bootstrap(cls.root,'a'*40,'admin','senha-administrativa-123')
  cls.http=server.Server(('127.0.0.1',0),cls.root)
  cls.thread=threading.Thread(target=cls.http.serve_forever,daemon=True);cls.thread.start()
  cls.base='http://127.0.0.1:'+str(cls.http.server_port);cls.admin='a'*40
 @classmethod
 def tearDownClass(cls):
  cls.http.shutdown();cls.http.server_close();cls.thread.join();cls.tmp.cleanup()
 def call(self,path,token='',data=None):
  headers={'Authorization':'Bearer '+token} if token else {}
  if data is not None:headers['Content-Type']='application/json'
  req=urllib.request.Request(self.base+path,data=None if data is None else json.dumps(data).encode(),headers=headers)
  try:r=urllib.request.urlopen(req,timeout=10)
  except urllib.error.HTTPError as e:r=e
  with r:return r.status,json.loads(r.read())
 def test_lifecycle(self):
  self.assertEqual(self.call('/api/contributions/me')[0],401)
  status,member=self.call('/api/register',data={'name':'Pessoa Teste','login':'filho.teste','password':'senha-teste-12345'})
  self.assertEqual(status,201);token=member['token'];uid=member['id']
  self.assertEqual(self.call('/api/contributions/admin/list',token)[0],403)
  self.assertEqual(self.call('/api/contributions/admin/pix',token,{'key':'x'})[0],403)
  self.assertEqual(self.call('/api/contributions/admin/pix',self.admin,{'key':'teste@example.com','merchant':'Casa Teste','city':'Rio de Janeiro'})[0],200)
  code,state=self.call('/api/contributions/me?month=2026-12',token)
  self.assertEqual(code,200);self.assertEqual(state['payment']['status'],'pending')
  payload=state['pix']['payloads']['50'];self.assertIn('540550.00',payload)
  self.assertEqual(payload[-4:],f'{binascii.crc_hqx(payload[:-4].encode(),0xffff):04X}')
  self.assertEqual(self.call('/api/contributions/report',token,{'month':'2026-12','amount':50})[0],200)
  self.assertEqual(self.call('/api/contributions/me?month=2026-12',token)[1]['payment']['status'],'review')
  self.assertEqual(self.call('/api/contributions/admin/payment',token,{'id':uid,'month':'2026-12','amount':50,'status':'paid'})[0],403)
  self.assertEqual(self.call('/api/contributions/admin/payment',self.admin,{'id':uid,'month':'2026-12','amount':50,'status':'paid'})[0],200)
  self.assertEqual(self.call('/api/contributions/me?month=2026-12',token)[1]['payment'],{'status':'paid','amount':50})
  self.assertEqual(self.call('/api/contributions/report',token,{'month':'2026-12','amount':100})[0],409)
  self.assertEqual(self.call('/api/contributions/admin/user',self.admin,{'id':uid,'role':'filho','active':False})[0],200)
  self.assertEqual(self.call('/api/contributions/me',token)[0],401)
  self.assertEqual(self.call('/api/contributions/admin/user',self.admin,{'name':'Outra Pessoa','login':'outro.teste','password':'senha-teste-12345','role':'filho'})[0],200)
  self.assertEqual(self.call('/api/contributions/admin/user',self.admin,{'id':'admin','role':'filho','active':False})[0],400)

if __name__=='__main__':unittest.main()
