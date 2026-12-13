# Integração contínua

O workflow `.github/workflows/ci.yml` executa em pushes de branches, pull requests,
merge queue e manualmente pela aba Actions do GitHub. Uma nova execução cancela a
anterior da mesma branch ou PR.

O job `Lint, tests and build` usa Ubuntu e Node.js 24 e executa:

1. `npm ci`, incluindo a geração do cliente Prisma pelo `postinstall`.
2. `npm run lint`.
3. `npm test` e `npm run test:library`.
4. Os testes de usuários administrativos e ordenação de vídeos.
5. `npm run build`, incluindo a verificação TypeScript do Next.js.

As variáveis do workflow são placeholders públicos exclusivos para validação.
Não é necessário cadastrar secrets. O workflow não aplica migrations, não faz
deploy e não utiliza serviços ou banco de produção. Os testes de integração com
banco, HTTP e Playwright precisam de um ambiente de teste próprio e não fazem
parte deste job.

Para bloquear merges com falha, configure o check `Lint, tests and build` como
obrigatório nas regras de proteção da branch no GitHub após a primeira execução.
O arquivo versionado não altera essas regras automaticamente.
