# Recuperação por SMS

O servidor usa TextBee quando TEXTBEE_API_KEY está configurada. Sem ela, usa Twilio Verify se configurado. O código de uso único é validado no servidor, expira em 10 minutos e permite até 5 tentativas. Reiniciar o serviço invalida códigos TextBee pendentes.

## TextBee

Crie conta em https://app.textbee.dev/ e verifique o e-mail. Instale o aplicativo oficial em Android com chip e serviço SMS. Vincule o aparelho, permita SMS e execução em segundo plano. Ele deve permanecer ligado e conectado ao Wi-Fi ou dados móveis.

Gere uma chave de API no painel TextBee. Configure somente no ambiente privado do serviço systemd, em /etc/ase-kwe-kesan-sync.env com permissão 600

TEXTBEE_API_KEY=...

Reinicie ase-kwe-kesan-sync após configurar. Não publique a chave no Git, no APK ou em mensagens. O plano gratuito TextBee informa 300 mensagens por mês e 50 por dia em um dispositivo. Consulte as condições da operadora sobre automação.

## Uso

Após entrar, selecione Vincular celular e confirme com a senha atual e o código SMS. Na tela de login, Esqueci minha senha solicita usuário, celular vinculado e código. O administrador pode definir senha temporária em Mensalidade → Pessoas para contas ainda sem vínculo.
