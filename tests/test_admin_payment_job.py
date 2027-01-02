import unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]

class AdminPaymentJobTest(unittest.TestCase):
    def test_network_job_declares_permission(self):
        manifest=(ROOT/'android/app/src/main/AndroidManifest.xml').read_text(encoding='utf8')
        alerts=(ROOT/'android/app/src/main/java/br/com/mestreoga/AdminPaymentAlerts.java').read_text(encoding='utf8')
        if '.setRequiredNetworkType(' in alerts:
            self.assertIn('android.permission.ACCESS_NETWORK_STATE',manifest)
        self.assertIn('SecurityException',alerts)

if __name__=='__main__':
    unittest.main()
