# Home — catálogo inicial

## Escopo

Estrutura visual protegida pelo login existente. A primeira integração real lê as
categorias e o vídeo em destaque do MySQL local e consulta a API do Vimeo somente
no servidor para obter a capa. O player do destaque é carregado apenas após uma
ação explícita do usuário. Ainda não há listagens, contagem de visualizações,
rankings ou alteração do banco.

## Estrutura

- `app/(protected)/layout.tsx`: valida a sessão, mantém sua renovação e compõe `HomeShell`.
- `app/(protected)/page.tsx`: repete a proteção junto à página; interpreta os parâmetros de apresentação e carrega o catálogo inicial no servidor.
- `components/home/home-shell.tsx`: cabeçalho compacto de 60 px no desktop, logo, pesquisa centralizada e avatar com menu do usuário; sem botão externo de tema.
- `components/home/home-sidebar.tsx`: vídeos recentes, vídeos em alta, mais vistos, shorts; ajuda fixada ao rodapé.
- `components/home/home-search.tsx`: formulário GET local. A consulta altera a apresentação, mas ainda não pesquisa o catálogo.
- `components/home/user-menu.tsx`: avatar, nome e RCA da sessão, configurações desabilitadas, seletor de tema antes de Sair e logout existente via NextAuth. Usa Popover do shadcn para acomodar ações e controles com navegação por Tab.
- `components/theme-selector.tsx`: Toggle Group do shadcn em cápsula compacta de 96 × 32 px, na mesma linha de "Tema", com três ícones Tabler (Claro, Escuro e Sistema). Botões de 28 px e indicador circular magenta que desliza em 320 ms. A pedido, o deslizamento deste controle continua habilitado com movimento reduzido, em versão breve de 180 ms, sem alterar as demais regras de acessibilidade da página. Nomes acessíveis e identificação ao passar o mouse; seleção única preservada.
- `components/home/category-filter.tsx`: faixa horizontal de atalhos, com aparência próxima aos filtros do YouTube. As categorias mantêm a navegação por âncora e “Código de ética” abre a biblioteca filtrada por Integração Geral. Os IDs são resolvidos pelos slugs `integracao` e `integracao-geral` da navegação, permitindo bancos locais com IDs diferentes de produção (onde o destino é `/biblioteca?category=3&subcategory=15`).
- `components/home/home-material-card.tsx`, `lib/home/materials.ts` e `lib/home/showcase-sections.ts`: exibem os arquivos no mesmo carrossel horizontal dos vídeos de cada subcategoria, como os últimos itens da lista. O card usa as mesmas dimensões dos vídeos, com capa horizontal, título, formato e tamanho, e abre o leitor em nova aba. A consulta no servidor inclui apenas materiais publicados, de visibilidade pública, com versão pronta e não excluída, em categorias e subcategorias ativas. Subcategorias só com arquivos também são exibidas dentro da categoria correspondente, depois das subcategorias com vídeos. Grupos vazios não são exibidos.
- `components/home/featured-video.tsx`: hero responsivo com capa, título, descrição e player Vimeo sob demanda.
- `components/home/home-content.tsx`: compõe categorias e destaque na seção inicial; mantém os estados explicativos das demais seções.
- `lib/home/catalog.ts`: consulta `langs` e `videos`, valida a categoria e interpreta os dois formatos Vimeo encontrados no legado.
- `lib/vimeo/videos.ts`: consulta autenticada à API Vimeo no servidor, valida a resposta e só aceita capas HTTPS do CDN oficial.
- `lib/home/navigation.ts`: destinos permitidos, textos e normalização da pesquisa.

## Comportamentos

- A home lê os destaques sem executar transações de sincronização. A reconciliação permanece nas alterações do Studio e em sua página de destaques; o cron autenticado `/api/cron/vimeo-reconcile` também a executa após verificar os uploads.
- Os vídeos das subcategorias são carregados em uma consulta com `UNION ALL`, compatível com MySQL 5.7. Cada ramo mantém o limite de dez vídeos e a ordem por posição, data e ID; os filtros públicos são aplicados antes do limite.


