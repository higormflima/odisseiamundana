# Registro de revisão da transcrição

- Vídeo: [#1 Conceitos Básicos](https://www.youtube.com/watch?v=lJr_5bIjEPs)
- ID do vídeo: `lJr_5bIjEPs`
- Série: Sistemas Elétricos para Motorhomes (`sistemas-eletricos-motorhomes`), posição 2
- Idioma identificado pelo YouTube: português (`pt-orig`)
- Tipo: legendas geradas automaticamente (ASR)
- Estado: revisão textual preliminar; não revisada no áudio; decisões do proprietário registradas em 2026-12-30
- Fonte bruta: `imports/youtube/channel/lJr_5bIjEPs.raw.pt-orig.vtt` (preservada sem alterações)

## Confirmações do proprietário (2026-12-30)

| Tema | Confirmação |
|---|---|
| Nome do apresentador | Não aparece nesta legenda; a grafia **Higor** vale para toda a série |
| Data de publicação | **2026-04-18**, conforme o YouTube |

## Correções na leitura automática

| Tempo aproximado | Texto automático | Correção sugerida | Base |
|---|---|---|---|
| 00:00:38 | “o Shivunk” | **Chivunk** | Nome da motorhome no registro `metadata/motorhome-projects/iveco-daily-3510.yaml` |
| 00:00:38 | “van Iveco Daily ano 98” | Manter; “98” corresponde a 1998 | Conferido com o registro do projeto |
| 00:02:01 | “motorome” | **motorhome** | Ortografia |
| 00:03:53–00:03:55 | “motor homeome” | **motorhome** | Ortografia (repetição do ASR) |
| 00:04:56 | “motoroma” | **motorhome** | Ortografia |
| 00:08:14 | “onda Cenoidal pura” | **onda senoidal pura** | Ortografia |
| 00:08:20 | “onda sinoal pura” | **onda senoidal pura** | Ortografia |
| 00:08:23 | “deonda senoidal quadrada ou modificada” | **de onda quadrada ou modificada** | A fala opõe “onda senoidal pura” a “onda quadrada ou modificada”; a palavra “senoidal” aqui parece ser repetição do ASR. Confirmar no áudio |
| 00:09:47–00:09:50 | “frigobido” | **frigobar** | Ortografia; o termo “frigobar” aparece no vídeo #2 |

## Trechos incertos

| Tempo aproximado | Trecho | Motivo |
|---|---|---|
| 00:00:38 | “terceiro vídeo eu vou mostrar como nós fizemos” | Referência à numeração da série. O conteúdo sobre a instalação aparece em #3 Instalações (numeração a partir de #0). Confirmar se é a intenção |

## Afirmações técnicas para validação

| Tempo aproximado | Afirmação | Motivo da validação |
|---|---|---|
| 00:06:17–00:06:20 | Em corrente alternada, “se você fizer inversão [de fase e neutro] e ligar o contrário, não tem problema” | **Segurança elétrica.** A afirmação precisa de confirmação técnica antes de qualquer publicação. Não tratar como correta sem revisão |
| 00:07:00–00:07:08 | Equipamentos de 110 ou 220 V exigem inversor de tensão | No projeto, o inversor de 500 W tem saída de 127 V (`metadata/motorhome-projects/iveco-daily-3510.yaml`). Padronizar a tensão citada |
| 00:07:33–00:07:46 | Inversor deve ter potência acima da carga (ex.: micro-ondas de 1500 W) | Regra geral; confirmar com a ficha técnica do equipamento |
| 00:08:07–00:08:39 | Onda quadrada/modificada “pode ser utilizada” em equipamentos sem motor e sem eletrônica | Generalização; confirmar com fabricantes e normas |
| 00:10:17–00:10:23 | Inversor consome energia mesmo ligado sem carga | Plausível; confirmar o valor com a ficha técnica |

## Conferido sem alteração

- “Iveco Daily ano 98” (registro do projeto: Iveco Daily 35.10, 1998).
- Inversor de 500 W em 12 V no projeto (`solar-power.mdx` publicado e registro do projeto).
- Recomendação de manter a maior parte dos equipamentos em 12 V.

## Ainda pendente

- Revisar o áudio linha a linha.
- Decidir se “motor home” (com espaço) será padronizado como “motorhome” nas páginas.

## Decisões aplicadas na página (2026-12-31)

- A afirmação de que inverter fase e neutro “não tem problema” não foi publicada.
- A tensão de tomada foi padronizada como 127 V ou 220 V; a aula explica por que se fala em “110 V”.
- Formas de onda, ciclos por descarga e consumo do inversor foram conferidos nas fontes listadas na aula.
