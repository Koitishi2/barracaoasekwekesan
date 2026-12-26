# Compilação Android 0.0.3

- Aplicativo: Asé Kwe San
- Versão: 0.0.3, APK de depuração
- Identificador: `br.com.asekwesan.app`
- SDK mínimo: Android 6 (API 23)
- APK: `releases/v0.0.3/Ase-Kwe-San-0.0.3-debug.apk`
- Compilação: `./gradlew.bat :app:assembleDebug`

## Biblioteca PDF

O app permite selecionar vários PDFs ou uma pasta inteira do aparelho, copia os documentos para armazenamento privado, cria índice SQLite local, busca pelos nomes e abre as páginas com `PdfRenderer` ajustadas à tela. Os documentos ficam no dispositivo e não são incluídos no APK. Nenhum PDF do acervo foi fornecido ou importado durante esta etapa.

## Verificações

A compilação Gradle foi aprovada. `aapt dump badging` confirma nome Asé Kwe San e versão 0.0.3. O APK declara zero permissões de sistema. Não há runtime test em dispositivo porque o emulador disponível exige hardware virtualization ausente e não havia telefone conectado. O APK é para teste e assinado com a chave debug do Android.
