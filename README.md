# Barracão Asé Kwe Kesan

Aplicativo Android e versão web instalável para aprender pontos, compartilhar gravações e acompanhar a mensalidade do barracão.

## Karaokê do player

- O realce dourado acompanha o relógio do áudio por palavra. Quando não há tempos revisados, o player identifica a sincronia como estimada.
- Android e web compartilham os arquivos de interface gerados por tools/sync_web.py.

## Transcrição no servidor

- Qwen Audio ASR é consultado primeiro quando chave, workspace e região estão configurados no painel. Gemini assume em caso de falha. Os resultados seguem para revisão de versos e tempos.
- Configure uma chave DashScope da mesma região do workspace em Serviços de transcrição. O uso da API pode gerar cobranças.

## Versão atual 0.0.99

- Roda de aprendizagem com Exu, Preto Velho e Pombagira.
- Fundos verticais dos quatro players, com enquadramento proporcional.
- Livro ilustrado em Preceitos e cores vinho e dourado.
- APK oficial assinado e validado por USB.


- O Android consulta o manifesto do servidor e baixa o APK dentro do aplicativo, com progresso, verificação SHA-256 e assinatura. O Android solicita confirmação da instalação.
- A versão 0.0.94 ainda abre o GitHub. Para migrar, instale uma vez o [APK oficial 0.0.98](https://cantos.umaamigaarquiteta.cloud/updates/ase-kwe-kesan-0.0.98.apk) sobre a instalação existente, preservando os dados.
- O teste por USB confirmou a tela, os acentos e a consulta de versão no Galaxy S23 Ultra. O download interno de uma versão posterior ainda precisa de teste físico.
- O servidor ainda não registra a versão instalada por conta. Downloads do GitHub não representam usuários ativos.

### Versão 0.0.88

- Transcrição exclusivamente pelo Gemini no servidor, com segunda chave Gemini opcional. O APK não inclui Vosk.
- A gravação pede confirmação de revisão antes do envio. O painel recebe uma fila de transcrições com aviso de pendências, edição de versos e tempos e confirmação administrativa.
- Os cantos existentes entram na fila de revisão na primeira atualização. A fila não altera automaticamente as letras publicadas.

### Versão 0.0.87

- Preceitos abre os temas e animações mesmo quando o servidor ainda não oferece o registro de XP. O aplicativo informa quando a confirmação está indisponível.

### Versão 0.0.86

- Animações visíveis em Preceitos com livro flutuante, brilho, entrada dos cartões e celebração ao concluir. Respeita a preferência de movimento reduzido.

### Versão 0.0.85

- Aba **Preceitos** com 10 temas de leitura guiada e animações adaptadas à preferência de movimento reduzido. Cada tema concluído rende 5 XP uma única vez. A primeira leitura e a conclusão dos 10 temas liberam insígnias no perfil. O conteúdo ressalta as orientações específicas de cada casa.
- Android e aplicativo web usam os mesmos arquivos de interface. O servidor registra as leituras e valida o tempo mínimo antes de conceder XP.

### Histórico anterior

#### Versão 0.0.84

- [Baixar APK Android](https://github.com/Koitishi2/barracaoasekwekesan/releases/latest)
- [Abrir site e painel](https://cantos.umaamigaarquiteta.cloud/)
- [Abrir aplicativo web](https://cantos.umaamigaarquiteta.cloud/mobile/)
- [Consultar versão web publicada](https://cantos.umaamigaarquiteta.cloud/mobile/release.json)

Na 0.0.84, o fluxo de atualização era diferente. Consulte a versão atual acima para o funcionamento da 0.0.98. A instalação exige confirmação do Android e pode exigir autorização para instalar dessa origem. A assinatura e o SHA-256 são verificados.

## Auditoria local 0.0.83

[Resultados dos testes e opção de APK leve](docs/auditoria-0.0.83.md). A versão leve usa transcrição pelo servidor e guarda gravações para envio posterior se estiver offline.

## Auditoria do karaokê

Execute `python tools/audit_karaoke.py --output relatorio.json` para verificar tempos e estimativas do catálogo. Com `--references DIRETORIO`, a ferramenta também compara referências ASR locais nomeadas por ID. O relatório é somente leitura e não confirma a letra por escuta. Veja [plano de prevenção](docs/plano-sincronia.md).

## Funcionalidades

- **Escola** — recomenda revisões e novos pontos conforme o progresso e as tentativas. O player permite repetir versos e ajustar a velocidade. A avaliação de ritmo compara os intervalos dos sons ao pulso escolhido, localmente, e oferece uma estimativa. A aba Offline confere os arquivos locais e permite sincronizá-los. Uma sessão já validada pode abrir offline por até sete dias.
- **Aprender** — pontos organizados por grupo, player com letra sincronizada, exercícios, XP, insígnias e classificação semanal. A escuta completa é validada no servidor para reduzir ganhos por saltos.
- **Playlist** — seleção e reprodução contínua de pontos, com lista vinculada à conta. Ao terminar uma escuta válida, o usuário pode escolher continuar.
- **Gravar e compartilhar** — gravação no aparelho, revisão e envio autenticado ao catálogo. Os pontos publicados podem ser ouvidos e sincronizados para uso offline.
- **Transcrição** — processada no servidor. O painel permite configurar provedores e revisar letras e tempos. Qwen e Gemini estão previstos na configuração; DeepSeek é uma opção de reserva configurável. Disponibilidade depende de credenciais e do serviço contratado. A transcrição pode conter erros e precisa de revisão humana.
- **Mensalidade** — calendário de 12 meses, valor mínimo de R$ 100, vencimentos individuais e lembretes em 10, 5, 2 e 1 dia. As notificações dependem das permissões e da plataforma.
- **Pix** — QR Code e copia e cola, seleção de banco e tentativa de abertura do app bancário no Android. No navegador, o banco é aberto manualmente.
- **Comprovantes** — OCR local no servidor sugere beneficiário, valor e data. A gestão revisa os dados e confirma o crédito no extrato. Um comprovante ou a abertura do banco não comprova recebimento.
- **Gestão** — administradores consultam pessoas, pagamentos, histórico, prazos e conciliação OFX. A conta principal fica oculta das listas e protegida contra alterações por outros administradores.
- **Conta** — login, sessão e recuperação por telefone quando o serviço SMS estiver configurado. O aplicativo web pode ser adicionado à tela inicial do iPhone pelo Safari.

## Organização

| Pasta | Conteúdo |
|---|---|
| `android/` | Projeto Android e interface compartilhada em `app/src/main/assets/` |
| `servidor/` | API Python, banco SQLite, painel, web e testes |
| `servidor/web/mobile/` | Interface web gerada a partir dos arquivos Android |
| `servidor/deploy/` | Serviço systemd, proxy e scripts de publicação |
| `tools/` | Sincronização, build, publicação e logs SSH |
| `tests/` | Testes da interface e dos fluxos locais |
| `docs/` | Documentação e histórico complementar |

## Validar localmente

Requisitos básicos para os testes são Python 3.12 e Node.js. Para Android, instale o SDK 35 e um JDK compatível com o Gradle do projeto.

```powershell
python tools/sync_web.py --write
python tools/sync_web.py --check
python -m unittest discover -s servidor/tests
node tests/pix-bank-picker.test.cjs
node tests/listening.test.cjs
node tests/update-notice.test.cjs
node tests/portable-backup.test.cjs
```

A sincronização gera a web a partir da interface Android. Edite os arquivos compartilhados na pasta Android e regenere a web. O CI executa verificações de sincronização e testes.

## Compilar e publicar Android

Em `android/`, execute `gradlew.bat :app:assembleDebug` no Windows. Para uma atualização compatível, preserve a chave de assinatura original e configure localmente `ASE_KEYSTORE_PATH`, `ASE_KEYSTORE_PASSWORD`, `ASE_KEY_ALIAS` e `ASE_KEY_PASSWORD`. Nunca envie esses valores ao Git.

```powershell
python tools/release.py --next
```

O comando incrementa a versão, sincroniza a web, testa, compila e verifica a assinatura. O pacote fica em `dist/`. Atualize README e CHANGELOG e faça commit antes de publicar a Release.

```powershell
python tools/publish_github.py dist/PASTA-DO-PACOTE
```

O GitHub CLI precisa estar autenticado. O script verifica o SHA-256 e cria uma Release pública. O APK também é publicado no servidor para atualização interna.

## Servidor e web

A API usa Python, SQLite e ffmpeg. A leitura de comprovantes usa Tesseract com português e Poppler (`pdftotext` e `pdftoppm`). Os scripts de publicação instalam esses pacotes no Ubuntu quando ausentes. O serviço roda atrás do Nginx; os dados e segredos ficam fora do repositório.

```powershell
python tools/stage_web_api.py
```

O comando prepara a API e a web em `dist/` e gera um BAT local. O publicador SSH solicita a senha no terminal e grava o resultado em `logs/ssh/`. O fluxo sincronizado publica o APK e o manifesto em `/updates/` no servidor. O GitHub mantém a Release oficial como alternativa de distribuição.

Configure os serviços de transcrição pelo painel administrativo ou pelas variáveis de ambiente no servidor. A recuperação SMS depende de TextBee ou Twilio configurado e de um emissor autorizado. Confirmação Pix automática pelo banco exige integração financeira autorizada. OCR e OFX auxiliam a conciliação, sem comprovar por si sós um crédito bancário.

## Segurança e limites

Não publique senhas, chaves de API, keystores, bancos de produção ou gravações privadas. A leitura de comprovantes pode errar e não verifica autenticidade. Confirme o crédito no extrato antes de aprovar. Letras e sincronização automáticas também podem precisar de revisão.

Consulte [CHANGELOG.md](CHANGELOG.md) e [histórico detalhado](docs/HISTORICO-VERSOES.md).
