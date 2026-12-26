# Versão 0.0.12

## Painel administrativo

A edição do canto agora inclui a transcrição em linhas, uma por verso. Alterar a quantidade de linhas é bloqueado para preservar o alinhamento temporal com o áudio. Quando um verso muda, os tempos das palavras são redistribuídos dentro do intervalo original. Nome, cantor, categoria e texto complementar seguem editáveis.

## Gravação e transcrição local

A gravação usa a fonte de áudio sem processamento de voz quando o aparelho informa suporte, com retorno ao microfone padrão quando ela não está disponível. A importação converte os formatos do aparelho para mono 16 kHz usando integração das amostras, reduzindo aliasing em comparação à seleção de uma amostra por intervalo.

O modelo offline continua sendo o compacto Vosk em português. Ele pode errar bastante em canto, acompanhamento instrumental e idiomas litúrgicos. A revisão humana permanece necessária. Sem o arquivo de áudio original, não é possível medir a taxa de erro desta gravação específica.

## Cantos e conta

Baixar para ouvir sem internet deixa a pessoa na aba Cantos e informa quando não há itens novos. O nome da conta e a indicação de login aparecem no cabeçalho. O botão Sair encerra a sessão no aparelho.

## Arquivos

- APK: `releases/ase-kwe-kesan-0.0.12.apk`
- Pacote do servidor: `implantacao/v0.0.12/ase-kwe-kesan-servidor-0.0.12.zip`
- Verificação local: `python -m unittest discover -s servidor/tests -v`
