import os, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server, recovery

class Handler:
    def __init__(self, root, user=None):
        self.server=type("Server",(),{"root":root})()
        self.client_address=("127.0.0.1",1234);self.headers={};self.actor=user
    def user(self): return self.actor
    def reply(self,status,data): return status,data

class RecoveryTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);server.initialize(self.root)
        self.uid="a"*32;self.admin="b"*32
        with server.connect(self.root) as db:
            for uid,role in [(self.uid,"member"),(self.admin,"admin")]:
                salt=b"1234567890123456"
                import hashlib
                pw=hashlib.pbkdf2_hmac("sha256",b"old-password-123",salt,210000).hex()
                db.execute("INSERT INTO users(id,name,token_hash,role,active,login,password_salt,password_hash) VALUES(?,?,?,?,1,?,?,?)",
                    (uid,role,uid,role,role,salt.hex(),pw))
        self.h=Handler(self.root,{"id":self.uid,"role":"member"})
    def tearDown(self): self.tmp.cleanup()
    @patch.object(recovery,"configured",return_value=True)
    @patch.object(recovery,"provider")
    def test_link_reset(self,provider,configured):
        provider.side_effect=lambda endpoint,fields: {"sid":"VE"+"1"*32} if endpoint=="Verifications" else {"status":"approved" if fields["Code"]=="123456" else "pending"}
        start=recovery.start(self.h,{"phone":"(11) 99999-1234","password":"old-password-123"},server.connect,"link")[1]
        with self.assertRaises(ValueError):
            recovery.finish(self.h,{"challenge":start["challenge"],"code":"000000"},server.connect,"link")
        recovery.finish(self.h,{"challenge":start["challenge"],"code":"123456"},server.connect,"link")
        with server.connect(self.root) as db: db.execute("DELETE FROM recovery_limits")
        anonymous=Handler(self.root)
        reset=recovery.start(anonymous,{"login":"member","phone":"11999991234"},server.connect,"reset")[1]
        recovery.finish(anonymous,{"challenge":reset["challenge"],"code":"123456","password":"new-password-123"},server.connect,"reset")
        with self.assertRaises(ValueError):
            recovery.finish(anonymous,{"challenge":reset["challenge"],"code":"123456","password":"new-password-456"},server.connect,"reset")
    @patch.dict(os.environ,{"TEXTBEE_API_KEY":"test-key"},clear=True)
    @patch.object(recovery,"textbee_send")
    def test_textbee_link_and_reset(self,send):
        start=recovery.start(self.h,{"phone":"11999991234","password":"old-password-123"},server.connect,"link")[1]
        phone,code=send.call_args.args
        self.assertEqual(phone,"+5511999991234")
        with self.assertRaises(ValueError):
            recovery.finish(self.h,{"challenge":start["challenge"],"code":"invalid"},server.connect,"link")
        recovery.finish(self.h,{"challenge":start["challenge"],"code":code},server.connect,"link")
        with server.connect(self.root) as db: db.execute("DELETE FROM recovery_limits")
        h=Handler(self.root)
        reset=recovery.start(h,{"login":"member","phone":"11999991234"},server.connect,"reset")[1]
        code=send.call_args.args[1]
        recovery.finish(h,{"challenge":reset["challenge"],"code":code,"password":"new-password-123"},server.connect,"reset")
        with self.assertRaises(ValueError):
            recovery.finish(h,{"challenge":reset["challenge"],"code":code,"password":"new-password-123"},server.connect,"reset")
    def test_unprivileged_reset_denied(self):
        self.assertEqual(recovery.admin_reset(self.h,{"id":self.uid,"password":"new-password-123"},server.connect)[0],403)
    def test_link_requires_password(self):
        with self.assertRaises(ValueError):
            recovery.start(self.h,{"phone":"11999991234","password":"wrong"},server.connect,"link")
    def test_phone_validation(self):
        self.assertEqual(recovery.phone_number("+55 (11) 99999-1234"),"+5511999991234")
        with self.assertRaises(ValueError): recovery.phone_number("1234")
    def test_admin_reset(self):
        h=Handler(self.root,{"id":self.admin,"role":"admin"})
        self.assertEqual(recovery.admin_reset(h,{"id":self.uid,"password":"new-password-123"},server.connect)[0],200)

if __name__=="__main__": unittest.main()
