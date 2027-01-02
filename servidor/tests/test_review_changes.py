import unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from server import karaoke_changed

class ReviewChangeTests(unittest.TestCase):
    def test_unchanged_review_survives_metadata_edit(self):
        a={'title':'A','rows':[{'text':'Exu','start':0,'end':1}]}
        b={'title':'B','rows':[{'text':'Exu','start':0,'end':1}]}
        self.assertFalse(karaoke_changed(a,b))
        self.assertFalse(karaoke_changed(a,b,'abc','abc'))
    def test_timing_text_or_audio_change_requires_review(self):
        a={'rows':[{'text':'Exu','start':0,'end':1}]}
        self.assertTrue(karaoke_changed(a,{'rows':[{'text':'Exu','start':0,'end':2}]}))
        self.assertTrue(karaoke_changed(a,{'rows':[{'text':'Outro','start':0,'end':1}]}))
        self.assertTrue(karaoke_changed(a,a,'abc','def'))
if __name__=='__main__': unittest.main()
