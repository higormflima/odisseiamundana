# Registro de revisão da transcrição

- Vídeo: [#4 Bateria de Lítio](https://www.youtube.com/watch?v=xXvKpd7_SNY)
- ID do vídeo: `xXvKpd7_SNY`
- Série: Sistemas Elétricos para Motorhomes (`sistemas-eletricos-motorhomes`), posição 5
- Idioma identificado pelo YouTube: português (`pt-orig`)
- Tipo: legendas geradas automaticamente (ASR)
- Estado: revisão textual preliminar; não revisada no áudio; decisões do proprietário registradas em 2026-12-30. Preços e durações de vida útil são afirmações de fabricante ou de referência e não devem ser publicados como fatos
- Fonte bruta: `imports/youtube/channel/xXvKpd7_SNY.raw.pt-orig.vtt` (preservada sem alterações)

## Confirmações do proprietário (2026-12-30)

| Tema | Confirmação |
|---|---|
| Nome do apresentador | **Higor** (não “Igor”) |
| Profundidade de descarga do LiFePO4 | **80 a 90%** como recomendação do curso (decisão de 2026-12-30; substitui o 100% confirmado antes). Ver também a correção no vídeo #5 |
| Data de publicação | **2026-04-18**, conforme o YouTube |

## Correções na leitura automática

| Tempo aproximado | Texto automático | Correção sugerida | Base |
|---|---|---|---|
| 00:02:44–00:02:46 e 00:05:13 | “Igor” | **Higor** | Confirmado pelo proprietário em 2026-12-30 |
| 00:00:33, 00:01:30, 00:05:13 | “chumbo aço” | **chumbo-ácido** | Termo técnico; ASR |
| 00:00:46–00:03:46 (todas as ocorrências) | “Life PO4” | **LiFePO4** | Denominação técnica do fosfato de ferro-lítio; ASR |
| 00:03:01–00:03:10 e 00:04:26 | “100% da carga dela” (profundidade de descarga do LiFePO4) | **80 a 90%** | Decisão do proprietário em 2026-12-30 (substitui o 100% confirmado antes) |
| 00:01:35 | “uma bateria de lítio de 100 A pesa em torno de 11 kg” | **100 Ah** | “A” é ampère (corrente); a capacidade da bateria é em ampère-hora (Ah) |
| 00:01:41 | “bateria de chumbo ácido de 115 A” | **115 Ah** | Mesma correção de unidade |
| 00:01:59 | “baterias de lite aguentam trabalhar em temperaturas maiores” | **baterias de lítio** | ASR |
| 00:03:52 | “as de chuo apenas 5 anos” | **as de chumbo-ácido apenas 5 anos** | ASR |
| 00:04:34–00:04:38 | “bateria de 100 AH… o 100 A todo dia” | **100 Ah** (ambas) | Unidade |
| 00:04:52 | “100h para que ela não estrague… você só vai poder usar 30 horas por dia” | **100 Ah** e **30 Ah por dia** | Contexto: capacidade e consumo diário em ampère-hora; “horas” é unidade errada |
| 00:05:17 | “chumboço” | **chumbo-ácido** | ASR |
| 00:07:21–00:07:22 | “a gente utilizou a bateria de chumbo astro” | **chumbo-ácido** | ASR; ver também o registro do projeto (Heliar Freedom DF4001 240 Ah, chumbo-ácido) |

## Trechos incertos

| Tempo aproximado | Trecho | Motivo |
|---|---|---|
| 00:05:50 | “meus equipamentos vão consumir 50 no final do dia” | Valor sem unidade. Provavelmente “50 Ah”. Confirmar no áudio |
| 00:02:31–00:02:41 | “Life PO4 de 100 AH custa em torno de R$ 5.000… chumbo ácido… R$ 1.000” | Preço de referência sem fonte nem data. Não publicar como preço vigente |
| 00:07:06–00:07:11 | Bateria de chumbo-ácido “vai te atender sem problema” | Opinião do autor; manter como relato pessoal |

## Afirmações técnicas para validação

| Tempo aproximado | Afirmação | Motivo da validação |
|---|---|---|
| 00:03:01–00:03:10 | LiFePO4 pode usar 100% da carga “sem comprometer muito a vida útil” | **Ajustado para 80 a 90%** pela decisão do proprietário. Confirmar na ficha técnica da bateria específica a faixa recomendada e o efeito na vida útil |
| 00:03:15 | Chumbo-ácido recomendado com no máximo 30% de descarga | Valor usual de referência; confirmar com o fabricante |
| 00:03:46–00:03:52 | LiFePO4 “podem durar mais de 15 anos” e chumbo-ácido “apenas 5 anos” | Afirmação de tabela de fabricante; confirmar a fonte e as condições do teste (ciclos e profundidade) |
| 00:05:55–00:06:04 | 6.000 ciclos ≈ 16,4 anos; 1.000 ciclos ≈ 2,7 anos | Conta conferida: 6.000/365 ≈ 16,4 e 1.000/365 ≈ 2,7. Premissa de um ciclo por dia; confirmar |
| 00:01:59–00:02:08 | LiFePO4 é “mais segura contra incêndio” e aguenta temperaturas maiores | Generalização; confirmar com a ficha técnica e com fontes técnicas |

## Conferido sem alteração

- Bateria estacionária de chumbo-ácido 240 Ah, a Freedom DF4001, usada no projeto (`metadata/motorhome-projects/iveco-daily-3510.yaml`).
- Recomendação de usar LiFePO4 pela leveza e pelo volume reduzido (explicação geral).

## Ainda pendente

- Revisar o áudio linha a linha.
- Aplicar a faixa de 80 a 90% nos textos derivados e na aula do curso. O vídeo #5 registra 85% (ver correção naquele registro).
- Não publicar preços sem fonte datada.

## Decisões aplicadas na página (2026-12-31)

- Descarga do LiFePO4 publicada como 80% a 90%, conforme a decisão de 2026-12-30.
- Os preços do vídeo não foram publicados. A aula e o PDF comparador pedem a cotação do leitor.
- As durações em anos do vídeo foram substituídas por ciclos de fabricantes, com a fonte e a profundidade de descarga indicadas.
