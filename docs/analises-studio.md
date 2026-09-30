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
