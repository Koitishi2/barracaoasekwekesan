import os
from pathlib import Path
import shutil
import ssl
import subprocess
import sys
import tempfile
import threading
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server

@unittest.skipUnless(shutil.which("openssl") and shutil.which("ffmpeg"),"openssl e ffmpeg necessários")
class SmokeHTTPSTest(unittest.TestCase):
    def test_https_upload_and_cleanup(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);cert=root/"cert.pem";key=root/"key.pem"
            subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1",
                            "-keyout",str(key),"-out",str(cert),"-subj","/CN=localhost",
                            "-addext","subjectAltName=IP:127.0.0.1"],check=True,
                           stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            data=root/"data";server.initialize(data);token="test-only-"+"x"*40;server.bootstrap(data,token)
            env_file=root/"service.env";env_file.write_text("ASE_ADMIN_TOKEN="+token+"\n")
            http=server.Server(("127.0.0.1",0),data)
            ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key)
            http.socket=ctx.wrap_socket(http.socket,server_side=True)
            thread=threading.Thread(target=http.serve_forever,daemon=True);thread.start()
            try:
                url="https://127.0.0.1:"+str(http.server_port)
                script=Path(__file__).resolve().parents[1]/"deploy/smoke_test.py"
                env={**os.environ,"SSL_CERT_FILE":str(cert),"NO_PROXY":"127.0.0.1","no_proxy":"127.0.0.1"}
                run=subprocess.run([sys.executable,str(script),"--url",url,"--env",str(env_file)],
                                   env=env,text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=45)
                self.assertEqual(run.returncode,0,run.stdout+run.stderr)
                self.assertNotIn(token,run.stdout+run.stderr)
                with server.connect(data) as db:
                    self.assertEqual(db.execute("SELECT count(*) FROM songs WHERE active=1").fetchone()[0],0)
                    self.assertEqual(db.execute("SELECT count(*) FROM users WHERE role='member' AND active=1").fetchone()[0],0)
            finally:
                http.shutdown();http.server_close();thread.join()

if __name__=="__main__":unittest.main()
