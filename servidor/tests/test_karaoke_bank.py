import hashlib
import json
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import karaoke_bank
import server


class KaraokeBankTest(unittest.TestCase):
    def test_inventory_proposals_and_review(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            server.initialize(root)
            wav=b"original"; sha=hashlib.sha256(wav).hexdigest()
            (root/"audio"/(sha+".wav")).write_bytes(wav)
            (root/"audio"/(sha+".m4a")).write_bytes(b"stream")
            row={"start":1,"end":2,"text":"Teste","words":[{"word":"Teste","start":1,"end":2}],"timing":"word"}
            meta={"duration":3,"rows":[row]}
            with server.connect(root) as db:
                db.execute("INSERT INTO users(id,name,token_hash,role,active) VALUES('a','A','h','admin',1)")
                db.execute("INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES('s',?,?,1,1,'a')",(json.dumps(meta),sha))
                self.assertTrue(karaoke_bank.register(db,root,sha))
                self.assertTrue(karaoke_bank.verify(db,root)[0]["valid"])
                proposal=karaoke_bank.submit(db,{"songId":"s","revision":1,"sha256":sha,"model":"ctc","rows":[row],"scores":[.8]},server.validate_rows)
                self.assertFalse(proposal["calibration"]["calibrated"])
                result=karaoke_bank.review(db,proposal["id"],{"0":True},"a",server.validate_rows)
                self.assertEqual(result["accepted"],1)
                self.assertEqual(result["calibration"]["samples"],1)
                self.assertEqual(db.execute("SELECT revision FROM songs").fetchone()[0],2)
                with self.assertRaises(ValueError):
                    karaoke_bank.review(db,proposal["id"],{"0":True},"a",server.validate_rows)
                (root/"audio"/(sha+".m4a")).write_bytes(b"changed")
                self.assertFalse(karaoke_bank.verify(db,root)[0]["valid"])


if __name__=="__main__":
    unittest.main()
