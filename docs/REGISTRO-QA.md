# Registro de validação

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

| Verificação | Resultado |
|---|---|
| Arquivos de origem | 18 arquivos, 14 hashes SHA-256 distintos. |
| Conversão e transcrição | 14 MP3 e 14 transcrições. Dez pelo serviço Gemini e quatro pelo Whisper local. Os versos automáticos precisam de revisão auditiva. |
| Duplicação | O áudio de Lei da Inquisição é idêntico ao já publicado, após decodificação PCM. Evitada uma segunda cópia. |
| Publicação | 13 novos registros com versos retornaram corretamente pela API. Os 13 áudios responderam HTTP 206 a uma leitura parcial. |
| Registro existente | Atualização administrativa concluída. A API confirmou 22 versos em Lei da Inquisição. |

## App web 0.0.41 — download Android — 2026-12-24

| Verificação | Resultado |
|---|---|
| Sintaxe (`pwa.js`, demais JavaScripts mobile) | Aprovada com `node --check`. |
| Botão Android no HTML e detector de plataforma | Conferidos; a lógica busca `latest.json` e restringe o destino ao mesmo domínio e a `/updates/`. |
| Manifesto APK | HTTP 200; informa versão 0.0.39 e URL pública do APK. |
| Site publicado | `/mobile/`, `pwa.js` e `sw.js` responderam HTTP 200. APK não foi alterado. |
| Teste em aparelho Android | Ainda não executado; a lógica de detecção foi validada por inspeção, sem simulação de user agent no dispositivo. |

## App web instalável 0.0.40 — 2026-12-24

| Verificação | Resultado |
|---|---|
| `node --check` em `browser-bridge.js`, `pwa.js` e `sw.js` | Aprovada. |
| Rotas `/`, `/mobile/`, manifesto, service worker, scripts e ícones | Responderam HTTP 200 no VPS após publicação. |
| Gravação, importação e transcrição | Implementadas via MediaRecorder/Web Audio e endpoint HTTPS. Requerem permissão; funcionamento específico em iPhone ainda precisa de validação em aparelho. |
| Instalação no iOS | Instrução e botão incluídos: Safari → Compartilhar → Adicionar à Tela de Início. Não é possível o site confirmar a instalação pelo usuário. |
| Catálogo | `GET /api/catalog` respondeu HTTP 200 após publicação. |
| Sincronização e offline | Implementados com SHA-256, IndexedDB e service worker; uso offline completo não foi testado em aparelho. |
| Publicação no VPS | Concluída. Primeira tentativa encontrou permissões insuficientes para o usuário do serviço; corrigido com leitura pública dos arquivos do site, republicado e validado. |
| APK | Não alterado; permanece 0.0.39. |

## Player de Cantos — variação imersiva com palavra ativa

| Verificação | Resultado |
|---|---|
| Sintaxe JavaScript (`app.js`) | Aprovada com `node --check`. |
| Compilação Android debug | `:app:assembleDebug` aprovada. O Gradle apresentou avisos já existentes de versão SDK XML e `extractNativeLibs`, sem falha. |
| Prévia visual móvel | Aberta no Chrome em viewport 390 × 844, usando o CSS do app; palco central, brilho na palavra atual, forma de onda e controles aparecem corretamente. |
| Instalação e toque em aparelho | Não executados: `adb devices` não encontrou aparelho conectado. |
| Publicação | Pendente; esta alteração não foi enviada ao VPS nem ao APK publicado. |

## APK 0.0.39 — preparação de publicação

| Verificação | Resultado |
|---|---|
| Build Android release | Aprovado com `:app:assembleRelease`. |
| Assinatura | SHA-256 do certificado igual ao APK 0.0.36 (`fe997db3ca62bd2ba5dc2aa916c2ee280899dc7a8f7abbb140846b501bdad4e3`). |
| Tamanho e hash do APK | 50.985.517 bytes; SHA-256 `30f568e0a3a4b3e308fc4635731bb544becc72ea478f2651bcae9c9962211e75`. |
| Manifesto e site | Pacote contém `latest.json` 0.0.39 e `index.html` com link estático 0.0.39. O site também atualiza o botão com base no manifesto. |
| VPS | Ainda público em 0.0.36. A autenticação SSH é por senha e não existe chave pública autorizada disponível nesta sessão; o script de envio está pronto para execução local. |

