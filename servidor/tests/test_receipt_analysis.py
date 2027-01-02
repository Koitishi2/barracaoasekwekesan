import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from contributions import parse_receipt_text

class ReceiptAnalysisTest(unittest.TestCase):
    def test_inter_receipt_separate_lines(self):
        text = "\n".join(["Pix enviado", "R$ 100,00", "Sobre a transação",
                          "Data do pagamento", "Sábado,", "02/01/2027",
                          "Horário", "10h00", "ID da transação", "E00416968",
                          "Quem recebeu", "Nome", "Décio de Albuquerque",
                          "CPF/CNPJ", "***.549.147-**", "Instituição", "Nu Pagamentos - Ip"])
        result = parse_receipt_text(text)
        self.assertTrue(result["suggested"])
        self.assertEqual((result["amount"], result["date"], result["time"]), (100, "2027-01-02", "10:00"))

    def test_inter_payer_is_not_recipient(self):
        text = "Pix enviado\nR$ 100,00\nData do pagamento\n02/01/2027\nQuem recebeu\nNome\nOutra Pessoa\nQuem pagou\nNome\nDécio de Albuquerque"
        self.assertFalse(parse_receipt_text(text)["beneficiaryMatch"])

    def test_local_ocr_pipeline(self):
        from unittest.mock import patch
        from types import SimpleNamespace
        import contributions
        def fake_run(args, **kwargs):
            if '--list-langs' in args:
                return SimpleNamespace(stdout='List of available languages:\neng\npor\n')
            Path(args[2]+'.txt').write_text('Beneficiário: Decio de Albuquerque\nValor: R$ 120,00\nData: 02/01/2027',encoding='utf8')
            return SimpleNamespace(returncode=0)
        with patch('shutil.which',return_value='tesseract'), patch('subprocess.run',side_effect=fake_run):
            result=contributions.analyze_receipt('image/png',b'fake image')
        self.assertTrue(result['suggested'])
        self.assertEqual(result['amount'],120)
    def test_unavailable_ocr(self):
        from unittest.mock import patch
        import contributions
        with patch('shutil.which',return_value=None):
            self.assertFalse(contributions.analyze_receipt('image/png',b'fake')['available'])
    def test_match(self):
        a=parse_receipt_text('Beneficiário: Décio de Albuquerque\nValor pago: R$ 150,00\nData do pagamento: 23/12/2026')
        self.assertTrue(a['suggested'])
        self.assertEqual((a['amount'],a['date']),(150,'2026-12-23'))
    def test_recipient_section(self):
        a=parse_receipt_text('Dados do destinatário\nNome: Décio de Albuquerque\nValor: R$ 100,00\nData: 01/01/2027')
        self.assertTrue(a['suggested'])
    def test_sender_is_not_recipient(self):
        a=parse_receipt_text('Pagador: Decio de Albuquerque\nBeneficiário: Outra Pessoa\nValor: R$ 100,00\nData: 23/12/2026')
        self.assertFalse(a['suggested'])
        self.assertFalse(a['beneficiaryMatch'])
    def test_scheduled_and_ambiguous(self):
        text='Beneficiário: Decio de Albuquerque\nValor: R$ 100,00\nData: 23/12/2026'
        self.assertFalse(parse_receipt_text(text+'\nAgendamento')['suggested'])
        self.assertFalse(parse_receipt_text(text+'\nValor pago: R$ 200,00')['suggested'])
        self.assertFalse(parse_receipt_text(text.replace('23/12/2026','31/02/2026'))['suggested'])

if __name__=='__main__':unittest.main()
