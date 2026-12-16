# URL da Academia

Configure `APP_URL` no ambiente do servidor para definir a origem dos links completos de vídeos exibidos e copiados no editor do Studio.

Em desenvolvimento, `.env.local` usa `APP_URL=http://localhost:3344`, a mesma porta de `npm run dev`.
Em produção, configure `APP_URL` com o domínio HTTPS público da Academia, sem caminho nem parâmetros. Reinicie o servidor após alterar a variável.

Se a variável não estiver definida, o valor padrão é `http://localhost:3344`.