## Serviço de transcrição Gemini — implementação local — 2026-12-23

| Verificação | Resultado |
|---|---|
| Sintaxe Python e JavaScript | Aprovada. |
| Testes do servidor | 10 testes executados, 7 aprovados e 3 ignorados porque ffmpeg não está instalado no ambiente. Nenhuma falha. |
| Chaves e painel | Teste simulado cobre acesso apenas administrativo, resposta mascarada, chave principal/reserva e remoção. Chaves de teste são fictícias. |
| Modelo e timestamps | Teste simulado cobre Gemini Transcribe 1, português do Brasil, vocabulário da casa e horários por palavra. Nenhum áudio foi enviado ao Google neste teste. |
| Áudios para avaliação | `Casa de Exu.wav`, 36,68 s, 1.173.804 bytes. `Defuma com as ervas da Jurema.wav`, 57,02 s, 1.824.684 bytes. Estão em `tmp/transcricao-openai/`. |
| Transcrição real comparativa | Pendente de publicar a mudança e cadastrar chaves Gemini válidas no painel. |
| Publicação no VPS | Pendente. |

## Serviço de transcrição OpenAI — 2026-12-23 — implementação local

| Verificação | Resultado |
|---|---|
| Testes do servidor | 10 testes executados, 7 aprovados e 3 ignorados porque ffmpeg não está instalado no ambiente. Nenhuma falha. |
| Sintaxe do painel web | `node --check servidor/web/app.js` aprovado. |
| Acesso à chave | Teste cobre restrição a administrador, resposta mascarada e remoção da chave. A chave de teste é fictícia. |
| Requisição ao GPT-Transcribe | Teste simulado confirma endpoint, modelo, dicas de termos, idioma e formação dos versos. Nenhum áudio foi enviado à OpenAI nesse teste. |
| Áudios publicados baixados | `Casa de Exu.wav`, 36,68 s, 1.173.804 bytes. `Defuma com as ervas da Jurema.wav`, 57,02 s, 1.824.684 bytes. Arquivos ficam em `tmp/transcricao-openai/` e não entram no APK. |
| Comparação GPT com os dois áudios | Pendente. Não há chave OpenAI configurada disponível para esta execução. As transcrições atuais do catálogo foram consultadas como referência. |
| Publicação da alteração no VPS | Pendente. O código alterado está local. |

A transcrição atual de **Casa de Exu** tem segmentos unidos e grafia corrompida, incluindo “paraede”. O fluxo GPT usa `gpt-transcribe`, com termos de contexto, e mantém palavras/versos para revisão. Como os tempos são estimados no nível do verso, o teste sonoro e a comparação de qualidade continuam necessários após configurar a chave.

## 0.0.34 — publicada e verificada

- Corrige a lentidão causada por renderização WebView em software.
- Mantém o vídeo de abertura quando a decodificação falha e conserva as ações de pular e tentar de novo.
- Restaura detector de volume ao vivo na aba Toques. O medidor não grava nem envia áudio.
- Reforça a diferença entre ataques TÁ e TUM e coloca pausas entre as frases do áudio de estudo completo.
- Ajusta a frase de 7 notas do Nagô conforme a referência textual.
- Erro de autenticação deve abrir aviso curto e permitir nova tentativa.

### Testes e resultados

