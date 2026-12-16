# Análises de arquivos

A aba Análises usa as sessões, downloads e comentários já existentes. Não
requer migration. A API `/api/studio/library/[id]/analytics` exige permissão
de Studio, recusa documentos excluídos e não usa cache público.

Períodos: 24 horas, 7 dias e 28 dias, com as mesmas janelas das análises de
vídeos. Gráfico por hora em 24h; por dia de São Paulo nos demais períodos.
Datas de criação no intervalo [início, fim) determinam os eventos incluídos.
Comentários incluem respostas visíveis; ocultados não entram na contagem.
Downloads representam solicitações, não transferências concluídas.

A lista inclui quem abriu, baixou ou comentou e tem 20 pessoas por página,
ordenadas por última atividade decrescente e ID como desempate. Nomes ausentes
usam o ID como fallback. O resumo não muda ao paginar.

Leitura é uma estimativa das **sessões abertas no período**, pois a telemetria
atual armazena snapshots cumulativos, não eventos de tempo por hora. Tempo
ativo soma essas sessões. Páginas são agregadas por pessoa e versão; nunca
se combinam páginas de versões distintas. A situação na linha refere-se à
última versão consultada nas sessões selecionadas. Os totais de leitores e
PDFs percorridos contam pessoas distintas que atingiram o critério em qualquer
versão selecionada. Não equivalem a comprovação de leitura/compreensão.

Critérios existentes: 15 segundos ativos para leitura iniciada; 30 segundos
em cada página para PDF percorrido. O gráfico usa apenas eventos com data
conhecida (abertura, download, comentário), sem inventar datas de conclusão.

Leitura inicial no Server Component ao abrir a aba; filtros e paginação via
hook TanStack Query, chave isolada por arquivo/período/página. Sem polling.
