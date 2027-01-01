# Histórico de versões

## 0.0.98

- Corrige a mensagem do atualizador e o endereço do manifesto para download interno.

## 0.0.97

- Instala atualizações por sessão nativa do Android após verificar assinatura e integridade.
- Remove referências do atualizador ao GitHub e impede abertura de navegador nesse fluxo.

## 0.0.96

- Corrige a acentuação dos avisos de pagamentos.
- Exibe falhas de download no atualizador.
- Reforça as regras de privacidade de backup Android e a verificação de textos no CI.

## 0.0.95

- Restaura download e instalação de atualização dentro do aplicativo.
- Verifica SHA-256, pacote, versão e assinatura antes de abrir o instalador Android.

## 0.0.94

- Mensalidade na barra inferior e Gravar em Mais.
- Fila de aprovação e leitura de comprovantes com Gemini.
- Avisos de pagamentos e melhorias na gestão.

## 0.0.93

- Remove a permissão de instalação de pacotes e abre a página oficial de releases no navegador.
- Substitui o monitor contínuo de pagamentos por verificações periódicas em segundo plano e na abertura do app.
- Reduz as permissões Android solicitadas.

## 0.0.92

- Atualiza o APK e a interface web em conjunto.
- Inclui a correção dos testes de aprovação de pagamentos e os ajustes do painel web da versão anterior.

## 0.0.84 — Correção de login e destaque do karaokê

- Login Android separado da fila de sincronização.
- Limite de tentativas isolado por conta, com limite geral preservado.
- Destaque dourado do verso quando não há tempos confiáveis por palavra.
- APK completo com transcrição offline restaurada.

## 0.0.83 — Microfone e otimização local

- Corrigido o ciclo de permissão do monitor de microfone no Android.
- Indicador de volume no treino e tratamento de cancelamento no navegador.
- Variante leve opcional sem o modelo offline de transcrição.

## 0.0.82 — Revisão do editor e do player

- Editor administrativo permite ouvir e ajustar o início e o fim dos versos, com validação de sobreposição.
- Player Android e web deixam de destacar palavras quando os tempos não correspondem ao texto.
- Verificação explícita da permissão de microfone antes de iniciar a captura.


## 0.0.81 — Revisão de sincronia

- Atualiza os metadados do servidor ao abrir cantos já baixados.
- Identifica tempos estimados e deixa de destacar palavras sem sincronia validada.
- Adiciona auditoria do catálogo e ferramenta de propostas de alinhamento.
- Edições de versos passam a indicar quando o tempo por palavra é estimado.


## 0.0.80 — Microfone no Android

- Avaliação de ritmo usa captura nativa no Android quando o WebView não disponibiliza o microfone.
- A captura é local e termina ao fechar a prática ou concluir a avaliação.

## 0.0.79 — Escola de estudo

- Recomendações de revisão e novos pontos por progresso e tentativas.
- Repetição de versos, pulso ajustável e avaliação aproximada de ritmo pelo microfone.
- Verificação de arquivos offline e abertura de sessão previamente validada por até sete dias sem conexão.
- Player roxo com animações leves e respeito à preferência de movimento reduzido. Mensalidade preservada.

## 0.0.78 — Abertura de bancos no Pix

- Cópia e abertura executadas juntas no Android, com retorno de erro quando o banco não abre.
- No navegador, a ação informa como abrir o banco manualmente.
- Mensalidades confirmadas mostram valor e data e deixam de oferecer nova cobrança.

## 0.0.77 — Novos bancos no Pix

- PicPay e Inter disponíveis na seleção de banco para Android e web.

## 0.0.76 — Pix e leitura de comprovantes

- Seleção de banco com cópia do Pix e abertura do aplicativo Android instalado.
- No navegador, a pessoa copia o código e abre o banco manualmente. A confirmação permanece pendente de conciliação.

- Leitura local de comprovantes para sugerir beneficiário, valor e data antes da confirmação pela gestão.

## 0.0.75 — Conta principal protegida

- A conta principal fica oculta nas listas e rankings, inclusive para outros administradores.
- As rotas administrativas impedem alterações na conta principal.

## 0.0.74 — Revisão das cores nas telas

- Auditadas as telas principais e abas de aprendizagem, calendário e mensalidade.
- Corrigidos os tons antigos na ajuda de instalação web e na cor do aplicativo instalável.
- Fundo da arte do cabeçalho recebe tratamento roxo, preservando os detalhes luminosos.

