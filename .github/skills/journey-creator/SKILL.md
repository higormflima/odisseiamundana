---
name: journey-creator
description: Crie ou prepare uma nova viagem do Odisseia Mundana a partir de vídeos e fotos. Use para pedidos como "criar uma viagem nova", "criar página nova", "nova viagem", "adicionar viagem", "preparar uma viagem para o site", "criar jornada" ou "publicar uma viagem". Coordene coleta, transcrições, metadados, fotos, páginas PT/EN, galerias, mapa, validação e prévia, sempre deixando a publicação final sob decisão do proprietário.
---

# Journey Creator

Conduza uma nova viagem do estado inicial até uma entrega pronta para revisão,
com o menor número possível de decisões técnicas exigidas do proprietário.

## Fonte da verdade

Antes de executar tarefas, leia:

- `AGENTS.md`;
- `PROJECT_BRIEF.pt-BR.md`;
- `docs/i18n.pt-BR.md`;
- `imports/photos/README.md`;
- `schemas/journey.schema.json`;
- `schemas/video.schema.json`;
- o `README.pt-BR.md` nas seções de fotografias, galeria e publicação.

Em caso de alteração visual, leia também
`media/branding/BRAND_GUIDELINES.md`. Para tabelas de custos, leia
`docs/cost-tables.pt-BR.md`.

Não replique regras completas nestes arquivos. Trate-os como contratos que
podem evoluir.

## Ativação

Ative esta skill quando a intenção envolver criar, cadastrar, preparar ou
publicar uma viagem, inclusive sem o nome exato da skill. Exemplos:

- "criar uma viagem nova";
- "criar página nova";
- "nova viagem";
- "adicionar viagem";
- "preparar esta viagem para o site";
- "criar jornada";
- "publicar uma viagem".

Se a intenção for revisar ou publicar uma viagem já existente sem criar seus
artefatos, aplique apenas as etapas restantes e preserve tudo já aprovado.

## Princípios

- Converse e documente decisões em português brasileiro.
- Use identificadores técnicos em inglês.
- Escreva o conteúdo editorial em primeira pessoa do plural.
- Não invente datas, participantes, valores, locais, rotas ou avaliações.
- Datas de viagem vêm de transcrições revisadas ou confirmação explícita do
  proprietário, nunca da data de publicação no YouTube.
- Preserve fontes recebidas e transcrições brutas sem alteração.
- Não inclua notas internas, proveniência ou avisos de processo nas páginas
  publicadas.
- Mantenha YAML, MDX e apresentação Astro separados.
- Não faça uma viagem virar `published` sem autorização explícita.
- Nunca solicite ou registre cookies, credenciais ou tokens no chat ou no Git.
- Não abra, analise, extraia EXIF ou processe fotos recebidas em
  `imports/photos/` sem autorização explícita para aquele lote.
- Uma autorização de lote vale apenas para o caminho informado e para a tarefa
  atual.

## Entrada

1. Pergunte o que ainda não foi fornecido:
   - nome ou identificação da viagem;
   - URL da playlist ou URLs/IDs dos vídeos;
   - pasta ou lote de fotos;
   - informações confirmadas que os vídeos não comprovem.

2. Detecte o `journey_id` proposto. Se o nome puder gerar mais de um identificador
   razoável, sugira o mais simples e peça confirmação.

3. Pergunte separadamente sobre análise das fotos:

   > Posso analisar e processar o lote `CAMINHO` nesta sessão? Isso permite
   > abrir as imagens, ler EXIF, gerar descrições, otimizar versões e criar
   > miniaturas. Responda "sim", "não" ou "depois".

   Se a resposta for "não" ou "depois":

   - não abra ou analise os arquivos;
   - não extraia metadados;
   - não gere derivados;
   - continue com as tarefas independentes das fotos;
   - mantenha as tarefas de galeria bloqueadas ou puladas, conforme a escolha
     do proprietário.

## Planejamento obrigatório

