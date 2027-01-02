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

    def test_android_app_label(self):
        import xml.etree.ElementTree as ET
        root = ET.parse(ROOT / 'android/app/src/main/AndroidManifest.xml').getroot()
        label = root.find('application').get('{http://schemas.android.com/apk/res/android}label')
        self.assertEqual(label, 'As\u00e9 Kwe Kesan')

    def test_update_downloads_and_verifies_inside_app(self):
        source = (ROOT / 'android/app/src/main/java/br/com/mestreoga/UpdateManager.java').read_text(encoding='utf8')
        self.assertIn('HttpURLConnection', source)
        self.assertIn('MessageDigest.getInstance("SHA-256")', source)
        self.assertIn('GET_SIGNING_CERTIFICATES', source)
        self.assertIn('Uri.parse("content://', source)
        self.assertNotIn('Uri.parse(url)', source)
        manifest = (ROOT / 'android/app/src/main/AndroidManifest.xml').read_text(encoding='utf8')
        self.assertIn('REQUEST_INSTALL_PACKAGES', manifest)
        self.assertIn('UpdateFileProvider', manifest)
        self.assertNotIn('android:exported="true" android:grantUriPermissions', manifest)


if __name__ == '__main__':
    unittest.main()