## 0.0.73 — Paleta roxa

- Substituídas as superfícies verdes herdadas por tons roxos no aplicativo e na web.
- Revisados formulários, abas, calendário, indicadores e fundo do cabeçalho.
- Mantidos os destaques quentes e os textos de situação para legibilidade.

## 0.0.72 — Gestão de pessoas

- Lista pesquisável e ficha lateral com calendário de 12 meses.
- Vencimento individual por pessoa e mês, com controle automático ou manual.
- Layout adaptado para celular e navegador, com acesso aos dados da pessoa na ficha.

## 0.0.71 — Movimento das velas

- As chamas da mensalidade se movem individualmente no Android e na web.
- Movimento leve respeita a preferência de redução de movimento.

## 0.0.70 — Mensalidade e calendário

- Calendário anual com 12 meses e indicação de pagamentos confirmados.
- Layout com moedas e velas animadas, respeitando movimento reduzido.
- Valor mínimo de R$ 100, com valor superior editável e Pix correspondente.
- Lembretes de vencimento em 10, 5, 2 e 1 dia, com notificações Android.
- Sincronização da interface Android e web e validação de valores no servidor.
- Mantida a proteção de escuta contra saltos e sessões simultâneas.

## 0.0.69 — Cores e movimento

- Atualizados os controles de favoritos e prática, o player e o painel web para a paleta Amanhecer.
- Luzes e ondas animadas durante a reprodução, com respeito à preferência de movimento reduzido.


## 0.0.68 — Celebração ao ouvir

- A janela de escuta concluída aparece ao terminar o áudio, sem fazer exercício.
- A pontuação é exibida quando validada pelo servidor.


## 0.0.67 — Emblema consistente

- Unificada a marca animada nos resultados de escuta e exercício.
- Imagem explícita com reserva vetorial e atualização do cache web.
- Auditoria de navegação, playlist, player, resultado e controles de conclusão em navegador de teste.

## 0.0.66 — Playlist e catálogo atualizado

- Corrigida a criação de playlists nomeadas e o erro de busca.
- Player roxo e janela animada com título, grupo e intérprete do próximo ponto.
- Consulta do catálogo ao abrir Aprender, novidades primeiro, busca e atualização manual.

## 0.0.65 — Emblema animado e playlist

- Emblema do barracão animado na conclusão, anúncio do próximo ponto e reprodução contínua.
- Playlist por conta com seleção, ordenação e sincronização entre Android e navegador.

## Conclusão de escuta

- Janela animada com XP validado pelo servidor, avanço manual e reprodução sequencial opcional no Android e navegador.
- Prévia interativa em tests/listen-preview.html e testes de fechamento, última música e contagem regressiva.

## Manutenção do catálogo

- Revisão de texto e tempos de “Dói, dói, dói” no servidor. Tempos estimados por reconhecimento de áudio, sujeitos a revisão auditiva.

## 0.0.64 — Escutas e catálogo

- Acrescentadas escutas completas com 2 XP, insígnias por ponto em 10, 50 e 100 escutas e classificação semanal.
- Revisados os tempos do catálogo ativo e adicionada transcrição ao canto sem versos. A revisão auditiva humana continua necessária para trechos incertos.
- Incluídos testes de cobertura, repetição, autorização e reprodução. Preparação de publicação web/API sem APK na VPS.

## 0.0.63 — Player adaptado ao celular

- Ampliada a largura do player de aprendizagem em Android e web, com margens menores e texto responsivo.
- Validado em Chrome móvel com 320 e 393 px, sem rolagem horizontal.

## 0.0.62 — Atualizações via GitHub Releases

- Android consulta a Release estável pública e baixa o APK dentro do aplicativo.
- Valida SHA-256, identidade do pacote, versão e assinatura antes de oferecer a instalação.
- A instalação continua exigindo confirmação e autorização do Android.
- O painel web e o app web passam a apontar o download Android para o GitHub.
- Incluído publicador de Releases e documentação do fluxo sem envio do APK ao VPS.
- Testado no Samsung conectado com uma instalação de teste 0.0.61 usando o novo atualizador. O download da Release chegou a 100%, o instalador e o Play Protect foram exibidos e a versão instalada passou a 0.0.62.

## 0.0.61 — Download interno

