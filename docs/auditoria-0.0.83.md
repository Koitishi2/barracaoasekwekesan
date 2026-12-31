# Auditoria local 0.0.83

## Microfone
Corrigido o ciclo de permissão Android durante a abertura do detector. A permissão não interrompe o monitor antes da resposta. O treino mostra o volume no navegador e no Android. A interface web trata recusa, cancelamento e encerramento do fluxo de áudio.

## Validação
- Chrome, ambiente local isolado com conta e áudio sintéticos: navegação Início, Aprender, Gravar e Mais; abas Trilha, Playlist, Offline, Conquistas, Ranking, Perfil e Gestão.
- Player: reproduzir, pausar, repetir, anterior, próximo, aleatório, favoritos, prática, letra, A–B, repetição de verso e pulso. Playlist criada, salva e editada na base de teste.
- Gestão de mensalidade no app web e painel desktop: Resumo, Pagamentos, Pessoas, Adicionar pessoa, Vencimentos e Pix. Painel desktop também abriu Acervo, Revisões e Transcrição. No site público foram verificadas somente as abas de consulta.
- Microfone web com fluxo de áudio sintetizado: recusa de permissão, volume, cancelamento e avaliação de pulso de 99%; faixa encerrada após avaliação.
- 55 testes Python executados, 3 ignorados; testes JavaScript de atualização, backup, escuta e player aprovados. Build Android e lint aprovados, com 7 avisos e 0 erros.
- A instalação e o microfone físico Android não foram validados. Nenhum aparelho USB disponível e o emulador exige aceleração de hardware indisponível. Ações de pagamento real, exclusão real, envio de SMS e instalação do sistema não foram disparadas.

## Tamanho
O APK completo contém o modelo Vosk offline (aproximadamente 31 MiB comprimidos), bibliotecas nativas de múltiplas arquiteturas (aproximadamente 13 MiB) e recursos visuais. A versão leve de teste remove modelo e bibliotecas, mantendo gravação e transcrição pelo servidor. Sem conexão, a versão leve guarda a gravação para transcrever depois. A versão completa mantém a alternativa de transcrição offline.

Gerar a variante leve com a mesma assinatura e `gradlew :app:assembleRelease -PincludeOfflineVosk=false` dentro de android. O padrão mantém a versão completa. A variante leve é um artefato de teste e não é publicada automaticamente.
