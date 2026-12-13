# Feedback de carregamento

- Use `AppLink` de `components/navigation/app-link` para links da aplicação.
  Ele preserva prefetch, refs, `replace`, `scroll`, cliques modificados e
  cancelamento por `onNavigate`. Âncoras na página não abrem o spinner.
- Para navegação por código, use `useFeedbackRouter` de
  `components/navigation/navigation-feedback`. As transições React controlam
  a duração do spinner; não há timeout simulando conclusão.
- O provider permanece no layout raiz. Assim, fechar a sidebar móvel não
  desmonta o estado de navegação. O diálogo escurece e desfoca a página,
  impede cliques repetidos e identifica o carregamento para leitores de tela.
- `loading.tsx` e boundaries `Suspense` com chave de filtros exibem skeletons
  enquanto Server Components aguardam dados. As boundaries da Biblioteca e
  de Usuários também reiniciam quando a consulta muda.
- Queries clientes usam skeletons locais no primeiro carregamento ou na
  troca de filtros. Revalidações em segundo plano e polling preservam o
  conteúdo disponível; não conecte `useIsFetching` ao spinner de navegação.
- `router.refresh()` permanece local ao fluxo de atualização. `push` e
  `replace` usam transições React. Voltar/avançar (inclusive do navegador)
  usam `popstate` para iniciar o feedback e a URL confirmada pelo Next para
  encerrá-lo. Mudanças apenas da âncora não abrem o spinner.
- Animações decorativas respeitam `prefers-reduced-motion`.

Verificação no ambiente local:

```powershell
node --env-file=.env.local node_modules/@playwright/test/cli.js test e2e/navigation-feedback.spec.ts --project=chromium --workers=1 --reporter=line
```

Os testes exigem `localhost` e o banco `academia_local`. Criam uma sessão curta
em memória para o administrador local existente; os callbacks de autenticação
continuam revalidando esse usuário. Não salvam sessões nem alteram cadastros.
