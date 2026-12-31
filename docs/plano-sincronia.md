# Plano de prevenção de falhas no karaokê

1. Identificar cada áudio pelo SHA-256 e manter a revisão de metadados. O player consulta a revisão publicada ao abrir um canto sincronizado e conserva o áudio local para uso offline.
2. Separar transcrição, alinhamento e aprovação. Tempos estimados não representam validação por escuta. Revisar trechos com nomes próprios, refrões repetidos e intervalos instrumentais.
3. Antes de publicar, validar limites, ordem e sobreposição dos tempos. Comparar com uma referência de reconhecimento independente quando disponível. Divergências devem passar por escuta humana.
4. Guardar a revisão anterior e usar If-Match ao salvar para impedir sobrescritas concorrentes. Nunca substituir automaticamente uma letra revisada por uma saída de IA.
5. Rodar a auditoria após alterações de áudio ou letra e testar reprodução online, offline, avanço e retorno no Android e no navegador. Confirmar a revisão efetivamente servida.
6. Registrar métricas sem publicar áudio, letras ou credenciais nos logs. Revisar os alertas antes de considerar um canto sincronizado.

A auditoria de tempos e a concordância entre modelos ajudam a localizar falhas. A precisão de palavras cantadas e nomes religiosos exige conferência auditiva.

## Revisão no painel

Em desenvolvimento, a edição de um canto permite selecionar o verso, ouvir o trecho e marcar início e fim. O salvamento rejeita sobreposições e invalida tempos por palavra quando o verso é alterado. A revisão auditiva continua necessária.
