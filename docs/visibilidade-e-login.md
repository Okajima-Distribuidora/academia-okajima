# Visibilidade e retorno do login

Regras exclusivas da Academia: nenhuma configuração é alterada no Vimeo.

| Banco | Opção | Listagens | Link após login |
| --- | --- | --- | --- |
| 0 | Público | Aparece | Permitido |
| 1 | Privado | Oculto | Permitido |
| 2 | Não listado | Oculto | Somente administrador |

Os nomes seguem a definição do produto, diferente da convenção do Vimeo.
Somente públicos compõem home, categorias, navegação, recomendações e destaque.
Categoria ativa, processamento concluído e exclusão continuam sendo verificados.

O proxy sobrescreve um header interno com o caminho e a query. `requireUser`
leva ao login com `returnTo`. Após autenticar, o usuário volta ao destino,
inclusive após tentativas com erro. Sem destino, vai para a home.
A renovação de sessão também preserva o caminho quando exige novo login.

`safeReturnTo` aceita somente caminhos internos e rejeita URLs externas,
barras invertidas, caracteres de controle e rotas de API/autenticação.
O destino não concede acesso: a página revalida a sessão e a visibilidade.
Vídeos indisponíveis usam o 404 personalizado.

## Biblioteca

A Biblioteca segue as mesmas regras, usando `library_privacy` em `pt_posts`:
`public` = Público, `private` = Privado, `unlisted` = Não listado.
Somente públicos aparecem nas listagens, pesquisas e contagens de pastas.
Privados abrem por link após login; não listados abrem somente para administradores.
PDF confirmado, classificação ativa e ausência de arquivamento continuam obrigatórios
para abrir a página do arquivo. O Studio permite preparar cadastros incompletos.
Novos cadastros e cadastros restaurados começam como não listados.
A migração de alinhamento troca os nomes privado/não listado existentes preservando
as permissões anteriores, sem tornar arquivos restritos acessíveis aos demais usuários.
