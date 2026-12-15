# Importação e atualização de usuários

Na página `/admin/usuarios`, **Importar usuários** abre um modal com cinco
etapas: **Modelo → Arquivo → Análise → Revisão → Aplicar**. A separação entre
revisão e aplicação segue o importador de samurais do GestaoRH, preservando os
componentes e tokens da Academia. O modal mantém a mesma altura em todas as etapas.

O relatório e as correções ficam em **Revisão**. O último passo, **Aplicar**,
mostra o processamento e depois o resultado da gravação. Se a aplicação falhar,
o fluxo retorna à revisão com o erro e as seleções preservadas. Os indicadores
concluídos ficam verdes; o último só recebe check após a aplicação terminar.

Na aplicação, o painel segue o Gestão RH: barra de atividade, tempo decorrido,
quantidade selecionada e cartão do arquivo com prévia de três linhas. A gravação
é uma única transação, portanto não há percentual ou previsão de tempo por linha
durante o processamento. A barra permanece indeterminada até a confirmação e
mostra 100% apenas na conclusão. O tempo para de contar no término da solicitação.
O resumo separa linhas da planilha, criados, atualizados, sem alterações e pulados. Em
falhas, o fluxo volta à revisão com o motivo e as seleções preservadas.

A análise permite corrigir dados, cadastrar todos os novos usuários válidos e
atualizar os cadastros existentes marcados pelo administrador. Existentes
desmarcados e linhas inválidas ficam fora da aplicação. Senhas existentes são
preservadas. Arquivos,
rascunhos e relatórios não são armazenados; fechar o modal descarta a revisão,
mas preserva atualizações já salvas.

## Modelo e arquivo

O modelo Excel tem duas abas: `Exemplos`, com três pessoas fictícias e
orientações breves, e `Usuarios`, vazia para preencher os cadastros. Somente
`Usuarios` é analisada. As quatro colunas, nesta ordem, são:

| Coluna | Preenchimento |
| --- | --- |
| E-mail | Obrigatório e válido |
| CPF | Opcional; quando preenchido, 11 dígitos e verificadores válidos |
| Usuário | Obrigatório |
| Nome completo | Obrigatório, com nome e sobrenome |

Os exemplos demonstram CPF com pontuação, CPF vazio e CPF com zero à esquerda.
Eles ficam separados dos dados que serão analisados. As 1.000 linhas disponíveis
na aba `Usuarios` são formatadas como texto, preservando zeros
à esquerda do CPF. A ordem das colunas pode mudar; os títulos devem permanecer
únicos. Variações de acentos, espaços e `E-mail`/`Email` são aceitas.

Aceita `.xlsx` de até 20 MB e até 1.000 linhas, além do cabeçalho. Arquivos vazios,
adulterados, macros, fórmulas, colunas extras e dimensões excessivas são
rejeitados. Há limites de conteúdo descomprimido antes da leitura do Excel.
Linhas em branco são ignoradas; os números das linhas originais são preservados.

O RCA ficou fora deste modelo. Contas criadas pelo importador recebem RCA vazio,
para preenchimento posterior, e podem entrar pelo e-mail obrigatório. O
formulário individual continua com sua própria validação de RCA. Novas contas
ficam ativas, sem acesso administrativo e sem exigir troca de senha no primeiro
acesso. Gênero e demais campos não enviados usam os defaults do schema.

A senha inicial tem seis dígitos: com CPF, os três primeiros e os três últimos;
sem CPF, seis dígitos aleatórios gerados no servidor. Apenas o hash bcrypt é
gravado. As senhas iniciais das contas criadas são devolvidas ao administrador
uma única vez na resposta, sem cache, e podem ser exibidas ou baixadas em
`acessos-usuarios.xlsx` antes de fechar o modal. O Excel exporta todas as células
como texto, preservando zeros à esquerda e sem interpretar dados como fórmulas.
No fim, **Usuários criados** lista nome completo, e-mail, usuário e senha inicial
(oculta por padrão). Cada linha tem ícones de **Visualizar senha** e **Copiar senha**,
com rótulos acessíveis e dicas ao passar o mouse. A visualização é individual;
copiar mostra um check verde por três segundos. A lista também permite baixar
todos os acessos em Excel. Falha ao copiar oferece exibição manual ou download. Se não
houver criações, a seção mostra explicitamente **Nenhum usuário criado**.

