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

    def test_update_uses_external_browser_without_install_permission(self):
        source = (ROOT / 'android/app/src/main/java/br/com/mestreoga/UpdateManager.java').read_text(encoding='utf8')
        self.assertIn('Intent.ACTION_VIEW', source)
        self.assertIn('https://cantos.umaamigaarquiteta.cloud/updates/', source)
        self.assertNotIn('PackageInstaller', source)
        self.assertNotIn('github.com', source)
        manifest = (ROOT / 'android/app/src/main/AndroidManifest.xml').read_text(encoding='utf8')
        self.assertNotIn('REQUEST_INSTALL_PACKAGES', manifest)
        self.assertNotIn('InstallResultActivity', manifest)

if __name__ == '__main__':
    unittest.main()
