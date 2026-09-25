# Destaques da home

## Seleção e preenchimento

O Studio permite selecionar e ordenar vídeos de destaque. `videos.featured`
guarda a posição (maior que zero); zero significa sem marcação. A seleção
passa a ser usada quando existe a configuração `home_featured_selection_saved`.
A quantidade configurada vai de 1 a 5 vídeos (padrão: 3).

Somente vídeos públicos, aprovados, prontos, não excluídos e sem erro de
conversão são elegíveis. Filmes, lives e shorts não entram nesse catálogo.
Se faltarem selecionados elegíveis, a home completa com os vídeos públicos
elegíveis mais recentes, sem repetir os já selecionados. A ordenação usa a
maior data entre publicação e cadastro, com desempate pelo ID.

Com uma seleção salva, o preenchimento é persistido. Sem vídeos suficientes,
a home exibe menos destaques e mantém as reservas ainda sem substituto.

O card “Vídeos do Destaque” e sua prévia no Studio carregam a mesma seleção
efetiva da home, incluindo os substitutos automáticos, na mesma ordem e
quantidade. A abertura da home ou do Studio reconcilia reservas antigas e
substitutos indisponíveis de forma idempotente. Salvar a ordem não apaga as
reservas dos vídeos privados nem transforma substitutos em definitivos.

## Tornar privado

Ao selecionar Privado para um vídeo marcado como destaque, tanto na listagem
quanto nos detalhes, o Studio pede confirmação. O checkbox começa desmarcado:

- Desmarcado: reserva a posição do original e persiste um substituto no fim da
  sequência. O substituto pode ser movido e salvo independentemente da reserva.
  Ao voltar a público e elegível, o original retoma a posição reservada e o
  substituto sai. Os demais mantêm sua ordem relativa. Se a quantidade tiver
  diminuído, a posição de retorno é limitada à última vaga disponível.
- Marcado: torna privado e zera `featured` na mesma transação. A vaga é
  preenchida pelo último vídeo público elegível disponível.
- Cancelar: não altera a privacidade nem a marcação.

A vaga também é preenchida temporariamente quando o checkbox fica desmarcado.
Nos detalhes, confirmar o modal apenas prepara a escolha; é necessário clicar
em Salvar. Na listagem, confirmar o modal já salva a mudança.

O Studio identifica “Substituto de [título]”. A posição exibida é a posição
atual do substituto; a reserva pertence ao original. Exemplo: A/B/C/D, B privado
produz A/C/D/S; mover S para o início produz S/A/C/D; B público restaura A/B/C/D.

Se um substituto ficar privado ou excluído, outro elegível ocupa a vaga no fim,
sem criar uma cadeia de reservas. Sem candidato, a reserva permanece vazia.
Remover o original do destaque ou excluí-lo libera a reserva: o substituto
passa a definitivo. Remover apenas o substituto da lista não cancela a reserva;
o preenchimento automático pode selecioná-lo novamente se ainda for o mais recente.
Um vídeo sem reserva pode voltar pelo preenchimento automático, mas não tem
prioridade nem posição anterior garantidas.

## Persistência e implantação

Aplicar a migration `20260926000000_featured_substitutions` antes do código.
Ela adiciona em `videos` os campos `featured_substitute_id` (FK e índice único),
`featured_reserved_position` e `featured_reserved_at`. São estado operacional
atual, não histórico de eventos; ficam nulos ao encerrar a reserva. O campo
`featured` continua guardando a ordem pública e a marcação de originais privados.

Vídeos já privados com marcação são reconciliados usando a posição que ainda
está gravada. Uma posição apagada por versões anteriores não pode ser recuperada.
A linha `home_featured_write_lock` em `config` serializa as transações de
privacidade, configuração e reordenação. Todas as mudanças locais são atômicas.
Salvar uma ordem baseada numa lista desatualizada é rejeitado.
Não há consultas adicionais ao Vimeo para resolver a substituição.

O servidor exige confirmação na transição de um vídeo marcado para privado.
Editar outros campos de um vídeo já privado não exige nova confirmação.
A alteração invalida as páginas para atualizar o catálogo e a navegação.

## Implementação

- `lib/home/catalog.ts`: elegibilidade, ordenação e preenchimento automático.
- `lib/studio/featured/index.ts`: configurações e seleção manual.
- `lib/studio/featured/replacement-rules.ts`: transições e reserva de posição.
- `lib/studio/featured/replacements.ts`: bloqueio, reconciliação e persistência.
- `lib/studio/content/featured-privacy.ts`: regra de confirmação e remoção.
- `lib/studio/content/index.ts`: gravação transacional da privacidade.
- `components/studio/content/featured-privacy-dialog.tsx`: confirmação compartilhada.
