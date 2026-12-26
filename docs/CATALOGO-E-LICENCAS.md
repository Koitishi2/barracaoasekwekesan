# Catálogo e licenças de áudio

As faixas devem funcionar sem conexão depois de instaladas no APK. O conteúdo de terceiros só entra no pacote quando a página da faixa confirmar a licença e a redistribuição pretendida estiver permitida. Um botão para ouvir ou baixar no site não garante esse direito.

## Registros anteriores

O histórico relata três gravações de Exu obtidas no Wikimedia Commons, com licença CC BY 3.0. Os nomes, páginas, arquivos e créditos não foram preservados na pasta de projeto. As três linhas `commons-exu-01` a `commons-exu-03` em `catalogo/faixas.csv` são lembretes para localizar esses itens, não arquivos presentes nem licença comprovada. Antes de integrar, recuperar a página de cada faixa e registrar autoria, título da licença, versão e atribuição exigida.

## Procedimento por faixa

1. Encontrar a página da gravação e verificar que o detentor dos direitos publicou sob a licença indicada.
2. Conferir se a licença permite fazer cópias offline, redistribuir no APK e, se aplicável, uso comercial. Verificar condições de adaptação e compartilhamento pela mesma licença.
3. Registrar URL do arquivo, URL da página, nome do autor, título, licença, atribuição completa, data de acesso e notas sobre a origem.
4. Baixar o arquivo original autorizado em `audios/originais/` e manter seu hash SHA-256 no registro de lançamento.
5. Transcodificar só se a licença permitir adaptação. Guardar o derivado em `audios/apk/`, registrar formato, taxa, tamanho e escuta de controle.
6. Revisar a letra com alguém fluente e conhecedor daquela gravação. Não inferir letra ou fundamento só por escuta incerta.
7. Sincronizar linhas com tempos em segundos. Revisar em reprodução antes de incluir no app.
8. Empacotar no APK ou baixar do servidor somente quando origem, direitos, crédito e qualidade estiverem aprovados.

## Limite de armazenamento

A meta anterior de 200 MB para áudio precisa de revisão. Para 1.200 faixas de 3 minutos, o limite médio seria aproximadamente 167 KB por faixa, equivalente a cerca de 7,4 kbit/s. Isso é muito abaixo dos testes de Opus a 32, 48 e 64 kbit/s descritos na conversa. Em 32 kbit/s, três minutos ocupam cerca de 720 KB, ou 864 MB para 1.200 faixas. Para 3.000 faixas, seriam cerca de 2,16 GB. Priorizar qualidade aprovada pela comunidade e permitir pacotes opcionais ou download sob demanda, em vez de degradar gravações para caber no limite sem teste.

## Fontes para pesquisa

- Wikimedia Commons, mídias individuais: verificar a licença na página de cada arquivo.
- Terreiro de Umbanda Pai Maneco publica uma página de pontos para escuta e download. Não foi encontrada ali indicação de licença de redistribuição para inclusão no APK, então essas gravações ficam fora do pacote até haver autorização.
- [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/): permite redistribuir e adaptar, inclusive comercialmente, desde que sejam dados os créditos, incluído link para a licença e indicadas as alterações. Conferir também direitos e limitações que a licença não cobre.
- [Pontos e Músicas do Terreiro de Umbanda Pai Maneco](https://www.paimaneco.org.br/musica/pontos-e-musicas/): oferece reprodução e instruções para baixar faixas. A página consultada não apresenta, por si só, licença para redistribuir os arquivos dentro de outro aplicativo.
## Faixa externa incluída no APK 0.0.2

Foi adicionada uma gravação com licença indicada na página individual do Commons:

- Título: *Festa de Dandalunda*.
- Contexto descrito na fonte: Candomblé Angola, festa de 02/02/2013 em homenagem a Dandalunda.
- Autor informado: Jefferson Hefestos.
- Licença da página: CC BY 3.0, que permite compartilhar e adaptar, inclusive comercialmente, com atribuição, link da licença e indicação das alterações.
- Atribuição mostrada no app: “Festa de Dandalunda — Jefferson Hefestos — CC BY 3.0 — arquivo original sem alterações”.
- Página da fonte: https://commons.wikimedia.org/wiki/File:Festa_de_Dandalunda.webm
- Arquivo original: `audios/originais/Festa-de-Dandalunda.webm`.
- Tamanho original: 48.637.293 bytes, aproximadamente 46,4 MB.
- Duração informada: 425,979 segundos.
- SHA-256: `267A60C477C4DE5793DA9DEF493720A87103DEE460F5D49E093DB7D68389B16C`.
- Local empacotado: `app/src/main/assets/audio/Festa-de-Dandalunda.webm`.

A faixa é de fonte externa e identificada como Candomblé Angola. O aplicativo não apresenta essa gravação como performance ou patrimônio do Asé Kwe San. Nenhuma transcrição foi criada; karaokê fica desativado para esta faixa até revisão de letra e sincronismo.

A página do Terreiro Pai Maneco também oferece reprodução e instruções de download, mas não declara uma licença de redistribuição no APK na página consultada. Não incluí esses arquivos. Entre as buscas do Commons também apareceu *Marcha para Exú*, cuja página ainda informa que a licença não foi verificada por um revisor. Deixei essa gravação fora do pacote até confirmar os direitos.
