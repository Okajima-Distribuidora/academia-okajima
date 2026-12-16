# Acesso público por conteúdo

No Studio, abra os detalhes de um vídeo ou arquivo. Abaixo de **Visibilidade**,
abra **Acesso sem login**, selecione **Qualquer pessoa com o link** e clique em
**Aplicar**. Para revogar, selecione **Somente com login** e aplique.
Use o botão de copiar ao lado do link no editor para compartilhar o mesmo endereço
usado por quem está autenticado: `/categoria-:slug/watch?v=:vimeoId` para vídeos e
`/biblioteca/arquivo/:id` para arquivos. Links anteriores em `/publico/...`
redirecionam para esses endereços enquanto a liberação estiver ativa.

Sem sessão, a página mantém o player/leitor, título, descrição e relacionados.
O layout, cabeçalho com a marca e player são os mesmos componentes usados no
acesso autenticado; as permissões apenas ocultam os controles indisponíveis.
Somente vídeos e materiais explicitamente liberados para acesso sem login
aparecem nos relacionados. Eles podem ser abertos, mas o visitante não vê
sidebar, busca, links para o catálogo, comentários, curtidas ou reprodução
automática. A navegação no catálogo e as APIs de interação continuam exigindo
autenticação. O botão **Entrar** no cabeçalho retorna ao mesmo conteúdo após o
login. Com sessão, a mesma URL oferece a experiência completa.

A liberação é individual, vem desativada para todos os registros existentes e
não altera a visibilidade do catálogo. O conteúdo precisa estar publicado como
público, ter classificação ativa e estar disponível. Vídeos privados, arquivos
privados/não listados, arquivos arquivados, uploads incompletos e conteúdo
excluído não são acessíveis por essas rotas. A publicação e a liberação são
verificadas em cada nova requisição, inclusive no acesso ao PDF.

Desativar o controle impede novos acessos pelo link. URLs assinadas de arquivos
já emitidas continuam válidas por até cinco minutos; arquivos já baixados e
vídeos já carregados não podem ser recolhidos. Republicar um conteúdo que ainda
tem a liberação ativada torna o mesmo link disponível novamente.

Somente administradores do Studio podem alterar a liberação. A mudança e o
evento `public-access` são salvos na mesma transação, com bloqueio da linha para
serializar requisições concorrentes. Repetir o mesmo estado não altera o timestamp
nem duplica o evento. O histórico identifica o administrador e os estados anterior
e novo. Conteúdos abertos não carregam comentários, progresso, reações ou dados
de alunos, e não geram métricas de consumo atribuídas a usuários autenticados.
O leitor de PDF desliga a telemetria de leitura para visitantes. A API de acesso
libera apenas o PDF atual e a capa atual, sem versões anteriores ou uploads de
capa do Studio; a autorização é refeita antes de emitir cada URL assinada.

A migration `20261216000000_public_content_access` adiciona os campos
`public_access` e `public_access_updated_at` a `videos` e `pt_posts`.
Ela deve ser aplicada no ambiente de destino antes de disponibilizar esta versão.
Não é necessário alterar a privacidade do bucket de arquivos nem do Vimeo.

Validação local (PowerShell, banco `academia_local`):

```powershell
$env:PUBLIC_CONTENT_TEST_DATABASE = "1"
# Opcional: inclui verificações HTTP anônimas com o servidor dev em execução.
$env:PUBLIC_CONTENT_TEST_URL = "http://localhost:3344"
# Opcional: navegação, responsividade, sessão autenticada e camadas do editor.
$env:PUBLIC_CONTENT_TEST_BROWSER = "1"
# Caso use o Chrome instalado em vez do Chromium do Playwright:
$env:PUBLIC_CONTENT_TEST_BROWSER_CHANNEL = "chrome"
npm run test:public-content
```

O teste cria e remove seus próprios registros. Cobre opt-in, revogação,
publicação, classificação inativa, remoção, retries concorrentes e rollback
quando a gravação de auditoria falha.
