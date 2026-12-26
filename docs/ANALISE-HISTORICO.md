# Asé Kwe San — análise do histórico e continuidade

## Objetivo do projeto

Criar o aplicativo Android do barracão Asé Kwe San, com pontos cantados e cantigas de ritos, usando interface colorida baseada nas referências aprovadas. A biblioteca musical é a função principal, com área secundária para toques de atabaque.

## O que ficou registrado

- O usuário pediu um primeiro APK de teste para avaliar o aplicativo.
- Antes do desenvolvimento Android, foi proposto um protótipo interativo para testar botões e fluxo.
- Uma proposta anterior usou o nome “Mestre Ogã — Coê Queçan”. O usuário corrigiu essa proposta e definiu Asé Kwe San como nome do aplicativo. Não usar o nome anterior na interface. Ritmo sintético, letras sincronizadas e indicação das mãos são ideias de demonstração, não conteúdo real.
- O usuário pediu que a interface siga o visual colorido da primeira referência e que os pontos cantados apareçam como prioridade.
- O usuário pediu que os toques de atabaque fiquem numa aba própria, como opção secundária, sem receber prioridade visual.
- Também foi pedido um visual de segunda tela do APK que permita explorar a lista de todos os toques.
- Foi definida uma meta de catálogo inicial de 1.200 faixas e uma meta futura de até 3.000. A conversa reconhece que isso não significa que essas gravações já estejam disponíveis.
- O limite de 200 MB se refere ao armazenamento das músicas, e não ao tamanho total do aplicativo.
- A qualidade sonora dos pontos e dos atabaques deve ser preservada. O histórico discutiu testar Opus a 32, 48 e 64 kbps com gravações reais, em vez de presumir que um bitrate atende todos os materiais.
- O usuário pediu download das músicas, transcrição da voz, conversão da letra em karaokê, README, registro de progresso e versões incrementais.
- A versão 0.0.1 foi indicada como primeiro marco de organização. A versão 0.0.2 foi associada à avaliação de uma versão com karaokê.
- Uma tentativa anterior de conexão ao computador falhou. O histórico relata três gravações encontradas no Wikimedia Commons, descritas como CC BY 3.0, e não centenas de arquivos.
- Houve criação de uma animação de abertura a partir de uma imagem aprovada. O histórico registra vídeo vertical 9:16, duração de 3 segundos, 60 FPS, antes da tela de login, com o nome “ASÉ KWE KESAN” preservado. Os arquivos foram apresentados como `ase_kwe_kesan_revelacao.mp4` e `ase_kwe_kesan_revelacao.gif`. Eles ainda não foram localizados nesta pasta.

## Avaliação do trabalho anterior

O histórico continha decisões úteis de produto e peças visuais, mas não comprovava uma base Android compilável. Nesta continuação, foi criado e compilado um APK Android 0.0.2. A conexão ao computador anterior falhou e somente três gravações foram reportadas. A transcrição, o catálogo completo, o licenciamento e a integração das animações seguem pendentes. O APK atual é uma demonstração funcional da interface e do sincronismo de ritmo sintético, sem música real.

## Melhorias necessárias

1. Estabelecer uma única fonte de verdade para requisitos, decisões, fontes de áudio, créditos e progresso. Esta pasta passa a cumprir esse papel.
2. Separar fatos confirmados de metas e exemplos. Os 1.200 e 3.000 são objetivos de catálogo, não arquivos disponíveis.
3. Criar um inventário por faixa com título, tradição/casa quando autorizado, idioma, autoria, fonte, licença, atribuição, arquivo original, formato derivado, transcrição e status de revisão.
4. Respeitar o licenciamento e a atribuição. Verificar cada página de origem e as condições de redistribuição e uso comercial antes de empacotar áudio.
5. Medir qualidade com gravações e dispositivos reais. Avaliar Opus por conteúdo e audição, registrar duração e tamanho e calcular o custo real do catálogo. Preservar originais autorizados.
6. Produzir transcrições revisáveis. Indicar trechos incertos e obter revisão humana, especialmente para línguas e termos rituais. Sincronização de karaokê depende de transcrição validada.
7. Validar navegação, acessibilidade, funcionamento offline, estados vazios, busca e apresentação dos créditos antes de ampliar o acervo.
8. Manter versões reproduzíveis. Cada marco precisa registrar comportamento incluído, limitações e teste realizado.

## Escopo da versão 0.0.2

O arquivo `prototype/index.html` explora a biblioteca, busca, categorias, detalhe de faixa, seção secundária de atabaques e sincronismo demonstrativo de karaokê. O APK implementa esses fluxos em telas Android nativas e inclui uma faixa externa sob CC BY 3.0, atribuída ao autor e à fonte. A reprodução sintética e as sílabas de teste não representam canto ou fundamento real. Ainda não há gravações próprias do Asé Kwe San.

## Escopo da versão 0.0.3

Foi adicionada uma aba “PDFs”. Ela importa vários documentos usando o seletor do Android, guarda cópias no armazenamento privado do aplicativo, permite busca por nome e renderiza uma página por vez ajustada à largura do celular. A biblioteca não exige conexão e os PDFs pessoais ficam fora do APK para que o pacote de instalação permaneça pequeno. A pasta de projeto não continha PDFs para importar durante este trabalho.

## Pendências para próximas iterações

- Localizar e copiar para esta pasta, quando disponíveis, as imagens aprovadas e os arquivos MP4/GIF da abertura.
- Confirmar logotipo, paleta e tipografia a partir das imagens originais do Asé Kwe San.
- Confirmar se login é realmente necessário e quais dados serão solicitados.
- Definir se downloads ficam no aparelho, se haverá sincronização e quais são as necessidades de funcionamento offline.
- Confirmar se letras e áudios poderão ser compartilhados e quais metadados precisam acompanhar cada faixa.
- Confirmar se a experiência guiada deve indicar as mãos e sincronizar letras.
- Tecnologia Android da primeira compilação: Java nativo com Android SDK, sem dependências de interface externas. A versão mínima configurada é Android 6 (API 23). Reavaliar se os requisitos do produto mudarem.
- Fazer avaliação de armazenamento e qualidade com o conjunto de gravações autorizadas.

## Próxima sequência recomendada

Identificar as três gravações mencionadas no histórico e verificar as respectivas permissões de redistribuição. Depois, integrar um primeiro conjunto aprovado no APK, mostrar créditos e testar a reprodução offline.
