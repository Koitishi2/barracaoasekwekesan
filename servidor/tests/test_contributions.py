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
 def test_mobile_pix_key_payload(self):
  key=contributions.normalize_pix_key('95991200406')
  self.assertEqual(key,'+5595991200406')
  self.assertEqual(contributions.normalize_pix_key('teste@example.com'),'teste@example.com')
  payload=contributions.pix_payload({'pix_key':'95991200406','merchant':'TESTE','city':'RIO'},100)
  self.assertIn('0114+5595991200406',payload)
  self.assertEqual(payload[-4:],f'{binascii.crc_hqx(payload[:-4].encode(),0xffff):04X}')

 def test_admin_payment_notifications(self):
  _,member=self.call('/api/register',data={'name':'Aviso Teste','login':'aviso.teste','password':'senha-teste-12345'})
  self.assertEqual(self.call('/api/contributions/admin/notifications',member['token'])[0],403)
  self.assertEqual(self.call('/api/contributions/report',member['token'],{'month':'2027-01','amount':150,'receipt':{'mime':'image/png','data':'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='}})[0],200)
  code,body=self.call('/api/contributions/admin/notifications',self.admin)
  self.assertEqual(code,200)
  notice=next(n for n in body['notifications'] if n['userId']==member['id'])
  self.assertEqual(notice['amount'],150)
  self.assertEqual(self.call('/api/contributions/admin/payment',self.admin,{'id':member['id'],'month':'2027-01','status':'paid','amount':150,'paidDate':'2027-01-01'})[0],200)
  self.assertNotIn(notice['id'],[n['id'] for n in self.call('/api/contributions/admin/notifications',self.admin)[1]['notifications']])

 def test_lifecycle(self):
  self.assertEqual(self.call('/api/contributions/me')[0],401)
  status,member=self.call('/api/register',data={'name':'Pessoa Teste','login':'filho.teste','password':'senha-teste-12345'})
  self.assertEqual(status,201);token=member['token'];uid=member['id']
  self.assertEqual(self.call('/api/contributions/admin/list',token)[0],403)
  self.assertEqual(self.call('/api/contributions/admin/pix',token,{'key':'x'})[0],403)
  self.assertEqual(self.call('/api/contributions/admin/pix',self.admin,{'key':'teste@example.com','merchant':'Casa Teste','city':'Rio de Janeiro'})[0],200)
  code,state=self.call('/api/contributions/me?month=2026-12',token)
  self.assertEqual(code,200);self.assertEqual(state['payment']['status'],'pending')
  payload=state['pix']['payloads']['100'];self.assertIn('5406100.00',payload)
  self.assertEqual(payload[-4:],f'{binascii.crc_hqx(payload[:-4].encode(),0xffff):04X}')
  self.assertEqual(self.call('/api/contributions/report',token,{'month':'2026-12','amount':100})[0],200)
  self.assertEqual(self.call('/api/contributions/me?month=2026-12',token)[1]['payment']['status'],'review')
  self.assertEqual(self.call('/api/contributions/admin/payment',token,{'id':uid,'month':'2026-12','amount':100,'status':'paid'})[0],403)
  self.assertEqual(self.call('/api/contributions/admin/payment',self.admin,{'id':uid,'month':'2026-12','amount':100,'status':'paid'})[0],200)
  self.assertEqual(self.call('/api/contributions/me?month=2026-12',token)[1]['payment'],{'status':'paid','amount':100,'receipt':False})
  self.assertEqual(self.call('/api/contributions/report',token,{'month':'2026-12','amount':100})[0],409)
  self.assertEqual(self.call('/api/contributions/admin/user',self.admin,{'id':uid,'role':'filho','active':False})[0],200)
  self.assertEqual(self.call('/api/contributions/me',token)[0],401)
  self.assertEqual(self.call('/api/contributions/admin/user',self.admin,{'name':'Outra Pessoa','login':'outro.teste','password':'senha-teste-12345','role':'filho'})[0],200)
  self.assertEqual(self.call('/api/contributions/admin/user',self.admin,{'id':'admin','role':'filho','active':False})[0],400)

 def test_owner_hidden_from_secondary_admin(self):
  _,member=self.call('/api/register',data={'name':'Gestora Teste','login':'gestora.oculta','password':'senha-teste-12345'})
  self.assertEqual(self.call('/api/contributions/admin/user',self.admin,{'id':member['id'],'role':'admin','active':True})[0],200)
  code,login=self.call('/api/login',data={'login':'gestora.oculta','password':'senha-teste-12345'})
  self.assertEqual(code,200);token=login['token']
  for actor in (self.admin,token):
   self.assertNotIn('admin',[u['id'] for u in self.call('/api/users',actor)[1]['users']])
   self.assertNotIn('admin',[u['id'] for u in self.call('/api/contributions/admin/list',actor)[1]['users']])
   self.assertNotIn('admin',[u['id'] for u in self.call('/api/learning/admin',actor)[1]['people']])
  self.assertIn(member['id'],[u['id'] for u in self.call('/api/users',self.admin)[1]['users']])
  self.assertEqual(self.call('/api/learning/profile?id=admin',token)[0],404)
  self.assertEqual(self.call('/api/contributions/admin/history?id=admin&year=2026',token)[0],400)
  self.assertEqual(self.call('/api/contributions/admin/remove',token,{'id':'admin'})[0],400)
  self.assertEqual(self.call('/api/contributions/admin/user',token,{'id':'admin','role':'filho','active':False})[0],400)
  self.assertEqual(self.call('/api/users',self.admin)[0],200)

 def test_confirmed_payment_state(self):
  _,member=self.call('/api/register',data={'name':'Pagamento Teste','login':'pagamento.estado','password':'senha-teste-12345'})
  month='2026-12'
  self.assertEqual(self.call('/api/contributions/admin/payment',self.admin,{'id':member['id'],'month':month,'amount':150,'status':'paid','paidDate':'2026-12-23'})[0],200)
  status,state=self.call('/api/contributions/me?month='+month,member['token'])
  self.assertEqual(status,200)
  self.assertEqual(state['payment']['status'],'paid')
  self.assertEqual(state['payment']['paid_date'],'2026-12-23')
  self.assertEqual(state['payment']['amount'],150)
  self.assertEqual(self.call('/api/contributions/report',member['token'],{'month':month,'amount':150})[0],409)

 def test_variable_contribution(self):
  _,member=self.call('/api/register',data={'name':'Valor Teste','login':'valor.teste','password':'senha-teste-12345'})
  token=member['token'];month=contributions.current_month()
  self.call('/api/contributions/admin/pix',self.admin,{'key':'teste@example.com','merchant':'Casa Teste','city':'Rio'})
  route='/api/contributions/'
  for amount in (99,-1,100.5,True,'150'):
   self.assertEqual(self.call(route+'pix',token,{'month':month,'amount':amount})[0],400)
  code,result=self.call(route+'pix',token,{'month':month,'amount':150})
  self.assertEqual(code,200);self.assertIn('5406150.00',result['payload'])
  self.assertEqual(self.call(route+'intent',token,{'month':month,'amount':150})[0],200)
  self.assertEqual(self.call(route+'report',token,{'month':month,'amount':150})[0],200)
  self.assertEqual(self.call(route+'admin/payment',self.admin,{'id':member['id'],'month':month,'amount':150,'status':'paid'})[0],200)
  state=self.call(route+'me?month='+month,token)[1]
  self.assertIn(month,state['monthlyPaid']);self.assertEqual(state['payment']['amount'],150)

 def test_statement(self):
  _,member=self.call('/api/register',data={'name':'Extrato Teste','login':'extrato.teste','password':'senha-teste-12345'})
  uid=member['id'];token=member['token'];month='2026-12'
  tx=contributions.payment_txid(uid,month)
  def transaction(ref,value,typ='CREDIT'):
   return f'<STMTTRN><TRNTYPE>{typ}<DTPOSTED>20261220120000<TRNAMT>{value}<FITID>{ref}<MEMO>PIX {tx}</STMTTRN>'
  def body(*items,apply=False):
   return {'month':month,'ofx':'<OFX>'+''.join(items)+'</OFX>','apply':apply}
  route='/api/contributions/admin/import'
  good=transaction('test-001','100.00')
  self.assertEqual(self.call(route,token,body(good))[0],403)
  self.assertEqual(len(self.call(route,self.admin,body(transaction('bad','50.00'),transaction('debit','100.00','DEBIT')))[1]['matches']),0)
  self.assertEqual(len(self.call(route,self.admin,body(good,transaction('test-002','100.00')))[1]['matches']),0)
  self.assertEqual(len(self.call(route,self.admin,body(good))[1]['matches']),1)
  self.assertEqual(self.call('/api/contributions/me?month='+month,token)[1]['payment']['status'],'pending')
  self.assertEqual(len(self.call(route,self.admin,body(good,apply=True))[1]['matches']),1)
  state=self.call('/api/contributions/me?month='+month,token)[1]
  self.assertEqual(state['payment']['status'],'paid')
  self.assertEqual(state['confirmationSource'],'statement')
  self.assertEqual(len(self.call(route,self.admin,body(good,apply=True))[1]['matches']),0)

 def test_individual_deadlines(self):
  _,a=self.call('/api/register',data={'name':'Prazo A','login':'prazo.a','password':'senha-teste-12345'})
  _,b=self.call('/api/register',data={'name':'Prazo B','login':'prazo.b','password':'senha-teste-12345'})
  month='2026-12';route='/api/contributions/admin/person-deadline'
  data={'id':a['id'],'month':month,'due':'2026-12-25','mode':'pending'}
  self.assertEqual(self.call(route,a['token'],data)[0],403)
  self.assertEqual(self.call(route,self.admin,dict(data,due='2027-01-01'))[0],400)
  self.assertEqual(self.call(route,self.admin,data)[0],200)
  da=self.call('/api/contributions/me?month='+month,a['token'])[1]['deadline']
  db=self.call('/api/contributions/me?month='+month,b['token'])[1]['deadline']
  self.assertEqual(da['due'],'2026-12-25');self.assertFalse(da['overdue'])
  self.assertEqual(db['mode'],'auto')
  self.assertEqual(self.call(route,self.admin,dict(data,mode='overdue'))[0],200)
  self.assertTrue(self.call('/api/contributions/me?month='+month,a['token'])[1]['deadline']['overdue'])
  history=self.call('/api/contributions/admin/history?id='+a['id']+'&year=2026',self.admin)[1]
  self.assertTrue(history['deadlines'][month]['overdue'])



 def test_update_committed_before_response(self):
  from types import SimpleNamespace
  _,member=self.call('/api/register',data={'name':'Teste transação','login':'teste.transacao','password':'senha-teste-12345'})
  uid=member['id'];payload=json.dumps({'id':uid,'role':'filho','active':False}).encode()
  case=self
  class Request:
   server=SimpleNamespace(root=case.root)
   path='/api/contributions/admin/user'
   def require(self):return {'id':'admin','role':'admin','name':'Administrador'}
   def length(self,maximum):return len(payload)
   def read_exact(self,n):return payload
   def reply(self,status,body):
    with server.connect(case.root) as db:
     active=db.execute('SELECT active FROM users WHERE id=?',(uid,)).fetchone()['active']
    case.assertEqual(active,0)
    return status,body
  self.assertEqual(contributions.handle(Request(),'POST',Request.path,server.connect,server.digest)[0],200)

if __name__=='__main__':unittest.main()
