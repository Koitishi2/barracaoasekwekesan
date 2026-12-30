import sys, sqlite3, json, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'servidor'))
import learning

class PlaylistTests(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:');self.db.row_factory=sqlite3.Row
  self.db.executescript("CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE songs(id TEXT PRIMARY KEY, metadata TEXT, active INTEGER, updated INTEGER DEFAULT 0);")
  self.db.executemany("INSERT INTO users VALUES(?)",[('a',),('b',)])
  self.db.executemany("INSERT INTO songs(id,metadata,active) VALUES(?,?,?)",[(x,json.dumps({'title':x}),active) for x,active in [('one',1),('two',1),('off',0)]])
  learning.initialize(self.db)
 def call(self,uid,method,body=None,path='/api/learning/playlist'):
  class H:
   def __init__(self):self.server=type('Server',(),{'root':''})();self.body=json.dumps(body).encode()
   def require(self):return {'id':uid,'role':'child'}
   def length(self,n):return len(self.body)
   def read_exact(self,n):return self.body
   def reply(self,status,data):return status,data
  return learning.handle(H(),method,path,lambda root:self.db)
 def test_order_and_isolation(self):
  self.assertEqual(self.call('a','POST',{'ids':['two','one']})[0],200)
  self.assertEqual([s['id'] for s in self.call('a','GET')[1]['songs']],['two','one'])
  self.assertEqual(self.call('b','GET')[1]['songs'],[])
 def test_named_private(self):
  path='/api/learning/playlists'
  status,r=self.call('a','POST',{'name':'Estudo','ids':['two','one']},path)
  self.assertEqual(status,200)
  self.assertEqual(self.call('b','GET',path=path)[1]['playlists'],[])
  self.assertEqual(self.call('b','POST',{'id':r['id'],'action':'delete'},path)[0],404)
  self.assertEqual(self.call('a','GET',path=path)[1]['playlists'][0]['name'],'Estudo')
  self.assertEqual(self.call('a','POST',{'id':r['id'],'action':'delete'},path)[0],200)
 def test_invalid(self):
  for ids in [['off'],['missing'],['one','one'],[42]]:
   self.assertEqual(self.call('a','POST',{'ids':ids})[0],400)
 def test_removed_song(self):
  self.call('a','POST',{'ids':['one','two']})
  self.db.execute("UPDATE songs SET active=0 WHERE id='one'")
  self.assertEqual([s['id'] for s in self.call('a','GET')[1]['songs']],['two'])

if __name__=='__main__':unittest.main()