- Restaurada a barra de progresso do APK com download em armazenamento privado e verificação antes da instalação.
- Nesta versão a origem ainda é o servidor de cantos.

## 0.0.60 — Grupos e sincronização

- Aprendizagem inclui Pombagira e os demais grupos cadastrados, com dois pontos destacados e acesso aos restantes.
- Recalculados tempos estimados de “Dói, dói, dói” a partir do áudio. A sincronização e a letra ainda precisam de revisão humana.

## 0.0.59 — Painel e exercícios

- Página principal volta a servir o painel administrativo e mantém o link para o app web.
- Exercício usa o player visual de aprendizagem, alternativas em cartões e resultado animado com XP.

## 0.0.58 — Player de aprendizagem

- Aba Pontos removida da navegação. Aprender concentra os estudos com player visual e letra sincronizada.

## 0.0.52 a 0.0.57 — Evolução da plataforma

- Foram trabalhados login inicial, recuperação por SMS, painel de mensalidades, paridade Android/web e aprendizagem com conquistas.
- O histórico detalhado disponível está em docs e nos registros anteriores. As funcionalidades dependentes de serviço externo exigem configuração no servidor.


## 0.0.51 — Android e web sincronizados

- Interface web gerada a partir dos recursos compartilhados do Android.
- Atualizações do aplicativo web com manifesto, cache versionado e recarga.
- Backup web compatível com o formato criptografado do Android e leitura do backup web anterior.
- Processo único de build e publicação com validação de versões, checksums e rollback.

## Android e web 0.0.43 — cartela mensal

- Área de contribuições disponível após login no APK e no app web, com valores de R$ 100 e R$ 50.
- Filho consulta a própria cartela, copia o Pix ou lê o QR Code e pode informar pagamento para revisão.
- Administrador consulta os registros existentes, cria e suspende acessos, define perfis, configura a chave Pix e confirma pagamentos por mês.
- O recebimento é confirmado manualmente pelo administrador. Não há integração bancária automática.
- Testes de autorização, fluxo de pagamento e CRC do Pix aprovados. Três testes anteriores foram pulados por falta de dependências locais.
- Prévia visual em docs/previa-contribuicoes.png com dados fictícios. Chave Pix e dados reais ficam no servidor.


## Android 0.0.42 — calendário e aviso de atualização

- Reconstruída a aba Calendário a partir da descrição recebida. Inclui visão mensal, agenda local editável com importação/exportação JSON, dias da semana e checklist.
- O app consulta as versões publicadas no GitHub e no servidor de cantos ao abrir. Quando há versão mais nova, apresenta aviso com opções de baixar ou deixar para depois.
- A abertura pode ser pulada permanentemente e revista pela tela inicial. A reprodução pausa ao minimizar.
- Incluídas referências Jeje Mahin para revisão com a casa e ampliado o vocabulário ritual. As fichas sem sequência verificada continuam sinalizadas como pendentes.
- Correção do destaque de palavras no karaokê. O catálogo permanece aberto sem login.
- Compilação release assinada com o mesmo certificado do aplicativo instalado. Instalação USB validada no Samsung conectado. Testes Python passaram com três casos pulados por ausência de dependências e o aviso foi testado com eventos simulados.

A branch original descrita no relato não estava disponível no GitHub. Esta versão foi reconstruída a partir da descrição fornecida. Datas e referências religiosas devem ser revisadas pela liderança da casa.


## Letras e sincronização 0.0.40 — 2026-12-24

- Verificados 14 registros importados da pasta Dalila. Todos contêm versos, mas o campo de letra completa estava ausente.
- O servidor passa a preencher a letra com os versos existentes e incrementa a revisão. A sincronização atualiza metadados sem baixar novamente o áudio.
- O player exibe o texto integral de cada verso. APK 0.0.40 compilado e assinatura comparada à 0.0.39.
- Validados sintaxe Python e JavaScript e migração repetida em banco de teste. Publicação depende da autenticação SSH e da verificação pública. As letras automáticas continuam sujeitas a revisão.


## Importação Dalila — 2026-12-24

- Convertidas 14 gravações distintas de 18 arquivos para MP3. Quatro cópias idênticas foram identificadas por SHA-256.
- Foram publicados 13 novos cantos com transcrição e títulos sugeridos. O áudio restante já existia no catálogo e recebeu 22 versos por atualização administrativa.
- Os 13 registros e seus áudios foram conferidos por HTTPS. Duas gravações são sequências e mantêm identificação e versos sujeitos a revisão.
- O relatório e os arquivos nomeados estão em `importacoes/dalila/`.

