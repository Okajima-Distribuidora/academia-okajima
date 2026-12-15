# Análises do Studio

O dashboard e a aba de análises do vídeo compartilham filtro, gráfico e tabela
de espectadores. O acesso à API exige administrador.

- Períodos: últimas 24 horas, 7 dias ou 28 dias. Usam 24, 168 ou 672 horas
  agrupadas em blocos horários, incluindo a hora atual incompleta. O início
  coincide com o primeiro bloco; o fim é o instante da consulta. Em 7 e 28
  dias, os blocos são agrupados por dia no fuso de São Paulo.
- Os dados são buscados ao abrir/recarregar a tela ou mudar período/página.
  Não há polling nem atualização automática por foco ou reconexão.
- Visualizações vêm de `views`; tempo assistido vem de
  `academy_video_watch_hourly`. Os totais do gráfico são do período, não os
  contadores históricos de `videos.views`.
- O dashboard considera vídeos públicos, aprovados e prontos; a análise
  individual inclui o histórico do vídeo privado, mas não vídeos excluídos.
- O contador de vídeos publicados usa `ready_at`, incluindo privados, não
  listados e shorts, sem incluir excluídos. A visibilidade atual não apaga
  a publicação. Durações curtas são exibidas em segundos/minutos, sem
  arredondar para zero horas.
- A tabela une eventos de visualização, tempo assistido e progresso. Cada
  par pessoa/vídeo ocupa uma linha; a contagem de pessoas é distinta por usuário.
  Eventos sem usuário identificado entram nas visualizações, não nessa contagem.
- A paginação consulta 20 linhas por vez. O filtro de período volta à página 1.
- Tempo assistido é do período. Posição de retomada e conclusão são o estado
  atual em `academy_video_progress`, não uma reconstrução histórica.
- Sem telemetria de tempo ou progresso, a tabela mostra "Sem registro".
  Não inferimos conclusão a partir do tempo assistido ou da posição máxima.
- Último acesso considera o progresso atual e a última visualização no período.
- Não são alterados dados do Vimeo, sessões de reprodução ou contadores.

## Engajamento

A aba consulta `/api/studio/engagement`, com autorização de administrador,
ao abrir ou mudar formato ou período, sem polling. A chave do cache inclui
formato, período e datas personalizadas; o cancelamento usa o signal do
TanStack Query. Os seletores usam Select do shadcn/Base UI.

- Em “Todo o período”, os indicadores são acumulados: curtidas e avaliações negativas atuais,
  comentários visíveis, respostas visíveis e pessoas distintas entre essas
  interações. Aprovação = curtidas / (curtidas + avaliações negativas);
  sem avaliações, mostra “—”.
- Só entram vídeos públicos, aprovados, prontos e não excluídos, sem filmes
  ou transmissões ao vivo. Respostas herdam a visibilidade do comentário raiz.
  Comentários vazios não entram. Cada pessoa é contada uma vez, mesmo que
  tenha várias interações ou avalie vários conteúdos.
- Períodos predefinidos: últimas 24 horas, 7, 28 ou 90 dias, até o instante
  da consulta. O personalizado usa dias inclusivos no horário de Brasília,
  a partir de 2020, sem datas futuras; o dia atual termina no instante da consulta.
  A API valida datas inexistentes e intervalos invertidos. Aplicar confirma
  o intervalo; cancelar mantém o filtro anterior.
- Comentários usam `comments.time`; respostas usam `created_at`; reações
  usam `updated_at`. As reações são avaliações atuais registradas ou alteradas
  no intervalo, não um histórico reconstruído de mudanças. Essa distinção
  aparece na interface. Os mesmos limites filtram indicadores, ranking e lista.
- O ranking traz até 10 conteúdos, por curtidas + comentários + respostas,
  com desempate pelo ID decrescente. Avaliações negativas entram na aprovação,
  sem aumentar o ranking. Os 8 comentários recentes incluem respostas.
- Reações vêm de `academy_video_reactions`; não somamos novamente
  `likes_dislikes` nem contadores legados. A migration já importou as curtidas.
  Os timestamps dessa importação não representam as datas originais.
- Não há gráfico histórico de reações: alterações e remoções substituem
  o estado anterior. Compartilhamentos ainda não possuem
  telemetria; não são apresentados como zero.
- O resumo do último vídeo usa curtidas atuais e comentários visíveis reais.
  Esta implementação só adiciona leituras; não exige migration.

Validação: `node --conditions=react-server --import tsx --test tests/studio/engagement.test.ts`.
O teste `tests/studio/engagement-database.test.ts` exige
`ENGAGEMENT_TEST_DATABASE=1`, `.env.local` e `academia_local` em localhost.
As fixtures e alterações de visibilidade ficam em uma transação revertida.
