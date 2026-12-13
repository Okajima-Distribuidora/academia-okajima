# Preferência de tema

- `users.theme_preference` é um enum `light | dark | system`, obrigatório e com
  default `light`. A migration também inicia todas as contas legadas em claro.
- A leitura inicial usa a identidade atual no servidor. O HTML e o provider
  recebem a mesma preferência, sem consultar `localStorage` ou importar escolhas
  antigas do navegador. A conta autenticada sempre prevalece sobre o cookie.
- Visitantes usam o cookie `academia-okajima-theme` (um ano, Path=/, SameSite=Lax,
  Secure em HTTPS), lido pelo servidor. Ausência ou valor inválido resulta em claro.
  O cookie também acompanha a escolha atual da conta para a próxima tela de login.
- A troca aplica classe e color-scheme imediatamente. O banco é atualizado em
  background por Server Action autenticada, sem loading, toast, rollback ou refresh.
  Gravações são sequenciais e escolhas intermediárias são agrupadas. Falhas são
  toleradas; recarregar uma conta recupera o último valor confirmado no banco.
  A operação é idempotente e recusa uma sessão diferente da conta que iniciou a troca.
- Não há polling ou sincronização ao vivo entre dispositivos/abas. Cada nova
  abertura autenticada lê o banco; cliques concorrentes em clientes distintos
  seguem a última gravação concluída.
- `system` é resolvido por um script estático em head antes de pintar o corpo;
  mudanças posteriores do dispositivo são acompanhadas no navegador. Sem JS,
  `system` usa claro; claro/escuro explícitos funcionam desde o HTML.
- O mosaico do login é renderizado no servidor, com preload e prévia embutida no
  fundo. A imagem final aparece sem depender da hidratação. Em acesso sem cache,
  o download ainda depende da rede; o formulário não fica bloqueado pela imagem.

Não é necessário índice adicional ou histórico para esta preferência: acesso por
chave primária e atualização de uma única coluna. Aplicar a migration antes de
publicar a versão que seleciona essa coluna.

Validação: `tests/auth/theme.test.ts`, `tests/auth/theme-database.test.ts`
(AUTH_TEST_DATABASE=1, conexão MySQL com tabela temporária), e `e2e/theme.spec.ts`.