## App web 0.0.41 — download APK para Android — 2026-12-24

- A interface web mostra um botão destacado para baixar o APK quando identifica um aparelho Android. O destino e o texto consultam `latest.json`, atualmente 0.0.39.
- O botão fica oculto nas demais plataformas para manter o acesso à instalação PWA do iOS.
- Cache do service worker atualizado para v2. Sintaxe JavaScript validada antes da publicação.
- Publicado no VPS; `/mobile/`, `pwa.js`, service worker e manifesto do APK responderam HTTP 200. APK não alterado.

## App web instalável 0.0.40 — 2026-12-24

- Adicionada a rota `/mobile/` com a interface web compartilhada com o APK, recursos adaptados para navegador e acesso pela página principal do site.
- Implementados PWA, cache da interface, ícone de instalação e instruções específicas para Safari no iPhone (Compartilhar → Adicionar à Tela de Início).
- Adaptados microfone e importação de áudio, conversão para WAV mono 16 kHz antes da transcrição, conta, catálogo, download offline, publicação e leitura por voz.
- Implementado backup/restauração web criptografado com AES-GCM e PBKDF2; seus arquivos são próprios do app web.
- Permissões dos arquivos web foram normalizadas na implantação após o serviço registrar `PermissionError` ao ler `web/index.html`; o pacote foi reenviado com rollback e validação de disponibilidade.
- `node --check` aprovado em todos os JavaScripts web. Após publicação, `/`, `/mobile/`, manifesto, service worker, scripts, ícones e catálogo responderam HTTP 200. iPhone físico não testado.
- Publicado no VPS. O APK não foi alterado; continua 0.0.39.
- O APK não foi alterado; continua 0.0.39.

## 0.0.39 — player de Cantos com karaokê visual

- O player destaca o verso num palco imersivo e ilumina a palavra ativa conforme os tempos de transcrição disponíveis.
- Mantém forma de onda, linha do tempo, repetição, navegação da fila, velocidade e opção “Ver letra”.
- Versão Android preparada para atualização do APK público e do botão de download no site via `latest.json`.
- Build release concluído; APK de 50.985.517 bytes assinado com o mesmo certificado da 0.0.36. O pacote publica o APK, `latest.json` e o link de download do site, com validações e rollback. Envio ao VPS pendente: autenticação SSH por senha não está disponível nesta sessão.

## Alteração local em revisão — player de Cantos

- O player passa a mostrar o verso em destaque num palco visual imersivo, com palavra sincronizada iluminada em dourado.
- Os controles existentes, a linha do tempo, a forma de onda e a opção “Ver letra” foram mantidos.
- Validação local: `node --check` no app.js e `:app:assembleDebug` aprovados. Prévia visual aberta no Chrome em viewport móvel. Instalação no aparelho e publicação ainda pendentes; nenhum dispositivo estava conectado.

## 0.0.38 — Qwen como principal na transcrição — 2026-12-23

- O painel administrativo passa a configurar a API Alibaba Cloud Qwen, incluindo chave, workspace e região Singapore ou Beijing.
- Ordem de tentativa: Qwen Audio 3.1, Gemini principal, segunda chave Gemini e DeepSeek.
- O envio ao Qwen usa WAV mono de 16 kHz com contexto curto para nomes rituais. Tempos por palavra são preservados quando retornados pelo serviço.
- Chaves e status são protegidos por login administrativo e retornam mascarados. O APK e o catálogo de áudios não mudam.
- A página inicial pública ganha um cartão de download do APK. O botão consulta `latest.json` e aponta para a versão mais recente, sem exigir login.
- Testes simulados cobrem endpoint, autenticação, contexto, tempos por palavra, prioridade do Qwen, fallbacks e proteção das configurações. Publicação no VPS pendente de senha SSH.

## 0.0.37 — DeepSeek como reserva de transcrição — 2026-12-23