## Análise e resultado

**Analisar planilha** envia o arquivo para um endpoint autenticado e restrito a
administradores. O servidor valida todas as linhas e consulta o banco com
comparações de identificadores pela collation do MySQL. Não usa correspondência
apenas pelo nome completo, pois homônimos são possíveis.

- **Sem pendências:** dados válidos e nenhum identificador coincidente encontrado.
- **Já cadastrados:** e-mail, usuário ou CPF corresponde a uma conta existente.
  Os detalhes mostram os identificadores coincidentes e até cinco contas, com
  a contagem total quando houver mais. Pendências de dados também são exibidas.
- **Com inconsistências:** dados inválidos ou repetidos dentro da planilha,
  sem correspondência encontrada no banco. Todas as ocorrências de uma
  duplicidade são marcadas, inclusive a primeira.

As categorias são exclusivas para as contagens. Um usuário já cadastrado pode
também ter inconsistências, detalhadas ao abrir sua linha.

Para compatibilidade com o legado, a consulta usa `users.cpf` quando a coluna
existe e também consulta `app_login.CPF`, vinculando pelo RCA numérico a uma
conta realmente presente em `users`. Preserva a comparação de RCAs com zeros à
esquerda. Não altera nem copia dados da origem legada. A ausência da nova coluna
CPF não impede esta análise.

O relatório oferece busca, filtros, detalhes expansíveis e páginas de 20 linhas.
O resultado representa o banco no momento da consulta; não reserva identificadores.
O sumário usa neutro para o total, verde para dados válidos, âmbar para cadastros
existentes e vermelho para inconsistências. Somente linhas com problemas têm
badge; mensagens e ícones de alerta ficam vermelhos.

**Corrigir dados** abre um segundo modal sobre o importador, com o fundo mais
escuro e desfocado, para editar os quatro campos das linhas com problemas.
Cancelar ou pressionar Escape fecha apenas a correção. Durante a reanálise,
o fechamento fica bloqueado para preservar o resultado da operação.
**Conferir correção** reenvia o arquivo original com as correções e reanalisa
todo o lote, inclusive duplicidades internas e coincidências no banco. Células
de linhas não editadas mantêm suas validações de tipo do Excel. Falhas conservam
o rascunho e o relatório anterior para nova tentativa.

Cadastros existentes têm um checkbox **Atualizar com dados da planilha**.
A marcação exige uma única conta identificada, sem
inconsistências e sem outra linha apontando para a mesma conta. Toda reanálise
bem-sucedida limpa essas confirmações. Marcar a opção ainda não grava dados.
O texto da confirmação informa que, na atualização, e-mail, CPF, usuário e nome
completo da planilha prevalecerão sobre os dados divergentes do cadastro.
Marcar a opção destaca o painel e a borda da linha na cor principal do projeto.

**Aplicar cadastros** inclui os novos válidos e atualiza somente os existentes
marcados. O cliente envia o arquivo, as correções e os IDs das atualizações
confirmadas. O servidor identifica os novos usuários diretamente nas linhas
válidas da planilha, independentemente de listas de criação enviadas pelo
navegador. Isso evita pular novos quando uma aba desatualizada omite essa lista
ou a envia vazia. O servidor relê o
Excel e as correções, valida a seleção e consulta novamente os identificadores
em uma transação serializável, com bloqueio das contas em ordem de ID. Um vínculo
ambíguo, CPF inválido, duplicidade ou conta removida impede o lote inteiro. Uma
falha durante a gravação também desfaz todas as inclusões e alterações da transação.

As senhas dos candidatos novos são preparadas antes dos locks do banco. A rota
tem duração máxima configurada de 300 segundos; a preparação é interrompida após
240 segundos, antes de qualquer escrita, orientando dividir o arquivo caso o
lote exceda a capacidade disponível. Dentro da transação, as identidades são
consultadas novamente. Se uma linha nova já passou a existir, ela é pulada;
não vira atualização automática. Repetir o lote não duplica contas nem redefine
senhas das contas já criadas.