- Desktop: sidebar de 240 px, recolhível para 72 px com ícones e tooltips; botão do cabeçalho e atalho Ctrl/Cmd+B.
- Ao entrar em `/categoria-…/watch?v=…`, a sidebar começa recolhida. Abrir outro vídeo volta a recolhê-la, inclusive se o menu estava expandido manualmente. A expansão manual vale para o vídeo atual; sair do player restaura a preferência da listagem. O menu móvel também fecha ao entrar ou trocar de vídeo.
- Sob o player, os atalhos Análises e Editar vídeo ficam junto à identificação da categoria e aparecem apenas para administradores. Reações e Compartilhar formam um grupo separado. O compartilhamento reutiliza o diálogo dos Shorts e gera o link canônico do vídeo, sem parâmetros de reprodução automática.
- O painel lateral do vídeo tem as abas “Vídeos relacionados” e “Materiais complementares”. A segunda lista os arquivos públicos e publicados que correspondam à categoria OU a uma subcategoria ativa do vídeo, sem duplicações. Um material da mesma categoria também aparece quando está em outra subcategoria dela. Arquivos privados, não listados, arquivados, excluídos ou sem versão pronta ficam de fora. A consulta é executada no servidor, em paralelo com o progresso de reprodução. Cada material mostra miniatura (ou ícone), título, tipo e tamanho, e abre o leitor em outra aba. A reprodução automática se aplica apenas aos vídeos.
- Os vídeos relacionados priorizam as subcategorias do vídeo atual e respeitam a posição configurada dos vídeos e das subcategorias. Empates seguem data de publicação e ID decrescentes. A reprodução automática avança pela sequência fixa da categoria, sem retornar a vídeos anteriores. Ao abrir a página do último vídeo da subcategoria, se houver materiais complementares disponíveis, a aba de materiais já vem selecionada com a indicação “Materiais recomendados”, sem exigir reprodução, progresso salvo ou conclusão da aula. A pessoa pode trocar de aba manualmente. Ao terminar o vídeo, os materiais voltam a ser priorizados e o avanço automático aguarda uma escolha manual, mesmo quando o autoplay está desativado. Sem materiais, a sequência segue para a próxima subcategoria e para no final; o próximo vídeo permanece entre os relacionados mesmo quando a lista atinge doze itens. `tests/home/related-video-order.test.ts` cobre essa sequência, prioridades, empates e deduplicação.
- O teste `tests/library/complementary-materials-database.test.ts` valida os filtros de publicação e classificação, ordenação e deduplicação no MySQL local. Para executá-lo, ative `LIBRARY_TEST_DATABASE=1` e use `node --env-file=.env.local --conditions=react-server --import tsx --test tests/library/complementary-materials-database.test.ts`. As fixtures são revertidas ao final; o teste recusa bancos fora de `localhost/academia_local` e `127.0.0.1/academia_local`.
- Celular, abaixo de 768 px: menu em Sheet sobre o conteúdo, com título acessível, fechamento por botão/Escape/overlay. A escolha de um destino fecha o menu.
- Abaixo de 768 px, a pesquisa começa como botão de lupa de 32 px, do mesmo tamanho visual do avatar. Ao abrir, o campo aparece em uma faixa abaixo da linha de 60 px do topo, mantendo logo, menu, lupa e avatar visíveis. Tocar novamente na lupa ou pressionar Escape fecha o campo e devolve o foco ao botão; o texto digitado é preservado ao reabrir. No desktop o campo permanece visível; voltar ao tamanho móvel recolhe a pesquisa novamente.
- Menu lateral e avatar no topo têm hover circular visível nos dois temas; a lupa também realça ao passar o mouse. O botão de pesquisa fica contido no contorno arredondado do campo, sem a margem negativa padrão do addon.
- Links utilizam `/?secao=em-alta`, `/?secao=mais-vistos`, `/?secao=shorts` e `/?secao=ajuda`. Recentes é `/`. Destinos inválidos voltam para recentes.
- Categorias são lidas de `langs` com `type = 'category'`; “Outro” representa o `category_id = 0`. “Tudo” é uma opção local, não uma categoria persistida.
- O filtro usa `/?categoria=<id>`. IDs ausentes ou desconhecidos voltam para “Tudo”; a consulta SQL recebe somente IDs presentes na lista carregada.
- O destaque prioriza a seleção salva no Studio e completa as vagas com vídeos públicos elegíveis mais recentes. Veja [Destaques da home](destaques.md) para critérios, privacidade e preenchimento automático.
- O ID Vimeo pode vir de `videos.vimeo` ou do `video_location` URL-encoded legado. O token `VIMEO_ACCESS_TOKEN` nunca é enviado ao cliente.
- A capa do Vimeo é armazenada em cache por uma hora. A URL é normalizada sem query string e `next/image` permite exclusivamente `https://i.vimeocdn.com/video/**`.
- Ao selecionar “Assistir”, o player oficial é aberto dentro do hero. Vídeos ainda restritos ao antigo `upload/` exibem a reprodução como indisponível para esta etapa.
- Busca usa `/?q=...`, com trim e limite de 120 caracteres; o texto é renderizado pelo React, nunca como HTML. Não há histórico salvo ou requisição ao Vimeo.
- Estado de recolhimento fica em memória enquanto o layout está montado; recarregar a página volta ao menu expandido. O cookie genérico do componente original não é gravado.
- Configurações é apenas uma posição reservada. O botão Sair encerra a sessão e volta ao login.
- Tema: Claro continua sendo o padrão inicial. A preferência é salva na chave `academia-okajima-theme`; Sistema acompanha `prefers-color-scheme` do dispositivo. Trocar de tema não fecha o menu, e clicar na opção ativa não remove a seleção. O controle binário da tela de login foi preservado.
- Ícones novos usam `@tabler/icons-react`; ícones antigos não relacionados não foram migrados.

