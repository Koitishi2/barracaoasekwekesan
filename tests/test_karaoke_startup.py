import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "servidor"))
import server


class KaraokeStartupTest(unittest.TestCase):
    def test_startup_preserves_published_karaoke(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            server.initialize(root)
            metadata = json.dumps({"text": "Texto aprovado", "rows": [
                {"text": "Verso aprovado", "start": 1.25, "end": 3.5,
                 "words": [{"word": "Verso", "start": 1.25, "end": 1.8}]}
            ]}, ensure_ascii=False)
            with server.connect(root) as db:
                db.execute("INSERT INTO users(id,name,token_hash,role,active) VALUES ('u','U','hash','admin',1)")
                db.execute("INSERT INTO songs(id,metadata,sha256,revision,updated,owner) VALUES ('s',?,'audio',7,1,'u')", (metadata,))
            server.initialize(root)
            with server.connect(root) as db:
                row = db.execute("SELECT metadata,sha256,revision FROM songs WHERE id='s'").fetchone()
                self.assertEqual(tuple(row), (metadata, "audio", 7))


if __name__ == "__main__":
    unittest.main()