Cadastros existentes desmarcados são pulados e não bloqueiam novos cadastros.
Quando não há novos válidos nem existentes marcados, **Prosseguir para aplicação**
conclui sem alterar contas e informa o
total de linhas puladas. A seleção vazia também é aceita no servidor, sem abrir
transação nem exigir a coluna CPF; nesse caso não há invalidação da listagem.

Os quatro campos da planilha prevalecem: nome completo é separado em nome e
sobrenome, e-mail e usuário são atualizados e CPF é normalizado para dígitos.
CPF vazio remove o valor de `users.cpf` (NULL). Senha, RCA, acesso, status, gênero,
data de cadastro e histórico são preservados. `app_login` permanece intacta;
o CPF legado continua disponível para compatibilidade nas consultas.

Repetir a mesma seleção e conteúdo é idempotente: cadastros que já têm os mesmos
dados são contados como sem alterações, sem nova escrita. A tela mostra quantos
foram atualizados, já estavam iguais e não foram selecionados. Enquanto aplica,
edição, navegação e fechamento do modal ficam bloqueados. A listagem de usuários
é invalidada após sucesso. Não há retry automático da gravação.

A aplicação exige a coluna `users.cpf`, criada pela migration
`20261215000000_user_cpf`. Sem ela, a análise continua disponível e a gravação
retorna conflito sem alterar contas. Essa migration foi aplicada apenas no banco
local durante a validação; o deploy de produção permanece separado.

Trocar o arquivo invalida correções, confirmações e resultado anterior. A análise
pode ser cancelada e tem timeout de 55 segundos no cliente. O modal utiliza
rolagem nativa; o Lenis de fundo fica pausado enquanto ele estiver aberto.

O botão de download mostra uma barra de atividade durante a preparação do
arquivo, sem porcentagem fictícia. Ao entregar o arquivo ao navegador, o próprio
botão fica verde, com um check e “Download iniciado” por três segundos, voltando
depois ao estado original. Falhas aparecem ao lado do botão e permitem tentar
novamente; fechar o modal cancela uma preparação em andamento.

## Organização do código

- `components/admin/users/import/`: modal, etapas e relatório.
- `lib/admin/users/import/`: contratos, validação, Excel, consultas e comando transacional.
- `hooks/queries/use-user-import.ts`: transporte com TanStack Query, sem retries
  automáticos; a aplicação invalida as queries de usuários após sucesso.
- `/api/admin/users/import/template`: download do modelo.
- `/api/admin/users/import/analyze`: análise protegida, com resposta `private, no-store`.
- `/api/admin/users/import/apply`: aplicação protegida para administradores, também `private, no-store`.

## Validação

```powershell
node --conditions=react-server --import tsx --test tests/admin/user-import.test.ts
$env:AUTH_TEST_DATABASE='1'
node --env-file=.env.local --conditions=react-server --import tsx --test tests/admin/user-import-database.test.ts
node --env-file=.env.local --conditions=react-server --import tsx --test tests/admin/user-import-apply-database.test.ts
node --env-file=.env.local --conditions=react-server --import tsx --test tests/admin/user-import-batch-database.test.ts
node --env-file=.env.local --conditions=react-server --import tsx --test tests/admin/user-import-auto-create-database.test.ts
$env:AUTH_TEST_HTTP='1'
node --env-file=.env.local --conditions=react-server --import tsx --test tests/admin/user-import-http.test.ts
node --env-file=.env.local --conditions=react-server --import tsx --test tests/admin/user-import-apply-http.test.ts
node --env-file=.env.local --conditions=react-server --import tsx --test tests/admin/user-import-batch-http.test.ts
npm run typecheck
npm run build
```

Os testes de banco usam tabelas temporárias em uma única conexão, sem alterar
contas reais. O teste HTTP exige o servidor local em `localhost:3344` e recusa
conexões com banco remoto. Os testes HTTP de aplicação criam contas fictícias,
validam a gravação e removem apenas essas contas no encerramento. Os testes de banco
cobrem preservação dos demais campos, seleção inválida, repetição idempotente,
CPF vazio, conflito e rollback após falha na segunda escrita.
O lote misto cobre criação com/sem CPF, verificação dos hashes, login por e-mail,
defaults de acesso, preservação de existentes desmarcados e rollback após um
INSERT seguido de falha no UPDATE. O teste HTTP concorrente confirma que duas
aplicações da mesma linha nova não criam duas contas.
