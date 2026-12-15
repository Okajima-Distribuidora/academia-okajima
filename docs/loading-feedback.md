# Feedback de carregamento

- Use `AppLink` de `components/navigation/app-link` para links da aplicação.
  Ele preserva prefetch, refs, `replace`, `scroll`, cliques modificados e
  cancelamento por `onNavigate`. Âncoras na página não ativam a barra.
- Para navegação por código, use `useFeedbackRouter` de
  `components/navigation/navigation-feedback`. As transições React controlam
  a duração da barra; não há timeout simulando conclusão.
- O provider permanece no layout raiz. Assim, fechar a sidebar móvel não
  desmonta o estado de navegação. Uma barra de 3 px na cor primária aparece
  no topo, sem overlay, desfoque, captura de foco ou bloqueio de cliques.
  O indicador é indeterminado e tem nome acessível; sua animação não representa
  porcentagem medida. Ele desaparece quando a transição termina.
- `loading.tsx` e boundaries `Suspense` com chave de filtros exibem skeletons
  enquanto Server Components aguardam dados. As boundaries da Biblioteca e
  de Usuários também reiniciam quando a consulta muda.
- Queries clientes usam skeletons locais no primeiro carregamento ou na
  troca de filtros. Revalidações em segundo plano e polling preservam o
  conteúdo disponível; não conecte `useIsFetching` à barra de navegação.
- `router.refresh()` permanece local ao fluxo de atualização. `push` e
  `replace` usam transições React. Voltar/avançar (inclusive do navegador)
  usam `popstate` para iniciar o feedback e a URL confirmada pelo Next para
  encerrá-lo. Mudanças apenas da âncora não ativam a barra.
- Animações decorativas respeitam `prefers-reduced-motion`.
- O login mantém o botão ocupado durante a autenticação e mostra
  “Redirecionando…” após o sucesso. `useDocumentNavigation` ativa a mesma barra
  superior para `window.location.replace`, mantendo o feedback até a saída do
  documento, sem reutilizar o cache da sessão anterior. Erros liberam o formulário
  para uma nova tentativa.

Verificação no ambiente local:

```powershell
node --env-file=.env.local node_modules/@playwright/test/cli.js test e2e/navigation-feedback.spec.ts --project=chromium --workers=1 --reporter=line
```

Os testes exigem `localhost` e o banco `academia_local`. Criam uma sessão curta
em memória para o administrador local existente; os callbacks de autenticação
continuam revalidando esse usuário. Não salvam sessões nem alteram cadastros.

`e2e/login-feedback.spec.ts` cobre autenticação pendente, envios duplicados,
feedback antes da troca de documento e recuperação após credenciais inválidas,
em desktop e celular. As respostas de autenticação e de destino são simuladas;
o teste usa a página de login do servidor local e não cria sessões no banco.
