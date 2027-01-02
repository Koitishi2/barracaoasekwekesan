import unittest,sqlite3,sys,uuid
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import app_versions as v

class VersionsTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:');self.db.row_factory=sqlite3.Row
        self.db.execute('CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,active INTEGER)')
        self.db.executemany('INSERT INTO users VALUES(?,?,1)',[('a','A'),('b','B'),('c','C')])
        v.initialize(self.db)
    def tearDown(self): self.db.close()
    def data(self,code=99):
        return {'installationId':str(uuid.uuid4()),'versionCode':code,'versionName':'0.0.'+str(code)}
    def test_activity_and_devices(self):
        d=self.data();v.heartbeat(self.db,'a',d,100)
        v.heartbeat(self.db,'a',d,200)
        v.heartbeat(self.db,'a',self.data(100),200)
        v.heartbeat(self.db,'b',self.data(),1)
        s=v.usage(self.db,100,'0.0.100',8*86400+100)
        self.assertEqual((s['active7'],s['active30'],s['unknown']),(0,2,1))
        self.assertEqual(sum(x['devices'] for x in s['versions']),3)
        self.assertEqual(sum(d['outdated'] for d in s['users'][0]['devices']),1)
    def test_notice_and_validation(self):
        d=self.data();v.notify(self.db,'a',100,'0.0.100')
        self.assertIsNotNone(v.heartbeat(self.db,'a',d)['notice'])
        d.update(versionCode=100,versionName='0.0.100')
        self.assertIsNone(v.heartbeat(self.db,'a',d)['notice'])
        with self.assertRaises(ValueError):v.heartbeat(self.db,'a',{})
        with self.assertRaises(ValueError):v.notify(self.db,'missing',100,'0.0.100')
if __name__=='__main__':unittest.main()
