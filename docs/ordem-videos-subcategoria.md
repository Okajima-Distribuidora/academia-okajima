# Ordem dos vídeos por subcategoria

No Studio, “Mover vídeos” ativa uma grade editável. Arrastar pela alça permite
ordenar dentro da subcategoria ou mover para outra, inclusive para uma posição
específica entre os cards de destino. Durante o arraste, a grade e os badges ficam
parados; a miniatura do vídeo acompanha o cursor, enquanto um traço com extremidades,
como um “I”, indica o ponto de inserção.
É possível escolher antes ou depois de um card, inclusive no início/fim de uma fila
e em subcategorias vazias. Apenas soltar aplica a nova posição à prévia. Escape ou
soltar fora de uma subcategoria cancela o arraste sem mudar a grade.
O badge `#1`, `#2`, etc. mostra a posição na subcategoria e é recalculado após soltar.
Os cards não abrem o editor neste modo.
Há suporte a teclado: espaço pega/solta, setas movem e Escape cancela o arraste.
Cancelar descarta a prévia; Salvar abre o resumo para confirmar todas as alterações.
A mesma interação está disponível em “Mover Shorts”, com ordem independente.

## Edição no celular — 11/12/2026

Em telas abaixo de 640 px, a edição usa lista compacta com miniatura de 80 px,
título e comandos de toque com pelo menos 44×44 px. Subir/Descer alteram uma
posição por vez; o primeiro e o último item bloqueiam os respectivos limites.
A alça de arraste fica disponível na grade de desktop; no celular, o corpo da
lista permanece livre para rolagem.

Mover abre um diálogo com seletores nativos de subcategoria e posição final,
incluindo início/fim e subcategoria vazia. Ao trocar a subcategoria, a sugestão
é a última posição. O próprio vídeo é descontado das posições disponíveis,
inclusive quando já possui vínculo com o destino, preservando a prevenção de
duplicatas. Aplicar no diálogo modifica somente a prévia; Salvar continua
abrindo o resumo antes da confirmação que já existia. Cancelar a edição
descarta todas as mudanças locais. Vídeos e Shorts usam esse mesmo editor.

A barra de Cancelar/Salvar permanece sob o cabeçalho durante a rolagem no
celular. Os seletores têm fonte de 16 px para evitar zoom automático durante a
escolha em navegadores móveis. Não foram alterados o endpoint, o contrato de
salvamento, a transação, o controle de concorrência ou a auditoria.

Implementação local na branch `matheus-dev`, sem publicação. Antes: oito testes
existentes de prévia/movimentação aprovados. Depois: os mesmos oito e três casos
novos de posição final aprovados (11 total), Biome e typecheck aprovados.
Conferência no navegador autenticado local `/studio/categorias/8`: 390×844 com
linhas de aproximadamente 115 px, alvos de 44 px, ordenação por seta, mudança de
subcategoria/posição e barra visível após rolar; resumo em 320×740 sem overflow
horizontal; desktop com oito alças e controles móveis ocultos. Mudanças da
conferência descartadas e ordem original confirmada; nenhuma escrita de conteúdo
real. Viewport restaurada. Toque em aparelho físico ainda não conferido.

O campo `academy_video_subcategories.sort_order` pertence ao vínculo, permitindo
que o mesmo vídeo tenha posições diferentes em subcategorias distintas. O valor
padrão `2147483647` mantém a ordem legada por data decrescente e ID decrescente
até a primeira edição. Novos vínculos ficam depois dos vídeos ordenados, em ordem
de data; mover um vídeo para outra subcategoria segue essa mesma regra.

O Studio e os carrosséis de subcategorias da academia consultam primeiro a posição
salva. Listas globais de vídeos recentes e recomendações mantêm seus critérios.

A escrita exige administrador do Studio, valida categoria, subcategoria, tipo e
o conjunto completo de vídeos disponíveis. Compara a ordem vista pelo editor com
a ordem persistida para recusar alterações concorrentes. Trocas de subcategoria e
posições são salvas juntas na mesma transação, preservando vínculos não editados
e evitando duplicatas quando o destino já contém o vídeo. Repetir um pedido já
concluído não duplica os eventos de auditoria `categories:reorder` e `categories:move`. Uma falha de
escrita ou auditoria desfaz a transação inteira. O histórico inclui subcategoria,
posição anterior, posição nova, autor e timestamp do evento.

Migration: `20261211000000_video_subcategory_order`. Deve ser aplicada antes de
publicar a versão que usa a nova coluna. Não há alteração de vínculos nem de
timestamps legados.

Teste local com tabelas temporárias que não alteram conteúdos existentes:

```powershell
node --env-file=.env.local --conditions=react-server --import tsx --test tests/studio/video-subcategory-order-database.test.ts
```
