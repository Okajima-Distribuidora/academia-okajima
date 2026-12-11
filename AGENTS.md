<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Alterações de interface — obrigatório

Antes de criar, modificar ou revisar UI, componentes, estilos,
layouts, formulários ou responsividade:

1. Leia integralmente `.agents/skills/shadcn/SKILL.md`.
2. Leia os arquivos de referência indicados pela skill que
   forem relevantes para a alteração.
3. Confira `components.json` e os componentes existentes.
4. Consulte a documentação dos componentes envolvidos,
   conforme as instruções da skill.
5. Preserve a direção visual da academia: referências de
   streaming e YouTube, com identidade própria.
6. Informe brevemente qual skill está usando antes de editar.

Use a skill `migrate-radix-to-base` somente quando houver
uma migração de Radix para Base UI no escopo do pedido.

Se uma skill necessária estiver ausente ou ilegível,
informe o problema; não prossiga como se tivesse consultado.

## Estilos — Tailwind primeiro

- Priorize utilitários Tailwind diretamente no `className` dos componentes para layout, espaçamento, tamanho, cores, bordas, estados e responsividade.
- Reutilize variantes dos componentes existentes e tokens semânticos do tema. Use `cn()` para combinar classes; extraia combinações repetidas quando isso melhorar a leitura.
- Reserve `app/globals.css` para a infraestrutura global do tema (tokens, base e regras globais necessárias) e estilizações complexas, como efeitos elaborados, animações ou seletores que não fiquem claros com utilitários.
- Não crie classes globais nem CSS Modules para estilos simples que Tailwind já resolve no componente.
- Faça a migração incremental, somente nos componentes solicitados. Remova apenas regras que deixaram de ser usadas, preservando estilos compartilhados e o comportamento existente.

## Ícones — preferência do projeto

- Use prioritariamente [Tabler Icons](https://tabler.io/icons).
- Use Lucide somente quando não houver um ícone adequado no Tabler.
- Essa preferência se aplica às próximas criações e alterações de UI,
  mesmo que componentes existentes ou `components.json` ainda usem Lucide.
- Não migre ícones não relacionados ao pedido apenas para uniformizar
  a biblioteca; preserve o escopo da alteração.

## Persistência de dados — obrigatório

Antes de criar ou modificar schemas, migrations, consultas, comandos ou regras
de persistência:

1. Leia integralmente `.agents/skills/database-persistence/SKILL.md`.
2. Inspecione o schema, as migrations e a camada de acesso existentes.
3. Modele estados, transições, timestamps, constraints e índices de forma
   explícita e proporcional ao valor operacional dos dados.
4. Preserve compatibilidade com dados legados e não descarte histórico sem uma
   decisão explícita do produto.
5. Valide migrations e cubra transições críticas, idempotência e falhas parciais.

Informe brevemente que está usando a skill antes de editar persistência.

## TanStack Query — adoção incremental

Antes de criar, modificar ou migrar queries, mutations, cache cliente, polling
ou invalidação com `@tanstack/react-query`:

1. Leia integralmente `docs/tanstack-query.md`.
2. Preserve Server Components para leituras que não precisam de estado remoto
   interativo no navegador.
3. Use a infraestrutura compartilhada em `lib/query` e hooks por domínio em
   `hooks/queries`; não declare query keys ou tratamento HTTP dentro da UI.
4. Separe contratos serializáveis de módulos `server-only`.
5. Migre de forma incremental, começando pelo Studio, sem alterar fluxos
   adjacentes apenas para uniformizar.
6. Valide invalidação, polling, concorrência e rollback conforme o risco da
   operação.

Informe brevemente que está seguindo o guia antes de editar integrações com
TanStack Query.

## Design de interfaces — skill obrigatória

Antes de criar, modificar ou revisar interfaces, componentes, estilos, layouts,
formulários, responsividade, interações ou animações, use a skill `emil-design-eng`:

1. Leia integralmente `~/.agents/skills/emil-design-eng/SKILL.md`
   (neste ambiente: `C:/Users/Okajima/.agents/skills/emil-design-eng/SKILL.md`).
2. Consulte as referências indicadas pela skill que forem relevantes ao pedido.
3. Aplique suas orientações de acabamento visual, feedback, movimento,
   acessibilidade e desempenho, preservando a identidade visual do projeto.
4. Use essa skill em conjunto com a skill `shadcn` e as demais regras deste
   arquivo; ela não substitui as convenções e os componentes existentes.
5. Informe brevemente que está usando a skill antes de iniciar o trabalho de UI.

Não adicione animações nem amplie o escopo apenas para aplicar a skill.
Se ela estiver ausente ou ilegível, informe o problema e não prossiga como se
tivesse consultado.

## Git — branches e commits

- Use a branch de trabalho existente fora da `main`; não crie outra branch sem pedido explícito.
- Antes de commitar, confira a branch, o status e o diff. Se estiver na `main`, identifique a branch de trabalho correta antes de prosseguir.
- Agrupe commits por mudança lógica, com implementação, testes e documentação relacionados juntos.
- Evite tanto um commit gigante com alterações independentes quanto um commit por arquivo.
- Use mensagens claras, preferencialmente no padrão Conventional Commits, explicando a finalidade da mudança.
- Revise o conteúdo staged e execute as verificações proporcionais ao escopo antes de commitar.
- Preserve alterações de outros trabalhos; não as inclua incidentalmente, nem use `git add .` sem revisar todo o conteúdo.
- Não inclua segredos, arquivos `.env`, relatórios privados ou estado local de uploads. Commit não implica autorização para push.
