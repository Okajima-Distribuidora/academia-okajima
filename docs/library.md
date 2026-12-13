# Biblioteca

## Navegação e busca

O catálogo do aluno usa categorias e subcategorias ativas. Na raiz, a busca
filtra os nomes das categorias; dentro de uma categoria, filtra suas
subcategorias. Dentro de uma subcategoria, busca os títulos dos arquivos no
servidor antes de paginar. Ela não é uma busca global de documentos.

Digitar, selecionar uma sugestão do autocomplete ou limpar o campo não altera
os resultados. A busca é aplicada ao enviar o formulário pelo botão Buscar.
O placeholder informa se o campo aceita nome da categoria, nome da
subcategoria ou título do arquivo.

Um mesmo documento pode pertencer a várias subcategorias. A contagem da
categoria considera documentos distintos; somar as contagens das
subcategorias pode, portanto, produzir um valor maior.

## Metadados das pastas

Categorias e subcategorias são exibidas como **Pasta de arquivos**. O tamanho
total usa os bytes da versão atual pronta dos documentos públicos disponíveis
na pasta. Não inclui capas, versões anteriores, rascunhos, arquivos privados,
arquivados ou excluídos. Um documento classificado em duas subcategorias da
mesma categoria entra uma única vez no total da categoria.

Quantidade, tamanho e data da pasta são calculados antes dos filtros de busca
e da paginação. A agregação reutiliza os registros carregados pelo catálogo,
sem consulta adicional por pasta e sem persistir uma soma que possa ficar
desatualizada após upload, troca de versão ou mudança de classificação.

A data de modificação considera os timestamps existentes da pasta e dos
documentos disponíveis, usando a data do documento como fallback legado.
Ela descreve o estado atual e não substitui um histórico de todas as entradas
e saídas de documentos. Tamanhos são formatados em KB, MB ou GB conforme o
volume, com separadores numéricos de pt-BR.

## Publicação e registros legados

Para aparecer na Biblioteca, um arquivo precisa estar publicado, público,
sem arquivamento ou exclusão, com versão PDF pronta e classificação em uma
subcategoria e categoria ativas. A visibilidade escolhida no Studio não
substitui esses requisitos.

O Studio mantém registros legados incompletos para que possam ser corrigidos.
As pendências são calculadas a partir dos dados atuais; não exigem migration,
não apagam histórico e não atribuem automaticamente uma categoria ao arquivo.
Corrija a classificação e o PDF no editor antes de publicar.

## Disponibilidade do armazenamento

O acesso aos arquivos depende de `SUPABASE_URL`, `SUPABASE_SECRET_KEY` e
`SUPABASE_STORAGE_BUCKET` no servidor, além da disponibilidade do projeto
Supabase e dos objetos armazenados. URLs assinadas são temporárias.

Falhas ao obter acesso ao armazenamento devem ser apresentadas como
indisponibilidade, com opção de tentar novamente. Esse erro não comprova que
o PDF esteja corrompido. Não substitua o arquivo nem suas credenciais apenas
para contornar uma falha de DNS ou de conexão.

## Referências

- [Downloads e estimativa de leitura](./library-engagement.md)
- [Análises do Studio](./library-analytics.md)

## Validação

- `npm run test:library`: regras, filtros, leitura, análises e falha/recuperação
  do armazenamento com provedor simulado.
- `tests/library/publication-database.test.ts`: integração de publicação com
  fixtures isoladas. Exige `LIBRARY_TEST_DATABASE=1` e aceita exclusivamente
  o banco local `academia_local`; remove apenas seus próprios registros.
- `npm run typecheck` e `npm run build`: contratos e compilação da aplicação.

Os testes com armazenamento simulado não confirmam a disponibilidade do
projeto Supabase configurado. A leitura e o download reais precisam de uma
validação adicional quando o armazenamento estiver acessível.
