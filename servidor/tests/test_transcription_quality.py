import sys,unittest
sys.path.insert(0,'servidor')
from transcription_quality import align_transcript
class QualityTests(unittest.TestCase):
 def test_wrong_word_offsets_do_not_shift_following_words(self):
  r=align_transcript(['Exu chegou agora'],3,[dict(word='Exu',start=.2,end=.5),dict(word='show',start=.6,end=1),dict(word='chegou',start=1.1,end=1.6),dict(word='agora',start=2,end=2.5)])
  self.assertEqual(r[0]['words'][1]['start'],1.1)
 def test_unrelated_offsets_are_not_used(self):
  r=align_transcript(['Exu chegou'],4,[dict(word='show',start=1,end=2)])
  self.assertEqual(r[0]['timing'],'estimated-verse');self.assertFalse(r[0]['words']);self.assertEqual(r[0]['end'],4)
 def test_invalid_offsets_are_rejected(self):
  r=align_transcript(['Exu'],2,[dict(word='Exu',start=5,end=6)])
  self.assertEqual(r[0]['timing'],'estimated-verse')
if __name__=='__main__':unittest.main()
