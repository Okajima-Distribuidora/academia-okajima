# Miniaturas do Vimeo

A tela de detalhes aceita somente envio de imagem. Selecionar um quadro do
vídeo não está mais disponível. O editor lista as imagens do Vimeo e identifica
a principal pelo Toggle rosa. O miniplayer é recriado quando a principal muda.

O envio pela Academia tem limite de 5 miniaturas por vídeo, incluindo as que
já existem no Vimeo. Com 5 ou mais, a opção de envio fica oculta. O servidor
consulta a contagem sem cache antes de enviar e bloqueia se a consulta falhar.
Essa regra não limita envios feitos diretamente no Vimeo, nem remove excedentes
existentes. A verificação de contagem não é uma operação atômica com a criação
no Vimeo; envios simultâneos de sessões diferentes podem ultrapassar o limite.

O menu de cada imagem permite baixar ou excluir, com confirmação. A principal
não pode ser excluída: escolha outra primeiro. A exclusão chama DELETE na URI
da miniatura no Vimeo e invalida os caches. A opção de envio reaparece abaixo
do limite. Essas operações exigem administrador no servidor.

Fluxo autorizado somente para administradores:

1. A Academia valida JPG/PNG, até 5 MB (limite local, não uma afirmação sobre o limite do Vimeo).
2. O servidor decodifica a imagem, rejeita animação e limita a 40 milhões de pixels.
3. POST `/videos/{id}/pictures` cria uma miniatura inativa.
4. PUT no `link` retornado envia os bytes da imagem, sem expor o token ao navegador.
5. PATCH na `uri` retornada com `active: true` define a principal.
6. O cache da apresentação é invalidado e o editor recarregado.

A imagem anterior não é removida. Falha de upload não ativa a nova imagem;
o servidor tenta remover apenas o registro temporário que acabou de criar.

O editor consulta a lista de miniaturas sem cache. Se a principal ativa difere
da apresentação em cache, uma Server Action autenticada confirma a diferença
e invalida a tag daquele vídeo. As listagens clientes do Studio também são
invalidadas. A apresentação tem revalidação de 5 minutos como proteção para
mudanças feitas diretamente no Vimeo sem abrir o editor. Essa revalidação é
sob demanda, não um processo de sincronização em segundo plano.
Falhas de ativação são informadas sem excluir imagens existentes.
O envio independe de Salvar título/descrição e não muda a privacidade no Vimeo.

Referências oficiais:
- https://developer.vimeo.com/api/upload/thumbnails
- https://github.com/vimeo/vimeo.py/blob/master/vimeo/upload.py (`UploadPictureMixin`)
- https://help.vimeo.com/hc/en-us/articles/12426471350289-How-to-change-the-thumbnail-image-for-my-video