- O painel administrativo passa a aceitar uma chave DeepSeek em campo separado, além das duas chaves Gemini. Os valores são salvos no servidor e retornam apenas mascarados.
- Ordem de tentativa: Gemini principal, Gemini reserva e DeepSeek ASR. A chave DeepSeek só é chamada após falha das tentativas Gemini.
- O resultado DeepSeek recebe tempos estimados por verso. A API oficial retorna texto sem tempos por palavra e limita o áudio a WAV PCM 16-bit/Ogg Opus, 8 MiB e 120 segundos.
- Testes cobrem acesso administrativo, armazenamento mascarado, montagem multipart, fallback, formato, limites de tamanho/duração e regressões existentes. Publicação no VPS pendente.

## 0.0.36 — transcrição Gemini e pacote Android — 2026-12-23

- O serviço volta ao Gemini Transcribe 1, em modo literal e com timestamps por palavra para apoiar o karaokê.
- O painel volta a aceitar chave Gemini principal e reserva, guardadas no servidor e exibidas apenas de forma mascarada. A segunda chave é tentada se a primeira falhar.
- A configuração OpenAI antiga é removida do armazenamento do serviço. Nenhuma chave é incluída no APK, código ou pacote de implantação.
- Testes simulados cobrem as chaves, a proteção administrativa, timestamps e fallback. Os dois áudios reais foram testados após a atualização da chave e os resultados estão registrados abaixo.
- APK release 0.0.36 recompilado sem alterar o código visual/funcional do aplicativo e publicado com `latest.json` atualizado.
- Download HTTPS validado com HTTP 200, 50.984.409 bytes e SHA-256 `0b7f14293612303465eaf1dac1650e8394f8f83f9cede9ebd7eb941ce1f39812`. A assinatura confere com a 0.0.34.
- Testes reais após o administrador cadastrar a chave Gemini retornaram HTTP 200 em ambos os áudios, com engine `gemini-transcribe-1` e timestamps por palavra. A transcrição de Casa de Exu corrigiu trechos corrompidos como “paraede” para “parede” e reconheceu Exu. A faixa de Jurema ainda tem uma frase ambígua perto de alecrim/alfazema, então a revisão humana continua necessária.

## 0.0.35 — transcrição OpenAI no servidor — 2026-12-23

- O serviço de transcrição e o painel administrativo passam a usar OpenAI GPT-Transcribe. As credenciais antigas do Gemini são removidas do banco do serviço ao inicializar.
- A chave OpenAI é configurada no painel do servidor, guardada apenas no servidor e mascarada nas respostas. Não foi adicionada ao APK.
- O karaokê conserva o texto em versos, com tempos estimados pela duração e extensão de cada verso. O modelo não retorna timestamps por palavra, então a sincronização é aproximada e requer revisão.
- Os dois áudios publicados foram baixados para avaliação local. O teste real com o GPT fica pendente de cadastrar a chave OpenAI no servidor e publicar a atualização do serviço.

## 0.0.20 — prática, backup e revisão participativa — 2026-12-21

- A tela inicial agora apresenta a proposta do acervo, um atalho de gravação e acesso destacado aos cantos offline, com novo tratamento de cartões e tipografia.
- Implementados downloads retomáveis por intervalo HTTP, barra percentual, validação SHA-256 e até três tentativas automáticas em falhas temporárias. A fila de gravações pendentes permanece registrada no aparelho.
- Adicionada lista pessoal de prática, além dos favoritos, repetição A–B, velocidade e tamanho de letra configurável.
- Adicionado medidor ao vivo do nível captado pelo microfone, sem enviar amostras adicionais ao servidor.
- Adicionado backup local das gravações com AES-GCM e derivação de chave por PBKDF2. A senha não é salva. A restauração ignora gravações já existentes e não publica automaticamente itens recuperados.
- Adicionada sugestão de correção no player. Ela vai para uma fila de revisão no painel, sem alterar a transcrição publicada.
- Mantidos revisão da transcrição, autorização antes do compartilhamento, créditos e ajustes de acessibilidade.

## 0.0.19 — favoritos, repetição de trecho e acessibilidade — 2026-12-21

- Adicionada lista local de favoritos com filtro na aba Cantos. A escolha permanece salva neste aparelho.
- O player permite marcar o início e o fim de um trecho e repetir a passagem para estudo, além dos controles de repetição integral e velocidade que já existiam.
- Incluídos ajuste de tamanho das letras, botões com áreas maiores, foco visível e respeito à preferência de movimento reduzido.
- Quando a sincronização falha, a aba Cantos mostra uma ação explícita para tentar novamente. Os downloads continuam validados por SHA-256 antes de serem considerados disponíveis offline.
- Reorganizada a hierarquia visual de cartões, player e controles, preservando a paleta verde e dourada e o cabeçalho aprovado.
- A orientação de gravação, o consentimento, a transcrição no servidor com revisão e o karaokê sincronizado já faziam parte da versão anterior e foram mantidos.
- A fila de envio continua sequencial e os downloads não retomam bytes parciais após interrupção. Backup criptografado e fluxo de sugestão administrativa ainda não foram incluídos nesta versão.

