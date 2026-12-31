import json,sys,tempfile,unittest
from pathlib import Path
from datetime import datetime,timezone,timedelta
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server,contributions as c

class MonthlyRewardsTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);server.initialize(self.root)
        self.uid='a'*32
        with server.connect(self.root) as db:
            db.execute("INSERT INTO users(id,name,token_hash,role,active) VALUES(?,?,?,'member',1)",(self.uid,'Teste','hash'))
    def tearDown(self):self.tmp.cleanup()
    def paid(self,db,month,status='paid'):
        db.execute('INSERT INTO contributions(user_id,month,status,amount,updated) VALUES(?,?,?,?,1)',(self.uid,month,status,100))
    def test_48_names_and_consecutive_confirmed_months(self):
        self.assertEqual(len(c.REWARD_NAMES),48);self.assertEqual(len(set(c.REWARD_NAMES)),48)
        with server.connect(self.root) as db:
            for m in ('2025-11','2025-12','2026-01'):self.paid(db,m)
            self.paid(db,'2026-02','review')
            r=c.reward_state(db,self.uid,'2026-02')
            self.assertEqual((r['streak'],r['best']),(3,3))
            self.assertEqual(sum(x['unlocked'] for x in r['rewards']),3)
            self.paid(db,'2026-03')
            r=c.reward_state(db,self.uid,'2026-03')
            self.assertEqual((r['streak'],r['best']),(1,3))
    def test_cross_year_plan_and_paid_excluded(self):
        with server.connect(self.root) as db,patch.object(c,'current_month',return_value='2026-12'):
            self.paid(db,'2026-12')
            plan=c.reminder_plan(db,self.uid)
            self.assertEqual([p['month'] for p in plan],['2027-01'])
            self.assertEqual(plan[0]['due'],'2027-01-10')
    def test_reminders_are_idempotent_and_not_for_paid(self):
        class Fixed(datetime):
            @classmethod
            def now(cls,tz=None):return cls(2026,12,31,15,tzinfo=timezone.utc)
        with server.connect(self.root) as db,patch.object(c,'current_month',return_value='2026-12'),patch.object(c,'datetime',Fixed):
            c.refresh_reminders(db,self.uid);c.refresh_reminders(db,self.uid)
            rows=c.reminder_list(db,self.uid)
            self.assertEqual([(r['month'],r['threshold']) for r in rows],[('2027-01',10)])
            self.paid(db,'2027-01')
            self.assertEqual(c.reminder_list(db,self.uid),[])
