# Envio dos vídeos legados ao Vimeo

Execute os comandos na raiz do projeto com Node e dependências instaladas.
O script lê **somente** o arquivo `.env.local` (ou `--env CAMINHO`), usando
`DATABASE_URL` e `VIMEO_ACCESS_TOKEN`. Exige banco MySQL local; não herda
credenciais de produção do ambiente do terminal. O token precisa permitir
leitura, upload e criação/edição de pastas na conta Vimeo de destino.

## Comandos

```powershell
# Inventário e conferência com o banco dev, sem chamadas ao Vimeo
node scripts/migrate-legacy-videos.mjs

# Piloto: processa um arquivo ainda não concluído
node scripts/migrate-legacy-videos.mjs --upload --limit 1

# Envia todos os arquivos, sequencialmente; também retoma execução interrompida
node scripts/migrate-legacy-videos.mjs --upload

# Atualiza o relatório de processamento, sem criar vídeos ou pastas
node scripts/migrate-legacy-videos.mjs --status-only
```

Origem padrão: `C:/Users/Okajima/Documents/academia-okajima-old/upload/videos`.
`--source` recebe a raiz da academia antiga, não a pasta upload/videos.
Destino: `Shorts/ANO/MÊS`, seguindo as pastas originais. Todos os arquivos
de vídeo são enviados, inclusive os sem correspondência no banco e variantes.
Não há conversão ou exclusão de arquivos. A qualidade final depende do Vimeo.
Título e descrição vêm do banco quando a correspondência é única; nos demais
casos, o nome do arquivo vira o título. A capa é gerada pelo Vimeo nesta versão.
A privacidade segue o upload atual da academia (`view: disable`, embed only).
Confira as permissões de incorporação da conta durante o piloto.

## Controle e retomada

Saída padrão: `.local/shorts-vimeo/`, ignorada pelo Git.

- `state.json`: estado de retomada, ID Vimeo salvo antes do envio, hash SHA-256,
  correspondência original e URL TUS. Preserve este arquivo e não o compartilhe:
  a URL de upload é sensível.
- `report.json`: relatório de todos os vídeos, sem URL de upload.
- `updates-vimeo.json`: somente correspondências únicas já processadas, com
  `id`, novo `vimeo`, `previousVimeo` e caminho original.
- `run.lock`: impede duas execuções simultâneas na mesma pasta de controle.

O script **não executa INSERT, UPDATE ou DELETE no banco**. O relatório serve
para uma etapa posterior que alterará **apenas `videos.vimeo`**, verificando o
ID, caminho original e valor anterior antes de atualizar. Título, descrição,
categoria, caminho local e demais campos não serão alterados. A elegibilidade
fica congelada no primeiro inventário: registros criados depois não entram.
Ambiguidades ficam fora do relatório de updates; não há associação por título.

Os uploads TUS retomam a partir do offset do Vimeo. O script confirma o hash
antes de retomar e não cria outro vídeo para um ID já registrado. O progresso
mostra bytes transferidos; processamento do Vimeo é uma etapa separada. Repita
`--status-only` mais tarde até os vídeos ficarem prontos. Erros de processamento
ficam registrados e não entram nos updates; exigem diagnóstico no Vimeo.

Após Ctrl+C ou encerramento abrupto, confira que não há processo executando e
remova **apenas** `.local/shorts-vimeo/run.lock` antes de retomar. Preserve os
outros arquivos. Não use outra pasta de saída para retomar o mesmo lote.

Se uma criação ficar no estado `creating`, o script para sem repetir o POST:
o Vimeo pode ter criado o vídeo sem devolver a resposta. Confira a biblioteca.
Se existir, reconcilie seu `vimeoId`, `uploadUrl` e estado `uploading` no arquivo
de controle com os dados reais da API. Se for confirmado que não foi criado,
retorne o estado a `pending`. Não apague o inventário para contornar esse caso.
Pastas são procuradas antes de criar; nomes duplicados exigem revisão manual.

## Validação

```powershell
node --test tests/vimeo/legacy-migration.test.mjs
```

Documentação Vimeo: https://help.vimeo.com/hc/en-us/articles/22366164249105-How-to-upload-videos-by-using-the-Vimeo-API
