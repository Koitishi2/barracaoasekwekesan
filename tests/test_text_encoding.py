import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class TextEncodingTest(unittest.TestCase):
    def test_update_and_payment_text(self):
        paths = [
            'android/app/src/main/java/br/com/mestreoga/AdminPaymentAlerts.java',
            'android/app/src/main/java/br/com/mestreoga/UpdateManager.java',
            'android/app/src/main/assets/update-notice.js',
            'servidor/web/mobile/update-notice.js',
        ]
        for path in paths:
            with self.subTest(path=path):
                text = (ROOT / path).read_text(encoding='utf8')
                for broken in (chr(0xfffd), chr(0xc3)+chr(0xa7), chr(0xc3)+chr(0xa3)):
                    self.assertNotIn(broken, text)

if __name__ == '__main__':
    unittest.main()