| Teste | Resultado |
|---|---|
| Compilação debug e release | Aprovado, Gradle terminou sem erro |
| Abrir, pular e trocar de aba durante abertura | Aprovado no Samsung SM-S918B; vídeo e botão Pular visíveis, toque em Toques navegou normalmente |
| Navegar pelas seis abas, incluindo ida e volta de Toques | Aprovado; Gravar, Cantos, Toques, Acervo, Att. app e Início responderam |
| Selecionar variações e reproduzir partes e completo | Aprovado em verificação de interface; completo exibiu 12 batidas/3 frases, entrou em reprodução e retornou ao estado parado |
| Ativar detector, medir entrada e parar sem salvar gravação | Aprovado; mediu 28% no teste e parou. Estado de gravação permaneceu falso e contagem de gravações permaneceu em 2 |
| Erro de senha e retorno ao formulário | Aprovado por simulação controlada do evento de credenciais inválidas; diálogo exibiu aviso e OK fechou/focou senha. Login remoto inválido não foi enviado |
| Fluidez no Android por contagem de frames | Aprovado na rolagem observada: 272 frames, 3 janky frames (1,10%), percentil 90 de 8 ms, 95 de 9 ms e 99 de 11 ms |
| Publicar APK e validar índice HTTPS | Aprovado; o VPS confirmou `latest 0.0.34` e SHA-256 `c616932e1fcbcd34b88b125aab1070d190a2312641d50df1fbeccb00b33e71fb`. GET HTTPS do APK respondeu 200 e transferiu 50.984.409 bytes. O teste original por HEAD respondeu 501 e foi substituído por GET no script |

### Limites da verificação sonora

O guia TÁ/TUM é síntese eletrônica. O teste confirmou a reprodução programada e o realce de frequências, sem avaliação auditiva objetiva do timbre num atabaque real. O texto de referência pública foi consultado, mas os vídeos incorporados no site não estavam acessíveis para audição neste ambiente. As frases e pausas são material didático sujeito às variações de cada casa.

### Artefatos

- APK release: `releases/ase-kwe-kesan-0.0.34.apk`
- Manifesto local de atualização: `servidor/updates/latest.json`
- Envio autenticado: `implantacao/v0.0.34/Enviar APK 0.0.34.bat`

## Histórico de causa conhecida

Na 0.0.33, o `WebView` era explicitamente configurado com `LAYER_TYPE_SOFTWARE`. Isso podia deixar rolagem e animações lentas. A mesma versão também mostrava no treino de atabaque uma mensagem de recurso futuro no lugar do medidor. Ambos foram identificados para esta correção.

## 0.0.36 — Gemini e APK Android

| Verificacao | Resultado |
|---|---|
| Testes do servidor | 11 executados, 8 aprovados, 3 ignorados por falta de ffmpeg; nenhum falhou. |
| JavaScript do painel | `node --check servidor/web/app.js` aprovado. |
| Build Android release | `:app:assembleRelease` aprovado com JDK 17. Avisos existentes de SDK XML e `extractNativeLibs` não interromperam o build. |
| Metadados APK | `br.com.mestreoga.coequecan`, versionCode 36, versionName 0.0.36, 50.984.409 bytes. |
| Assinatura | `apksigner verify` aprovado. Certificado SHA-256 igual ao da 0.0.34, preservando atualizacao por cima. |
| Teste no aparelho | Não realizado nesta execução. O ADB mostrou apenas `emulator-5554` offline. |
| Transcrição de áudio real | Após a chave Gemini ser atualizada no painel, os dois WAV retornaram HTTP 200 em 5,6 s e 5,5 s, com `gemini-transcribe-1` e tempos por palavra. Casa de Exu corrigiu “paraede” para “parede” e reconheceu Exu. Defuma/Jurema reconheceu as estrofes principais, mas a linha de alecrim/alfazema segue ambígua e precisa de revisão auditiva. |
| Envio APK | Publicado e confirmado pelo script; `latest.json` remoto aponta para 0.0.36. GET HTTPS retornou 200, 50.984.409 bytes e SHA-256 igual ao manifesto. |
| Publicacao Gemini | O servico/painel respondeu pela nova versao e a rota administrativa retornou 401 sem login. O script imprimiu OK e depois retornou erro de limpeza por CRLF. O arquivo local foi normalizado para LF. |


## 0.0.37 — DeepSeek como reserva (publicação pendente)

