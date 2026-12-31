# Barracão Asé Kwe Kesan

Aplicativo Android e versão web instalável para organizar cantos, gravar e ouvir áudio, acompanhar letras em karaokê e estudar toques de atabaque.

## Versão do código · 0.0.73

Android e aplicativo web usam a mesma versão definida em `android/app/build.gradle`.
A versão Android publicada está em [GitHub Releases](https://github.com/Koitishi2/barracaoasekwekesan/releases/latest). A versão web publicada pode ser consultada no [manifesto web](https://cantos.umaamigaarquiteta.cloud/mobile/release.json).

## Mensalidade

O calendário mostra os 12 meses do ano e os pagamentos confirmados pela gestão. O valor mínimo é R$ 100 e pode ser aumentado em reais inteiros. O QR Code Pix usa o valor escolhido. A confirmação depende da gestão ou da conciliação de extrato.

Os lembretes são exibidos com 10, 5, 2 e 1 dia de antecedência. As notificações Android dependem da permissão do dispositivo.

## Revisão do acervo

A revisão de “Dói, dói, dói” no catálogo foi atualizada com tempos por palavra estimados a partir do áudio. Os versos ainda devem ser conferidos pela casa. Essa revisão fica no servidor e não exige novo APK.

## Player no celular

O player de aprendizagem aproveita a largura disponível em telas de até 600 px, respeitando as áreas seguras. Validado em 320 e 393 px.

## Escutas e conquistas

Cada escuta completa validada vale 2 XP. O perfil mostra contagens por ponto e insígnias de 10, 50 e 100 escutas do mesmo ponto. A classificação semanal inclui XP, pontos aprendidos e escutas. A validação requer conexão e conta autenticada.

Para preparar somente a API e a web para a VPS, execute `python tools/stage_web_api.py` e use o arquivo BAT gerado. O APK permanece no GitHub Releases.

## Baixar

Acesse [Releases](https://github.com/Koitishi2/barracaoasekwekesan/releases) e escolha o APK da versão desejada. Para uso normal, prefira a versão mais recente. O Android pode solicitar autorização para instalar a partir da origem escolhida.

## Estrutura

- `android/` — projeto Android e recursos visuais.
- `servidor/` — API Python, painel, app web e testes.
- `docs/` — decisões, validações e registros de versões.
- [CHANGELOG.md](CHANGELOG.md) — histórico das alterações.

## Compilar Android

Instale o Android SDK 35 e um JDK compatível com o Gradle do projeto. Em `android/`, execute `gradlew.bat :app:assembleDebug` no Windows.

Para gerar uma atualização assinada compatível com instalações existentes, configure localmente `ASE_KEYSTORE_PATH`, `ASE_KEYSTORE_PASSWORD`, `ASE_KEY_ALIAS` e `ASE_KEY_PASSWORD` e execute `gradlew.bat :app:assembleRelease`. A chave de assinatura original deve ser preservada em local seguro. Sem ela o release será gerado sem assinatura.

## Servidor

O servidor usa Python, SQLite e ffmpeg. As configurações de produção e chaves de API ficam fora do repositório. Consulte `servidor/deploy/` para os exemplos de serviço e proxy. Os testes estão em `servidor/tests/`.

## Atualizações sincronizadas

Os arquivos compartilhados são mantidos em `android/app/src/main/assets`.
O gerador adapta os caminhos de áudio e acrescenta recursos próprios do navegador.

```powershell
python tools/sync_web.py --write
python tools/sync_web.py --check
```

Configure localmente as quatro variáveis de assinatura descritas acima.
O comando abaixo incrementa a versão, gera a web, executa os testes, compila e verifica o APK e monta um único pacote com checksums.

```powershell
python tools/release.py --next
```

Para publicar o APK no GitHub, atualize README e CHANGELOG, faça o commit do código e execute:

```powershell
python tools/publish_github.py dist/PASTA-DO-PACOTE
```

O script envia o commit e cria a Release estável com o APK assinado. A tag usa `android-v0.0.N` e o código Android deve ser `N`. O GitHub fornece o SHA-256 do asset. Não publique chaves ou bancos. A publicação do site/API no VPS continua separada quando houver alterações no servidor. Para publicar somente o site/API sem enviar APK, use `servidor/deploy/publicar-web-github.sh` após enviar os arquivos necessários. O manifesto antigo do VPS é mantido para instalações anteriores à 0.0.62.

## Segurança e conteúdo

Este repositório não inclui credenciais, banco de produção, chave de assinatura ou gravações privadas. As letras automáticas e os guias de toque precisam de revisão humana. As fontes e limitações estão documentadas em `docs/`.

[Histórico detalhado por versão](docs/HISTORICO-VERSOES.md)

A partir da versão 0.0.62, o app consulta somente a Release estável mais recente do GitHub. O APK é baixado dentro do app com progresso até 100%, SHA-256 e assinatura verificados. A instalação exige confirmação do Android. O repositório precisa ser público para acesso sem conta. O servidor continua responsável pelos cantos, contas e dados; o site precisa de implantação quando seu próprio código mudar.

## Cartela de contribuição

Entre com uma conta para consultar a cartela. Administradores configuram o Pix e confirmam os pagamentos manualmente. As contas existentes aparecem no painel. [Prévia visual](docs/previa-contribuicoes.png).

## Playlist e reprodução contínua

Em Aprender → Playlist, selecione até 100 pontos, organize a ordem e reproduza em sequência. A lista é salva por conta no servidor e compartilhada entre Android e web. Ao concluir uma escuta validada, a janela permite ouvir a próxima ou seguir em sequência. A prévia interativa está em `tests/listen-preview.html?preview=1`.
