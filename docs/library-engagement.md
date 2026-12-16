# Downloads e leitura da Biblioteca

Migration: `20260929000000_library_engagement`. Aplicar com `npx prisma migrate deploy` no deploy autorizado. Não faz backfill de métricas antigas; `pt_posts.views` legado permanece intacto.

## Métricas

- Downloads: solicitações autenticadas após gerar acesso à versão autorizada. Não comprovam transferência concluída. O requestId UUID impede duplicação em retries. Abrir no leitor não conta como download.
- Aberturas: sessões iniciadas após uma página renderizada ficar visível. Reabrir o documento cria outra sessão; quantidade de pessoas usa usuários distintos.
- Leitura iniciada: ao menos 15 segundos ativos acumulados pelo usuário na mesma versão.
- Página consultada: ao menos 30 segundos ativos naquela página, acumulados por usuário e versão.
- Percorreu todo o PDF: todas as páginas da mesma versão foram consultadas. Não comprova compreensão. O tempo salvo anteriormente é preservado; a classificação usa o critério atual de 30 segundos por página.
- Totais do Studio: aberturas/downloads somados; pessoas/leitores/percurso completo contam usuários distintos em qualquer versão. Não se combinam páginas de versões diferentes para concluir uma versão.
- Comentários: comentários e respostas não ocultos, usando a persistência existente.

## Coleta e limites

O leitor exige página renderizada, janela com foco, aba visível e ao menos 25% da área visualizável da página dentro do leitor e da tela. Pausa após 60 segundos sem interação e ignora saltos do relógio acima de 2,5 segundos. A amostragem é de 1 segundo; checkpoints cumulativos a cada 10 segundos e ao ocultar/sair. Perda de foco, troca de aba e saída da página suspendem explicitamente o relógio; ao retornar, uma nova amostra inicia a contagem sem acrescentar o intervalo em segundo plano. Dados recentes podem se perder se o navegador for encerrado abruptamente. Não há rastreamento de leitura fora da interface web.

Cada sessão pertence a um usuário, documento e versão. Sequência crescente e bloqueio transacional tornam checkpoints idempotentes. O servidor limita o incremento ao tempo decorrido e a 30 segundos por checkpoint. Sessões duram no máximo 4 horas. O número de páginas é obtido do PDF no servidor e armazenado na versão, nunca aceito do cliente. O início de sessões é limitado a dez por minuto por usuário/documento.

Rotas verificam sessão e publicação/classificação ativa em todas as atualizações. Versões antigas e arquivos indisponíveis não aceitam novos registros. Os acessos feitos pelo Studio não são coletados. O switch Leitura contínua empilha as páginas e acompanha a página com maior área visível. Somente a página ativa e já renderizada acumula tempo; páginas preparadas fora da tela não entram na contagem. Alternar os modos mantém a página atual. Métricas são sinais de uso do navegador, não um mecanismo antifraude ou certificação de leitura.

Metadados das versões e métricas permanecem mesmo após a limpeza de binários ou arquivamento. Novas tabelas têm chaves estrangeiras com exclusão restrita para documento/versão. Não alteram comentários nem métricas dos vídeos.

## Validação local

- `node --conditions=react-server --import tsx --test tests/library/engagement.test.ts`
- Definir `LIBRARY_TEST_DATABASE=1` e executar `node --env-file=.env.local --conditions=react-server --import tsx --test tests/library/engagement-database.test.ts` apenas em `academia_local`.
- `artifacts/library-engagement-ui-check.mjs`: upload real de PDF/capa, leitura e downloads; limpa exclusivamente seus registros e objetos temporários.