## Paleta compartilhada

Os tokens ficam em `app/globals.css` e também são utilizados no login.

| Papel | Cor |
| --- | --- |
| Principal, nos dois temas | `#BD2CAC` |
| Texto sobre principal | `#FFFFFF` |
| Fundo claro | `#FFFFFF` |
| Fundo suave | `#F8FAFC` |
| Superfície secundária | `#F1F5F9` |
| Bordas e inputs claros | `#E2E8F0` |
| Texto escuro | `#0F172A` |
| Fundo escuro | `#020617` |
| Sucesso | `#348352` |
| Alerta | `#E77828` |
| Erro | `#E63535` |
| Informação | `#0DA6F2` |

No escuro, superfícies usam `#0F172A`, texto `#F8FAFC` e bordas derivadas
da paleta para não manter bordas claras intensas. Texto secundário usa `#475569`
no claro e `#CBD5E1` no escuro. As cores de estado estão disponíveis como tokens;
seu uso futuro deve verificar contraste, sem comunicar estados apenas por cor.

## Próximas etapas

1. Definir as opções reais de configurações e ajuda.
2. Listar vídeos recentes e demais trilhos usando o catálogo local.
3. Implementar pesquisa real e tratamento completo de privacidade por domínio no Vimeo.
4. Definir regras e fontes dos rankings de vídeos em alta/mais vistos e de Shorts.

O acesso de produção continua fora do escopo: as limitações de autenticação e
infraestrutura em `docs/login-local.md` e `docs/plano-autenticacao.md` permanecem.

## Verificação

`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.
No navegador: login, troca de seção, recolher/expandir, tooltips, pesquisa,
menu da conta, tema, navegação móvel e logout. Não é teste de reprodução Vimeo.

Validação da consulta em lote no MySQL local, com fixtures em transação revertida:

```powershell
$env:HOME_CATALOG_TEST_DATABASE = "1"
node --env-file=.env.local --conditions=react-server --import tsx --test tests/home/catalog-batch-database.test.ts
Remove-Item Env:HOME_CATALOG_TEST_DATABASE
```

O teste verifica ordem, limite por subcategoria, elegibilidade pública, vídeos em
mais de uma pasta e catálogo vazio. Também garante que `getHomeCatalog` executa
somente leituras, sem iniciar a sincronização dos destaques.