| Verificação | Resultado |
|---|---|
| Python e JavaScript | `py_compile` e `node --check` aprovados. |
| Suíte do servidor | 11 testes executados, 8 aprovados e 3 ignorados por falta de ffmpeg. Nenhuma falha. |
| Proteção e mascaramento da chave DeepSeek | Testes simulados confirmam acesso somente administrativo e que a chave não aparece na resposta. |
| Fallback | Quando Gemini falha, teste simulado confirma chamada à DeepSeek e identificação do motor `deepseek-asr`. |
| Pedido ASR | Teste confirma endpoint oficial, autorização Bearer e multipart `file`. |
| Limites DeepSeek | Testes simulados cobrem duração máxima de 120 segundos e tamanho máximo de 8 MiB. |
| Teste real DeepSeek | Pendente de cadastrar a chave DeepSeek pelo painel após a publicação. |
| Publicação | Pendente. O APK não muda. |


## 0.0.38 — Qwen como principal

| Verificação | Resultado |
|---|---|
| Python e JavaScript | `py_compile` e `node --check` aprovados após a atualização Qwen. |
| Suíte do servidor | 12 testes, 9 aprovados e 3 ignorados por dependências locais ausentes. Nenhuma falha. |
| Qwen simulado | Endpoint regional, bearer token, modelo, idioma português, contexto de nomes rituais e tempos por palavra aprovados. |
| Prioridade e fallbacks | O teste confirma chamada Qwen antes de Gemini. Os testes existentes confirmam sequência Gemini e DeepSeek. |
| Painel | Campos de chave, workspace, região, status mascarado e envio de configuração adicionados. Rota administrativa continua protegida. |
| Página pública | Cartão de download antes do login, link versionado pelo `latest.json` e estilo responsivo. Teste HTTP confirma o cartão e a rota do manifesto. |
| Teste real Qwen | Pendente de cadastrar uma chave e workspace Alibaba Cloud válidos no painel após a publicação. |
| Publicação | Pacote do servidor pronto. Aguarda autenticação SSH para publicar. APK e catálogo não serão enviados. |


## Investigação de transcrição de 28 segundos — 2026-12-23

| Verificação | Resultado |
|---|---|
| Áudio publicado | `Casa de exu`, WAV de 899.884 bytes, duração medida de 28,12 s. A gravação permanece com sinal até o trecho final. |
| Reenvio integral à rota `/api/transcribe` | HTTP 200 em 8,79 s. O serviço retornou `gemini-transcribe-1`, texto completo em 7 linhas e timestamps entre 0,56 s e 27,88 s. |
| Comparação com o texto já salvo | As sete linhas transcritas coincidem. A letra começa em “Na casa de Exu…” e inclui o final “Exu mora na encruzilhada.” Não foi reproduzido corte ou perda de estrofe. |
| Interpretação da exibição | A tela de gravação destaca a linha atual e mostra anterior/próxima como karaokê. Isso pode parecer que a letra está dividida, embora a resposta completa esteja salva. |
| Motor ativo no servidor | A resposta ao vivo identificou Gemini. Este teste não exercitou Qwen, pois o endpoint em produção ainda não retornou `qwen-audio-3.1-asr-flash`. |

### Revisão do canto Dói, dói, dói

- Áudio original de 164,917 s preservado, SHA-256 conferido.
- Comparados dois modelos locais de reconhecimento. A abertura foi revista e os tempos foram estimados com âncoras por palavra.
- Validador da API aceitou os 22 versos. PATCH administrativo retornou revisão 4, confirmada por consulta pública.
- A precisão dos versos e das palavras ainda depende de revisão auditiva humana.

### 0.0.64 — Catálogo e escutas

- 16 áudios ativos baixados da biblioteca autorizada e conferidos por SHA-256. Após a revisão, 16 de 16 cantos tinham versos e os hashes dos áudios permaneceram iguais.
- Um canto sem versos recebeu transcrição automática. Os outros conservaram o texto e receberam ajustes de tempo quando houve correspondência suficiente. 145 versos ficaram para revisão auditiva; tempos automáticos são estimativas.
- Testes cobrem escuta integral, saltos, isolamento de conta, repetição, XP e insígnia. O servidor exige cobertura mínima de 95% e tempo compatível. Escutas offline não pontuam sem conexão.
