import sys, tempfile, unittest, hashlib, json, os, secrets
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"servidor"))
import server, recovery

class SecurityTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory()
  self.root=Path(self.tmp.name)
  server.initialize(self.root)
  server.bootstrap(self.root,"test-token-abcdefghijklmnopqrstuvwxyz123456","admin","synthetic-admin-password")
  self.uid="a"*32
  salt=secrets.token_bytes(16)
  with server.connect(self.root) as db:
   db.execute("INSERT INTO users(id,name,token_hash,role,active,login,password_salt,password_hash) VALUES(?,?,?,'member',1,?,?,?)",
    (self.uid,"Teste",server.digest("member-token"),"teste",salt.hex(),hashlib.pbkdf2_hmac("sha256",b"old-password",salt,210000).hex()))
 def tearDown(self):self.tmp.cleanup()
 def handler(self,uid="admin",role="admin"):
  root=self.root
  class H:
   server=type("S",(),{"root":root})()
   def user(self):return {"id":uid,"role":role} if uid else None
   def require(self,admin=False):
    return self.user() if uid and (not admin or role=="admin") else None
   def reply(self,status,data):return status,data
  return H()
 def test_admin_reset(self):
  self.assertEqual(recovery.admin_reset(self.handler(),{"id":self.uid,"password":"new-password"},server.connect)[0],200)
  with server.connect(self.root) as db:
   row=db.execute("SELECT password_salt,password_hash FROM users WHERE id=?",(self.uid,)).fetchone()
   self.assertEqual(hashlib.pbkdf2_hmac("sha256",b"new-password",bytes.fromhex(row[0]),210000).hex(),row[1])
   self.assertEqual(db.execute("SELECT count(*) FROM contribution_audit WHERE action='password_reset'").fetchone()[0],1)
 def test_protected_and_member(self):
  self.assertEqual(recovery.admin_reset(self.handler(self.uid,"member"),{"id":self.uid,"password":"new-password"},server.connect)[0],403)
  with self.assertRaises(ValueError):recovery.admin_reset(self.handler(),{"id":"admin","password":"new-password"},server.connect)
  with self.assertRaises(ValueError):recovery.admin_reset(self.handler(self.uid,"admin"),{"id":self.uid,"password":"new-password"},server.connect)
 def test_self_change(self):
  h=self.handler(self.uid,"member")
  with self.assertRaises(ValueError):recovery.change_password(h,{"current":"wrong","password":"new-password"},server.connect)
  self.assertEqual(recovery.change_password(h,{"current":"old-password","password":"new-password"},server.connect)[0],200)
 def test_sms_no_key(self):
  with patch.dict(os.environ,{},clear=True):
   status,data=recovery.sms_status(self.handler())
   self.assertEqual(status,200);self.assertFalse(data["configured"]);self.assertEqual(data["delivery"],"not_tested")
 def test_sms_test_requires_confirmation_and_limits(self):
  with patch.dict(os.environ,{"TEXTBEE_API_KEY":"test"},clear=True),patch.object(recovery,"textbee_send") as send:
   h=self.handler()
   with self.assertRaises(ValueError):recovery.test_sms(h,{"phone":"21999999999"},server.connect)
   self.assertEqual(recovery.test_sms(h,{"phone":"21999999999","confirm":True},server.connect)[0],200)
   with self.assertRaises(ValueError):recovery.test_sms(h,{"phone":"21999999999","confirm":True},server.connect)
   self.assertEqual(send.call_count,1)
 def test_sms_device_health(self):
  from datetime import datetime,timezone
  payload={"data":[{"name":"Telefone","enabled":True,"isDefault":True,"lastHeartbeat":datetime.now(timezone.utc).isoformat(),"heartbeatIntervalMinutes":30}]}
  class Response:
   def __enter__(self):return self
   def __exit__(self,*args):pass
   def read(self):return json.dumps(payload).encode()
  with patch.dict(os.environ,{"TEXTBEE_API_KEY":"test"},clear=True),patch.object(recovery,"urlopen",return_value=Response()):
   status,data=recovery.sms_status(self.handler())
   self.assertEqual(data["api"],"online");self.assertTrue(data["devices"][0]["recent"])
if __name__=="__main__":unittest.main()

