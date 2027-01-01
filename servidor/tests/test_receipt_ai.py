import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from contributions import validate_ai_receipt

class ReceiptValidationTest(unittest.TestCase):
    def setUp(self):
        self.doc=dict(beneficiary='Decio de Albuquerque',amount=100,date='2020-01-10',
                      status='completed',endToEndId='E12345678202001101200ABCDEFGHIJK')
    def test_matching(self):
        self.assertTrue(validate_ai_receipt(self.doc,'2020-01',100)['suggested'])
    def test_mismatches(self):
        for key,value in [('beneficiary','Outra pessoa'),('amount',101),('date','2020-02-10'),
                          ('status','pending'),('endToEndId',None),('date','not-a-date')]:
            with self.subTest(key=key):
                self.assertFalse(validate_ai_receipt(dict(self.doc,**{key:value}),'2020-01',100)['suggested'])
    def test_future(self):
        self.assertFalse(validate_ai_receipt(dict(self.doc,date='2099-01-10'),'2099-01',100)['suggested'])
if __name__=='__main__':unittest.main()
