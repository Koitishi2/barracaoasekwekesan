import sys,unittest
from pathlib import Path
sys.path[:0]=[str(Path('servidor').resolve()),str(Path('tools').resolve())]
import repair_karaoke_verified as r
class RepairTests(unittest.TestCase):
 def test_exact_audio_repair(self):
  rows=[{'start':0,'end':2,'text':'Exu chegou','timing':'needs-review','words':[]}]
  words=[{'word':'Exu','start':.4,'end':.8},{'word':'chegou','start':.9,'end':1.5}]
  fixed,n,left=r.repair(rows,words,3)
  self.assertEqual((n,left),(1,0));self.assertEqual(fixed[0]['start'],.4)
  self.assertEqual(rows[0]['words'],[])
 def test_ambiguous_repetition_is_not_approved(self):
  rows=[{'start':1,'end':2,'text':'Exu','timing':'needs-review','words':[]}]
  words=[{'word':'Exu','start':.2,'end':.5},{'word':'Exu','start':1.8,'end':2.1}]
  _,n,left=r.repair(rows,words,3)
  self.assertEqual((n,left),(0,1))
 def test_wrong_lyrics_not_approved(self):
  rows=[{'start':0,'end':1,'text':'Exu chegou','timing':'needs-review','words':[]}]
  _,n,left=r.repair(rows,[{'word':'Outro','start':0,'end':1}],3)
  self.assertEqual((n,left),(0,1))
if __name__=='__main__':unittest.main()
