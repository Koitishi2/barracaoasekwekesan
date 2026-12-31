import unittest
from tools.audit_karaoke import inspect
from servidor.transcription_quality import timing_mode

class KaraokeAuditTests(unittest.TestCase):
    def test_detects_estimates_and_drift(self):
        song={"duration":20,"rows":[{"start":1,"end":3,"text":"Exu","timing":"estimated-verse",
              "words":[{"word":"Exu","start":1,"end":2}]}]}
        result=inspect(song,[{"words":[{"word":"Exu","start":5,"end":6}]}])
        self.assertEqual(result["issues"]["estimated_rows"],1)
        self.assertEqual(result["asr_comparison"]["over_two_seconds"],1)

    def test_invalid_timeline(self):
        result=inspect({"duration":5,"rows":[{"start":4,"end":7,"text":""}]})
        self.assertEqual(result["issues"]["invalid_row"],1)
        self.assertEqual(result["issues"]["empty_text"],1)

    def test_estimated_offsets_never_reported_as_exact(self):
        self.assertEqual(timing_mode([{"timing":"asr-anchored-estimate","words":[{}]}]),"word-aligned-estimate")
        self.assertEqual(timing_mode([{"timing":"word","words":[{}]}]),"word")
        self.assertEqual(timing_mode([{"timing":"estimated-verse","words":[]}]),"estimated-verse")

if __name__=="__main__":
    unittest.main()