## 0.0.18 — conta mais clara, karaokê e referências — 2026-12-20

- O botão Sair confirma visualmente o encerramento da sessão e o indicador de conta desaparece sem atraso perceptível.
- Ouvir e baixar o catálogo não exige login. O formulário de conta fica recolhido e distingue entrar de criar conta.
- O player destaca a linha da letra correspondente ao tempo do áudio, quando há versos transcritos e revisados.
- Foram adicionadas duas referências externas para cada grupo pedido: Tranca Ruas, Maria Mulambo, Exu e Tata Caveira. Os links abrem as fontes e não copiam nem baixam áudio de terceiros.
- A solicitação ao Gemini orienta explicitamente a reconhecer “Exu” e os nomes rituais, preservando palavras realmente cantadas e evitando completar trechos incertos. A correção local trata “show” como Exu apenas em contexto ritual ou quando for a única palavra, preservando o token original para revisão.
- A transcrição real ainda precisa ser avaliada com a gravação específica que produziu o erro. Não há essa amostra de áudio neste espaço de trabalho.

## 0.0.17 — correção de reprodução e atualização segura — 2026-12-20

- Removida a permissão `REQUEST_INSTALL_PACKAGES` e o uso do `PackageInstaller` para autoatualização. A tela de atualização agora abre o download no navegador, mantendo a decisão de instalação no Android.
- Liberada no WebView somente a rota HTTPS de áudio do domínio de cantos. As demais requisições web continuam bloqueadas.
- Restaurado o player na aba Cantos, com controles de reprodução, busca, repetição, ordem aleatória, velocidade e exibição de letra disponível.
- A sincronização verifica existência e SHA-256 do áudio local antes de afirmar que o aparelho está atualizado, e atualiza a lista local após o download.
## 0.0.34 — fluidez, microfone e guia de toques — 2026-12-21

- Removida a camada WebView de software que degradava a fluidez.
- O vídeo de entrada permanece acessível em caso de erro de decodificação, com ações para tentar novamente e pular.
- Restaurado o medidor de volume ao vivo para estudar o toque pelo microfone. Ele mede o nível sem guardar nem transmitir o som.
- Diferenciados os ataques do TÁ e do TUM no guia eletrônico e acrescentadas pausas entre frases na reprodução completa.
- Corrigida a sequência de 7 notas do Nagô conforme as partes publicadas na referência.
- Falhas de login mostram um aviso central com botão OK e retorno ao campo de senha.
- Compilação debug/release, navegação, sequência completa, medidor, aviso de senha e fluidez foram verificados no Samsung SM-S918B. APK 0.0.34 publicado no VPS e confirmado por GET HTTPS.
- A verificação de publicação usa GET em vez de HEAD porque o servidor responde HTTP 501 a HEAD.
- O som de guia é sintetizado. A sequência e o equilíbrio de frequências foram ajustados e a reprodução foi verificada, mas os vídeos de referência incorporados não puderam ser escutados neste ambiente. O timbre deve ser comparado com um ogã antes de ser tratado como referência musical definitiva.

## 0.0.49
- Aba Vencimentos com data por pessoa e mês, controle automático ou manual e prazo padrão.
- Testes de permissões, isolamento de pessoas e histórico de vencimentos.

## 0.0.50
- Fluxo de abertura, autenticação e acesso ao aplicativo com validação da sessão salva.
- Abas Pontos e Mensalidade; Toques removido da navegação web e do painel inicial.
- Testes USB de login válido e inválido, navegação e correção da identificação da conta.

- Auditoria web 0.0.50: fluxo de cadastro, login, saída, navegação e vencimento validados em servidor local isolado. Textos de acesso alinhados ao APK.

## 0.0.55 — Aprendizagem

Trilha de pontos, XP, conquistas, ranking semanal e gestão compartilhados entre Android e web. Regras em docs/APRENDIZAGEM.md.
