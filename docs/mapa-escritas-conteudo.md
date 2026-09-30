# Mapa de escritas — vídeos e Biblioteca

Levantamento estático do código em 2026-09-29, para preparar auditoria única. Não implementa eventos novos nem aplica migrations. Escopo: código de aplicação em app/ e lib/. Migrations são alterações históricas/deploy; testes e artifacts não são entradas do produto.

## Vídeos: cadastro e gestão

| Operação | Entrada | Escrita / ponto de instrumentação |
| --- | --- | --- |
| Criar vídeo e iniciar upload | POST /api/studio/videos/upload | lib/studio/uploads/records.ts:22 — createVideoUploadRecord, INSERT videos; Vimeo criado antes em lib/vimeo/uploads.ts |
| Editar título, descrição e subcategorias durante upload | PATCH /api/studio/videos/upload | records.ts:190 — updateVideoUploadDetails; UPDATE videos e substituição de academy_video_subcategories em transação |
| Salvar detalhes | Server Action em app/(protected)/studio/conteudo/[videoId]/page.tsx:91 | lib/studio/content/index.ts:580 — updateStudioVideoDetails; título/descrição e classificação opcional |
| Salvar múltiplas subcategorias | Server Action na mesma página:72 | lib/studio/content/categories.ts:6 — updateStudioVideoCategories; DELETE/INSERT de vínculos |
| Alterar visibilidade | PATCH /api/studio/content/[videoId]/visibility e Server Action da página:141 | lib/studio/content/index.ts:313 — updateStudioVideoPrivacy; altera privacy e pode alterar destaque |
| Excluir vídeo | DELETE /api/studio/content/[videoId] e Server Action da página:105 | index.ts:542 — deleteStudioVideo; exclui no Vimeo e marca videos como deleted, active=0, deleted_at; não é DELETE físico local |
| Cancelar/remover upload | DELETE /api/studio/videos/upload | records.ts:134 — markVideoUploadRemoved; cancelled ou deleted conforme estado anterior; remove no Vimeo |
| Enviar miniatura | POST /api/studio/content/[videoId]/thumbnail | lib/vimeo/thumbnail-upload.ts — escrita externa no Vimeo; não há INSERT de miniatura local |
| Escolher miniatura principal | PATCH /api/studio/content/[videoId]/thumbnail/[pictureId] | route.ts:21 — PATCH direto no Vimeo e invalidação de cache |
| Excluir miniatura | DELETE na mesma rota | route.ts:59 — DELETE direto no Vimeo; principal deve ser trocada antes |
| Configurar/selecionar destaques | Server Actions em studio/destaque/page.tsx | lib/studio/featured/index.ts:226,276 e replacements.ts:19; config e campos de destaque/substituição em videos |

## Vídeos: escritas automáticas e indiretas

- records.ts:104 — transitionVideoUploadStatus: uploading → processing/ready, timestamps, converted e approved.
- records.ts:160 — updateVideoPresentation: duração e miniatura local sincronizadas do Vimeo.
- lib/studio/uploads/sync.ts:17 — webhook: processamento, conclusão, falha, exclusão externa e atualização de apresentação.
- sync.ts:56 — reconcileVideoUpload: reconciliação de processamento, falha/remoção e apresentação; disparada pelo cron /api/cron/vimeo-reconcile.
- GET /api/studio/videos/upload também pode escrever estado, concluindo ou marcando processamento. Não basta auditar POST/PATCH/DELETE.
- lib/studio/featured/replacements.ts:19 — reconcileFeaturedSelection altera destaque e substituição; pode ser chamado por leituras/sincronização e pelas alterações manuais acima. Diferenciar evento automático do ato do administrador.
- lib/vimeo/videos.ts:221 — createVimeoVideoThumbnailFromTime existe, mas não encontrei chamada no código da aplicação. Não tratar como fluxo ativo sem conectá-lo.

## Biblioteca: cadastro e gestão

As ações abaixo entram por POST /api/studio/library, validadas em lib/library/api.ts e executadas por libraryCommand em lib/library/server.ts:375. O usuário autenticado já é passado ao comando.

