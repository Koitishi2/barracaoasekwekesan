import json, sys, tempfile, threading, unittest, urllib.request, urllib.error
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server

class LoginIsolationTest(unittest.TestCase):
    def test_failed_account_does_not_lock_other_accounts(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder); server.initialize(root)
            server.bootstrap(root,"a"*40,"admin","senha-admin-de-teste-123")
            http=server.Server(("127.0.0.1",0),root)
            thread=threading.Thread(target=http.serve_forever,daemon=True);thread.start()
            with server.AUTH_LOCK: server.AUTH_ATTEMPTS.clear()
            def login(name,password):
                req=urllib.request.Request(f"http://127.0.0.1:{http.server_port}/api/login",
                    data=json.dumps({"login":name,"password":password}).encode(),
                    headers={"Content-Type":"application/json"})
                try: response=urllib.request.urlopen(req,timeout=10)
                except urllib.error.HTTPError as error: response=error
                with response: return response.status
            try:
                for _ in range(8): self.assertEqual(login("outro","senha-incorreta-123"),401)
                self.assertEqual(login("outro","senha-incorreta-123"),429)
                self.assertEqual(login("admin","senha-admin-de-teste-123"),200)
            finally:
                http.shutdown();http.server_close();thread.join()
                with server.AUTH_LOCK: server.AUTH_ATTEMPTS.clear()
