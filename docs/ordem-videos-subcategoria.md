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
