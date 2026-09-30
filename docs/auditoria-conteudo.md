# Auditoria de vídeos e arquivos

## Tabela única

`academy_content_events` é o histórico editorial compartilhado dos dois tipos de conteúdo:

| Campo | Uso |
| --- | --- |
| id | UUID do evento |
| content_type | video ou file |
| content_id | videos.id ou pt_posts.id; não é o ID público nem o ID do Vimeo |
| action | Ação executada |
| actor_id | Usuário autenticado responsável; null para automações |
| source | studio, system ou legacy |
| metadata | JSON com campos anteriores/novos ou identificação da operação externa |
| created_at | Horário gerado no banco, com milissegundos |

Os índices atendem à linha do tempo de um conteúdo e de um usuário. Não há FK para o conteúdo ou usuário: excluir esses registros não pode apagar o histórico. O código de aplicação somente insere eventos; não há endpoint para editar/excluir o histórico. Isso não é proteção contra administradores com acesso direto ao banco.

## Cobertura

- Vídeos: create, details, categories, visibility, delete, cancelled/deleted, upload-status, presentation-sync e featured.
- Miniaturas do Vimeo: cover-upload, cover-select, cover-delete. Exclusão externa do vídeo pela tela de detalhes/lista: vimeo-delete.
- Arquivos: create, save, upload, complete (PDF ou capa, discriminados pelo upload), select-cover, remove-cover, restore, remove-version, visibility, publish, unpublish, archive, unarchive e delete.
- Automação de arquivos: upload-expired, upload-cancelled, storage-cleanup e storage-cleanup-failed. A retenção de versões aparece nas alterações de status do evento complete.
- Operações locais sem mudança editorial não geram eventos novos. Datas de atualização técnicas e telemetria não entram na comparação.

O escopo é gestão do vídeo/arquivo. Comentários, reações, visualizações, progresso, downloads, page_count técnico e o cadastro global de categorias continuam nas persistências existentes; não viram eventos editoriais. A associação de subcategorias a um conteúdo é auditada. Configurações globais do carrossel só geram eventos de conteúdo quando efetivamente mudam o destaque de um vídeo.

## Atomicidade, concorrência e identidade

A Biblioteca usa Prisma e os vídeos usam Kysely. Os dois gravam na mesma tabela. As alterações locais e o evento participam da mesma transação. O registro do conteúdo é bloqueado durante a comparação; retries/concorrrência sem mudança não repetem o evento. Falhas de auditoria abortam a alteração local.

O usuário vem da sessão, nunca de um actor_id enviado pelo cliente. O user_id do proprietário de um vídeo não é usado como autor de webhooks. Sincronizações e processamento automáticos usam actor_id=null.

`academy_library_events` foi preservada como controle operacional de idempotência dos comandos existentes. A primeira migration copia seu histórico existente, com IDs/datas originais e source=legacy, para a tabela única. Novos eventos editoriais são gravados em academy_content_events; a tabela antiga continua necessária para os requestIds antigos. Não foram inventados eventos de criação para cadastros históricos.

## Vimeo e falhas parciais

As chamadas externas não podem participar da transação MySQL. Nas operações instrumentadas com `auditVimeoChange`, o histórico recebe primeiro `ação:requested`, depois `ação` em sucesso ou `ação:failed` em erro. Os eventos têm o mesmo operationId. Um requested sem resultado indica operação a conferir, não sucesso confirmado. Falhas não guardam tokens, URLs assinadas ou mensagens brutas do provedor.

O sucesso do Vimeo e a gravação do resultado não são atômicos. Uma interrupção entre eles mantém a intenção para investigação. Retentar uma operação externa pode criar uma nova tentativa; a deduplicação de alterações locais não representa garantia de exactly-once no provedor. Alterações feitas diretamente no painel do Vimeo só entram quando os webhooks/reconciliação existentes refletem uma mudança local (por exemplo, apresentação/estado).

## Migrations e validação

1. `20261003000000_content_audit`: cria tabela e copia os eventos legados existentes.
2. `20261003010000_videos_transactional`: converte videos de MyISAM para InnoDB. O teste de rollback identificou que o mecanismo legado não desfazia a edição do vídeo.

Aplicadas e testadas somente no banco local. Em produção, executar migrations antes da nova versão do aplicativo. A conversão do mecanismo pode reconstruir e bloquear a tabela durante o deploy; planejar a execução conforme o volume do banco. Nenhum deploy de produção foi realizado.

Validações: schema Prisma, TypeScript, Biome dos arquivos alterados, suíte padrão, testes de categorias, integração da Biblioteca com Storage simulado, integração da auditoria com banco local e build. O teste de auditoria cobre usuário/sistema, mudança efetiva, concorrência, rollback, repetição, exclusão lógica e resultados externos simulados. Não altera objetos reais do Vimeo/Supabase.

Ainda não existe tela de consulta do histórico. Exemplo de consulta administrativa:

```sql
SELECT id, action, actor_id, source, metadata, created_at
FROM academy_content_events
WHERE content_type = 'file' AND content_id = 13
ORDER BY created_at DESC, id DESC;
```
