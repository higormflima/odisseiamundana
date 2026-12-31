# Registro de revisão da transcrição

- Vídeo: [#2 Dimensionamento do Sistema](https://www.youtube.com/watch?v=oFDV3xsheTI)
- ID do vídeo: `oFDV3xsheTI`
- Série: Sistemas Elétricos para Motorhomes (`sistemas-eletricos-motorhomes`), posição 3
- Idioma identificado pelo YouTube: português (`pt-orig`)
- Tipo: legendas geradas automaticamente (ASR)
- Estado: revisão textual preliminar; não revisada no áudio; decisões do proprietário registradas em 2026-12-30. Valores de preço não devem ser publicados sem fonte datada
- Fonte bruta: `imports/youtube/channel/oFDV3xsheTI.raw.pt-orig.vtt` (preservada sem alterações)

## Confirmações do proprietário (2026-12-30)

| Tema | Confirmação |
|---|---|
| Nome do apresentador | **Higor** (não “Igor”) |
| Preços de bateria (R$ 500 × “mais de R$ 1.000”) | Ignorar a divergência; **manter a legenda como está** |
| Valor “5825h” | **Manter como está** |
| Data de publicação | **2026-04-18**, conforme o YouTube |

## Correções na leitura automática

| Tempo aproximado | Texto automático | Correção sugerida | Base |
|---|---|---|---|
| 00:00:19 e 00:00:21 | “Odissé Mundana” | **Odisseia Mundana** | Nome do canal no YouTube (`imports/youtube/channel/`) |
| 00:00:21 e 00:00:24 | “Eu sou o Igor” | **Higor** | Confirmado pelo proprietário em 2026-12-30 |
| 00:00:53, 00:01:00, 00:01:04 | “motorome” | **motorhome** | Ortografia |
| 00:03:33–00:03:36 | “spot lleds” | **spots LED** | Ortografia |
| 00:03:36 | “3 wat cada um” | **3 W cada um** | Unidade; ortografia |
| 00:08:48 | “solação de área média” | **insolação média** | Ortografia; o termo do dado é “insolação média diária” |
| 00:16:55 | “Iveco dele 3510, ano 98, o Shivum” | **Iveco Daily 3510, ano 1998, o Chivunk** | Registro do projeto: Iveco Daily 35.10, 1998, Chivunk |

## Trechos incertos

| Tempo aproximado | Trecho | Motivo |
|---|---|---|
| 00:03:10–00:03:13 | “Alguns deles, eu acho que são bivolts” | Fala hesitante; não tratar como dado confirmado |
| 00:04:29–00:04:32 | “sempre aperte ES depois” | Tecla citada na planilha; “ES” pode ser erro do ASR (ex.: “Enter” ou “Esc”). Confirmar na planilha |
| 00:09:02 | “Atlas Solarimétrico do Brasil” | Confirmar o nome exato da fonte e o ano da edição consultada |
| 00:09:13–00:09:27 | “o amarelo são 6 horas”; “esse azul… 4 horas” | Valores de insolação lidos de legenda de mapa. Conferir com a legenda oficial da fonte |
| 00:10:08–00:10:13 | “97.8 8 wat pico” | Provável “97,88 Wp”. Confirmar o valor na planilha |
| 00:12:56–00:13:02 e 00:15:41–00:15:45 | “cada uma é R$.500” × “mais de R$ 1.000 cada uma” | Divergência de preço **ignorada pelo proprietário**; legendas mantidas como estão |
| 00:15:24–00:15:30 | “3 horas por dia… 5825h” | **Mantido como está pelo proprietário.** Registro: os números ditos não reproduzem o valor (2,6 kW × 3 h = 7.800 Wh) |

## Afirmações técnicas para validação

| Tempo aproximado | Afirmação | Motivo da validação |
|---|---|---|
| 00:06:15 | Potência a ser atendida é dividida por 85%, eficiência do inversor | Fórmula consistente com o vídeo #3 (85%). Confirmar a eficiência do inversor real |
| 00:14:54–00:15:06 | Ar-condicionado de 9.000 BTUs “tem 2,6 kW” | 9.000 BTU/h é a capacidade de refrigeração, não necessariamente o consumo elétrico. A planilha usou 2.600 W como consumo. Confirmar a potência elétrica na ficha técnica do aparelho |
| 00:14:01–00:14:31 | Frigobar de 120 L a 127 V com 70 W | Consumo citado; confirmar na ficha técnica |

## Conferido sem alteração

- Bateria de 240 Ah citada no cálculo (“três baterias de 240”), compatível com a Heliar Freedom DF4001 240 Ah do registro do projeto.
- Iveco Daily 3510, ano 1998 (registro do projeto, após a correção de nome da van).

## Ainda pendente

- Revisar o áudio linha a linha.
- Confirmar os preços de bateria e de ar-condicionado com fonte datada, antes de qualquer uso público.

## Decisões aplicadas na página (2026-12-31)

- Ar-condicionado de 9.000 BTU/h: os 2.600 W do vídeo são capacidade de refrigeração, não consumo. A aula usa cerca de 800 W elétricos, conforme o catálogo citado nela. Correção aprovada pelo proprietário.
- O valor “5825h” e os preços ditos no vídeo não foram publicados.
- Chumbo-ácido com 30% de descarga, com nota sobre os 20% iniciais do Planejador Elétrico. Aprovado pelo proprietário.