Antes de alterar arquivos, apresente uma lista numerada com o status inicial.
Use estes estados:

- `[ ]` pendente;
- `[~]` em andamento;
- `[x]` concluída;
- `[-]` pulada;
- `[!]` bloqueada;
- `[?]` aguardando decisão.

Use o plano base abaixo e adapte apenas o que for necessário:

1. Sincronizar a branch com a `main` preservando alterações locais.
2. Confirmar vídeos, ordem, exclusões e vídeos sem narração.
3. Obter metadados dos vídeos e preservar fontes existentes.
4. Extrair legendas/transcrições disponíveis com `yt-dlp`.
5. Revisar transcrições em arquivos separados e registrar incertezas.
6. Extrair fatos, datas, geografia, atividades, custos e lacunas.
7. Confirmar ou omitir fatos que continuem incertos.
8. Processar fotos autorizadas e criar variantes seguras para o site.
9. Criar metadados YAML da viagem e dos vídeos.
10. Criar conteúdo editorial PT e EN.
11. Criar a galeria e selecionar capa/destaques.
12. Integrar página, listagem, galeria, mapa e busca.
13. Validar schemas, referências, imagens, testes e build.
14. Abrir ou atualizar a prévia local.
15. Apresentar relatório e solicitar a decisão final.

Depois de apresentar o plano, pergunte em uma única interação:

- quais tarefas o proprietário deseja pular agora;
- se há vídeos sem narração a excluir;
- se a análise das fotos está autorizada;
- se há uma data, nota, avaliação ou informação essencial confirmada
  manualmente.

Não comece tarefas irreversíveis antes dessa confirmação. Se uma tarefa puder
ser executada com segurança, prossiga sem pedir nova autorização.

## Execução

### Checkpoints

Atualize a lista após cada tarefa ou pequeno grupo relacionado. Ao mudar de
fase, mostre somente:

- o que acabou de ser concluído;
- a próxima tarefa;
- eventuais bloqueios ou decisões.

Não repita todo o plano sem necessidade.

### Vídeos e legendas

- Aceite playlist, URL ou ID.
- Preserve a ordem informada pelo proprietário ou pela playlist.
- Crie registros em `metadata/videos/<journey-id>/`.
- Verifique se `yt-dlp --version` está disponível. Se não estiver, informe a
  dependência e peça autorização antes de instalá-la.
- Extraia legendas e metadados públicos sem baixar o vídeo:
  - playlist: `yt-dlp --skip-download --write-subs --write-auto-subs
    --sub-langs "pt.*" --sub-format vtt --convert-subs vtt --write-info-json
    -o "transcripts/journeys/<journey-id>/%(id)s.%(ext)s" "<playlist-url>"`;
  - para vídeos avulsos, repita a URL ou execute uma chamada por vídeo;
  - preserve a ordem da playlist informada pelo YouTube.
- Prefira legenda manual em português; use legenda automática apenas quando a
  manual não existir e marque-a para revisão.
- Preserve os arquivos baixados com o ID do vídeo. Converta ou normalize em uma
  cópia de revisão, nunca substituindo a fonte bruta.
- Use os arquivos `.info.json` de `yt-dlp` para preencher os registros em
  `metadata/videos/<journey-id>/`, preservando campos manuais existentes.
- Não use cookies de navegador ou opções autenticadas por iniciativa própria.
  Para vídeo privado, com restrição ou sem faixa acessível, informe o bloqueio
  e peça uma fonte alternativa autorizada.
- Registre legendas ausentes, automáticas, ambíguas, restritas e vídeos sem
  narração no inventário interno da viagem.
- Nunca trate a ausência de legenda como ausência de conteúdo; solicite outra
  fonte apenas quando for necessária para publicar um fato.

### Transcrições

- Preserve cada fonte em arquivo original.
- Faça correções em arquivo separado.
- Marque trechos incertos no registro de revisão.
- Extraia apenas informações sustentadas e registre proveniência.

