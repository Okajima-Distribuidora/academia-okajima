# Shorts

A seção `/?secao=shorts` lê os registros `is_short = 1` no servidor.
Somente vídeos públicos, aprovados, não removidos e com upload pronto e ID
Vimeo válido entram no feed. Não depende de categoria ou da pasta no Vimeo.
Vídeos ainda locais não geram cartões que não podem ser reproduzidos.

O feed mantém um player ativo e busca capa, reações e primeira página de
comentários do vídeo ativo pelo endpoint autenticado `/api/home/shorts/[id]`.
Durante a transição, dois players podem coexistir: o anterior é pausado e destruído ao terminar a saída, cancelando a leitura pendente. Usa os
serviços existentes para reações, comentários e visualizações. Esses serviços
agora aceitam também Shorts públicos, preservando as regras dos vídeos comuns.
Os Shorts não passam a contar como aulas concluídas nem alteram o progresso
dos módulos. Nenhuma migration ou alteração de dados legados é necessária.

No desktop: vídeo 9:16, capa desfocada ao fundo, botões laterais e navegação
por setas, roda do mouse e teclado (com foco no conteúdo). No celular: ações
sobrepostas, gesto vertical e setas como alternativa acessível. Comentários
abrem um painel lateral com campo de envio no rodapé em telas largas e uma superfície inferior no celular. O painel reutiliza todas as funções dos comentários dos vídeos comuns.

O player começa com som, repete o vídeo e oferece pausa e som. A qualidade é
automática. Abrir comentários ou ocultar a aba pausa o vídeo. Autoplay bloqueado
mantém o botão de reproduzir; falhas mostram uma ação de tentar novamente.
A transição vertical move o vídeo anterior e o próximo juntos e respeita movimento reduzido.

Requer a opção Vimeo `controls=0` disponível na conta e incorporação permitida
para o domínio da academia. A contagem usa a proteção existente contra views
repetidas em 24 horas. As tabelas transacionais dos serviços existentes devem
estar com as migrations do projeto aplicadas; este trabalho não as executa.

Teste: `node --conditions=react-server --import tsx --test tests/home/shorts.test.ts`

O Short válido mais recente vem primeiro; os demais são embaralhados no servidor
com Fisher–Yates, sem mudar a consulta SQL. A ordem permanece estável durante
a navegação do feed. Links `/?secao=shorts&short=ID` abrem o vídeo indicado;
IDs indisponíveis usam o primeiro item. Compartilhar usa o recurso nativo do
dispositivo quando disponível, ou copia esse link para a área de transferência.
Há skeletons para o carregamento da página, do player e dos dados e ações do vídeo.
