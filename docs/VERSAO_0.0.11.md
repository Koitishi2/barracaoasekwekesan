# Versão 0.0.11

## Cantos públicos

A aba Cantos mostra a lista publicada no servidor e permite tocar um áudio pela internet. A leitura e a reprodução públicas não pedem conta e não baixam automaticamente o catálogo completo. O botão para baixar cantos continua disponível para uso sem conexão.

O cadastro ou login fica disponível como ação secundária. A conta é usada para enviar gravações deste aparelho. A sessão fica salva no armazenamento privado do aplicativo.

## Compatibilidade Android

A compilação de distribuição não é marcada como depurável. As bibliotecas Vosk Android 0.3.75 e JNA 5.19.1 substituíram as versões anteriores. Os segmentos ELF de arm64-v8a e x86_64 têm alinhamento de 16 KB. A verificação `zipalign -c -P 16 4` passou no APK gerado.

## Arquivos e testes

- APK: `releases/ase-kwe-kesan-0.0.11.apk`
- Pacote do servidor: `implantacao/v0.0.11/ase-kwe-kesan-servidor-0.0.11.zip`
- Testes locais: `python -m unittest discover -s servidor/tests -v`

Os testes locais dependentes de ffmpeg são ignorados quando a ferramenta não está instalada. O teste HTTPS completo deve ser executado no deploy da VPS.