### Fotos

Com autorização explícita:

1. inventarie o lote sem sobrescrever arquivos;
2. preserve os originais;
3. corrija orientação e remova metadados privados dos derivados;
4. gere versões otimizadas e miniaturas;
5. confira dimensões e conteúdo;
6. escreva `alt` factual, não especulativo;
7. escolha capa e destaque de maneira editorial;
8. registre os caminhos no YAML da viagem.

Sem autorização, pule ou bloqueie as tarefas 8 e 11, mas não interrompa tarefas
independentes das fotos.

### Metadados

- Crie `metadata/journeys/<journey-id>.yaml`.
- Preencha somente campos conhecidos.
- Omita desconhecidos; não use `null` como substituto.
- Registre proveniência separando `manual`, `transcript`, `youtube_metadata`,
  `external_source` e `ai_inference`.
- Não marque inferência de IA como `confirmed`.
- O mapa deve usar apenas ponto representativo confirmado.

### Conteúdo editorial

- Crie pelo menos `overview.mdx` e `overview.en.mdx` quando houver conteúdo
  suficiente para os dois idiomas.
- Use `draft` durante a produção.
- Mude para `reviewed` quando os artefatos estiverem completos e validados.
- Remova das páginas publicadas qualquer nota como "o vídeo menciona",
  "a transcrição indica", avisos de revisão ou fontes internas.
- Use o título e a estrutura editorial mais adequados à viagem; não force um
  modelo idêntico para destinos diferentes.
- Use `CostTable` para preços e custos.

### Galeria, mapa e listagens

- Integre fotos autorizadas à galeria da viagem e à coleção global.
- Garanta textos alternativos PT/EN.
- Mantenha no máximo seis fotos na seção global de destaques fotográficos.
  Uma foto nova só entra mediante substituição explícita de uma existente;
  nunca acrescente automaticamente um sétimo destaque ao criar uma viagem.
- Se não houver vídeo principal, use a capa da galeria no card do mapa.
- Verifique que o artigo, a lista, a galeria e o mapa apontam para os mesmos IDs
  e caminhos localizados.
- Em desenvolvimento, `draft` e `reviewed` devem poder ser inspecionados.
- Na produção, somente `published` deve aparecer.

## Validação

Execute, na menor sequência adequada ao que mudou:

1. `pnpm validate:metadata`;
2. testes focados para as funções modificadas;
3. `pnpm test`;
4. `pnpm build`;
5. verificação das rotas PT/EN da viagem, da galeria e da homepage.

Não converta falha em sucesso. Corrija a causa ou apresente o bloqueio.

## Decisões que exigem o proprietário

Interrompa e pergunte quando houver:

- duas datas conflitantes;
- fatos relevantes ausentes nas fontes;
- custo sem moeda ou período;
- nome, identificador ou geografia ambíguos;
- escolha editorial entre conteúdo sensível ou divergente;
- autorização de fotos ausente ou não abrangente;
- legenda indisponível necessária para confirmar o relato;
- alteração visual ou arquitetura fora dos padrões existentes;
- decisão de mapa;
- publicação de conteúdo ainda não verificado.

Agrupe perguntas relacionadas em uma única interação.

## Encerramento

Apresente um relatório curto contendo:

- artefatos criados;
- números relevantes, como vídeos, transcrições, fotos e páginas;
- itens pulados;
- bloqueios restantes;
- resultado de testes/build;
- links da prévia local.

Ao final, faça exatamente uma pergunta com três opções:

1. **Revisar e aprovar:** manter em `reviewed`, abrir prévia e aguardar
   comentários;
2. **Deixar em draft:** manter em `draft` para continuar outro dia;
3. **Publicar direto:** aplicar `published` somente porque o proprietário
   aprovou explicitamente o relatório, validar novamente e preparar o
   commit/deploy conforme solicitado.

Nunca publique silenciosamente. Registre no relatório qual opção foi escolhida.
