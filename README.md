# Barracão Asé Kwe Kesan

Aplicativo Android e versão web instalável para organizar cantos, gravar e ouvir áudio, acompanhar letras em karaokê e estudar toques de atabaque.

## Versão atual

- **Android 0.0.43** — cartela mensal, Pix e painel de contribuições. APK assinado disponível em Releases.
- **Web 0.0.41** — aplicativo web instalável no iPhone e botão de download Android.
- A publicação no servidor de produção é independente da publicação no GitHub. Confira o histórico antes de atualizar o VPS.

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

## Fluxo de atualizações

1. Atualizar o código e registrar a mudança em CHANGELOG.md.
2. Executar os testes e compilar o APK com o certificado original.
3. Criar uma tag e uma Release no GitHub com o APK e seu SHA-256.
4. Quando necessário, publicar separadamente o servidor e atualizar seu manifesto de distribuição.

## Segurança e conteúdo

Este repositório não inclui credenciais, banco de produção, chave de assinatura ou gravações privadas. As letras automáticas e os guias de toque precisam de revisão humana. As fontes e limitações estão documentadas em `docs/`.

[Histórico detalhado por versão](docs/HISTORICO-VERSOES.md)

O app consulta a Release mais recente do GitHub e o manifesto do servidor de cantos. O download abre no navegador e a instalação exige confirmação do Android.

## Cartela de contribuição

Entre com uma conta para consultar a cartela. Administradores configuram o Pix e confirmam os pagamentos manualmente. As contas existentes aparecem no painel. [Prévia visual](docs/previa-contribuicoes.png).
