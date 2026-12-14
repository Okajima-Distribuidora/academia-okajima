# Privacidade automática de vídeos sem categoria

Vídeos comuns sem vínculo com uma subcategoria ativa de uma categoria ativa
ficam privados (`videos.privacy = 1`). Shorts continuam com sua própria regra
de visibilidade, sem exigir categorias.

- Uploads novos começam privados.
- O servidor recusa Público e Não listado enquanto faltar classificação ativa.
- Remover a última classificação, desativar a subcategoria ou desativar sua
  categoria torna o vídeo privado na mesma transação. O catálogo usa uma trava
  compartilhada para serializar essas operações com alterações de visibilidade.
- Adicionar ou reativar uma categoria não publica o vídeo automaticamente;
  publicar continua sendo uma decisão explícita no Studio.
- O catálogo público também exige uma categoria ativa ao consultar os vídeos.
- Cada mudança automática gera `visibility:auto-private-no-category` na auditoria,
  com a privacidade anterior. Nenhum vídeo ou histórico de reprodução é excluído.

O Studio mostra “Privado · sem categoria”, explica a regra e desabilita Público
e Não listado nessas condições. O bloqueio também é aplicado na API e nas ações
do servidor, independentemente da interface.

A migration `20261214000000_private_uncategorized_videos` corrige os registros
existentes com auditoria, em transação, sem alterar Shorts nem vídeos excluídos
ou cancelados. Pode ser aplicada antes do código novo. Repetir o backfill não
produz novas alterações ou eventos para vídeos que já estejam privados.