| Ação | Escritas principais | Histórico academy_library_events hoje |
| --- | --- | --- |
| create | pt_posts: cadastro, autor, título, datas e estado inicial | Não |
| save | pt_posts: título/descrição/tags; substitui academy_library_subcategories | Não |
| upload (PDF/capa) | Cria academy_library_uploads pending e emite autorização de Storage | Não; upload tem responsável e data próprios |
| complete (PDF) | Cria academy_library_versions; troca versão ativa, incrementa sequência, atualiza datas; upload complete | Não; versão tem responsável e data próprios |
| complete (capa) | Atualiza capa principal em pt_posts e conclui upload | Não |
| select-cover | Troca bucket/path da capa principal | Não |
| remove-cover | Upload removed; agenda limpeza; se principal escolhe próxima ou zera capa | Não |
| restore | Troca versão ativa e datas do documento | Sim |
| remove-version | Versão removed; impede remover versão ativa; conserva objeto no Storage | Sim |
| visibility | Ajusta library_privacy, active e datas | Sim, action visibility:public/private/unlisted |
| publish / unpublish | Publica ou retorna a não listado | Sim |
| archive / unarchive | Arquivamento ou restauração do cadastro | Sim |
| delete | Exclusão lógica, desativa e cancela uploads pendentes; preserva PDFs e capas no Storage | Sim |

## Biblioteca: escritas automáticas

- complete aplica retenção de três versões: excedentes passam a deleting e entram em academy_library_cleanup.
- queueDelete (server.ts:286) cria/atualiza trabalho de remoção física.
- cleanupLibrary (server.ts:292), via cron e após algumas mutations: expira/cancela uploads pendentes, processa remoções, registra tentativas/conclusão e marca versão removida. Protege objetos de cadastros excluídos logicamente.
- lib/library/engagement.ts:59 preenche page_count da versão durante leitura. É atualização técnica, não edição de conteúdo pelo leitor.

## Comentários e métricas: também escrevem

Separados aqui para não confundir gestão do conteúdo com atividade do usuário. Se o escopo for literalmente toda escrita relacionada a vídeo/arquivo, incluir estes pontos também.

| Domínio | Locais e efeitos |
| --- | --- |
| Comentários de vídeo | lib/home/video-comments.ts: cria comments e academy_video_comment_replies; cria/atualiza quota de postagem |
| Reações nos comentários | lib/home/comment-reactions.ts: insere/atualiza/remove reações de comentário e resposta |
| Fixação/moderação de vídeo | lib/home/video-comment-pins.ts e video-comment-moderation.ts: fixa/desafixa e oculta/restaura comentário/resposta |
| Reações no vídeo | lib/home/video-reactions.ts: insere/atualiza/remove academy_video_reactions |
| Visualizações de vídeo | lib/home/video-views.ts: insere views e incrementa contador em videos |
| Progresso/tempo assistido | lib/home/video-progress.ts e watch-time.ts: progresso, sessões e agregados por hora/dia |
| Comentários da Biblioteca | lib/library/comments.ts: comentário/resposta, quota, reação, ocultação/restauração e fixação/desafixação |
| Leitura da Biblioteca | lib/library/engagement.ts: cria/atualiza sessões e progresso |
| Download da Biblioteca | lib/library/downloads.ts: cria registro idempotente após autorização e obtenção da URL assinada |

## Taxonomia compartilhada

lib/studio/categories/index.ts contém createStudioCategory (107), updateStudioCategory (140) e createStudioSubcategory (182). Criação é chamada por Server Actions em studio/categorias/page.tsx. Não encontrei chamada de produção para updateStudioCategory, nem comando de exclusão da taxonomia neste módulo. Esses registros são compartilhados; alterar categoria pode afetar vários vídeos e arquivos sem UPDATE individual neles.

## Cuidados para implementar a auditoria

1. Vídeos usam Kysely; Biblioteca usa Prisma. A tabela única precisa ser acessível pelas duas camadas, com evento na mesma transação da mudança local.
2. Várias funções de edição de vídeo não recebem actorId; autenticar na rota não registra quem alterou. Propagar usuário da sessão até o serviço. user_id do vídeo é autor/proprietário, não necessariamente quem editou; em webhook é referência de propriedade, não autor humano do evento.
3. Usar videos.id numérico como identidade interna, não confundir com videos.video_id público nem Vimeo ID. Arquivos usam pt_posts.id.
4. Miniaturas e exclusões no Vimeo exigem evento após sucesso externo; MySQL não pode tornar a chamada HTTP atômica. Prever falha parcial e retry.
5. academy_library_events (schema.prisma:1347) também participa da idempotência por requestId. Não remover/substituir sem preservar essa função. Registra somente um subconjunto das ações.
6. Auditar a mudança efetiva: retries, polling e ações sem diferença não devem multiplicar eventos. Classificação remove/reinsere vínculos, mas representa uma alteração de negócio.
7. O histórico deve sobreviver à exclusão lógica do conteúdo. O levantamento não reconstrói ações históricas não registradas nem mudanças feitas diretamente no banco/painel externo.
