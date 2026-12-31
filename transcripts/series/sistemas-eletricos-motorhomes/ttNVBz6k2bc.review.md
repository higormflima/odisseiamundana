# Registro de revisão da transcrição

- Vídeo: [#5 Sistemas Modernos](https://www.youtube.com/watch?v=ttNVBz6k2bc)
- ID do vídeo: `ttNVBz6k2bc`
- Série: Sistemas Elétricos para Motorhomes (`sistemas-eletricos-motorhomes`), posição 6
- Idioma identificado pelo YouTube: português (`pt-orig`)
- Tipo: legendas geradas automaticamente (ASR)
- Estado: revisão textual preliminar; não revisada no áudio; decisões do proprietário registradas em 2026-12-30. Cálculos e itens de segurança precisam de validação antes de publicar
- Fonte bruta: `imports/youtube/channel/ttNVBz6k2bc.raw.pt-orig.vtt` (preservada sem alterações)

## Confirmações do proprietário (2026-12-30)

| Tema | Confirmação |
|---|---|
| Nome do apresentador | **Higor** (não “Igor”) |
| Profundidade de descarga do LiFePO4 | **80 a 90%** como recomendação do curso (decisão de 2026-12-30; substitui o 100% confirmado antes). A legenda diz 85%, que está dentro da faixa |
| Painel solar | Foi escolhido o painel **disponível para compra** (595 W); a diferença em relação ao cálculo de 653 Wp é decisão de compra, não erro de transcrição |
| Data de publicação | **2026-04-18**, conforme o YouTube |

## Correções na leitura automática

| Tempo aproximado | Texto automático | Correção sugerida | Base |
|---|---|---|---|
| 00:00:02–00:00:29 (várias) | “motorome” | **motorhome** | Ortografia |
| 00:02:02–00:02:04 | “motor homeome” | **motorhome** | Ortografia (repetição do ASR) |
| 00:06:51–00:06:55 | “Motro Home” | **Motorhome** | Ortografia |
| 00:07:58–00:08:01 | “Life PO4” | **LiFePO4** | Denominação técnica; ASR |
| 00:08:01 e 00:08:38 | “até 85% dela” e “esses 85% aqui já tá para uma bateria de lítio” | **80 a 90%** (profundidade de descarga do LiFePO4) | Decisão do proprietário em 2026-12-30, que substitui o 100% confirmado antes. O “85%” de eficiência do inversor (00:05:03) é outro dado e não muda |
| 00:09:13 | “ah, Igor, eu quero ter dois dias” | **Higor** | Confirmado pelo proprietário em 2026-12-30 |
| 00:06:35 | “1187 WH” | **1.187 Wh** | Unidade e separador decimal |
| 00:06:46–00:06:49 | “274 wat hora” | **274 Wh** | Unidade |
| 00:09:57–00:10:06 | “precisa de 269, o mínimo… uma bateria de 269h” | **269 Ah** (bateria) | Unidade: capacidade da bateria em ampère-hora; a primeira ocorrência também precisa de unidade (ver “Trechos incertos”) |
| 00:11:21 | “653 e W pico” | **653 Wp** | Unidade. “[roncando]” é artefato do ASR e não deve ser publicado |
| 00:14:20–00:14:25 | “2361 VA ou 2,3 KVA” | **2.361 VA ou 2,3 kVA** | Unidade (símbolo “kVA”) |
| 00:17:22 | “ela tem 280 em 12 V” | **280 Ah em 12 V** | Unidade ausente; ver “Trechos incertos” |
| 00:18:05 | “carregador… da marca famosa aí Victon” | **Victron** | Marca; ASR |
| 00:18:45–00:18:46 | “o Victum” | **Victron** | Marca; ASR |
| 00:19:46–00:19:50 | “acendimento automático do cook aqui” | **cooktop** | Termo técnico; confirmar no áudio |
| 00:21:38–00:21:41 | “portafusíveis” | **porta-fusíveis** | Ortografia |

## Trechos incertos

| Tempo aproximado | Trecho | Motivo |
|---|---|---|
| 00:09:57–00:10:01 | “a gente precisa de 269, o mínimo, né?” | Unidade ausente antes de “269” (provável “269 Ah”). A fala precisa de unidade explícita |
| 00:15:37–00:15:46 | “precisava de pelo menos 560 W… um painel solar de 595 W” | **Decisão do proprietário:** o painel escolhido foi o disponível para compra. Registro: o cálculo citado em 00:11:21 é 653 Wp, acima dos 595 W |
| 00:17:07–00:17:22 | “bateria da JH Power… 280 em 12 V” | Confirmar a marca (“JH Power”) e a capacidade (280 Ah) na ficha do produto |
| 00:18:54 | “outra opção… carregador de baterias” | Sem contexto suficiente; confirmar o equipamento citado |
| 00:14:20 | “2361 VA ou 2,3 KVA” | Confirmar o cálculo de potência do inversor (ver “Afirmações técnicas”) |
| 00:18:05 | “Orion do marca famosa aí Victon” | Modelo “Orion” pode ser “Orion-Tr” (nome comercial). Confirmar na ficha do fabricante |

## Afirmações técnicas para validação

| Tempo aproximado | Afirmação | Motivo da validação |
|---|---|---|
| 00:05:03–00:05:05 | Inversor tem 85% de eficiência | Consistente com o vídeo #2; confirmar com a ficha do inversor |
| 00:06:35–00:06:49 | Consumo total de 1.187 Wh (1 painel) e 274 Wh (outro), com soma | Cálculo de consumo; conferir a planilha |
| 00:08:01 e 00:08:38 | LiFePO4 com profundidade de 85% | **Ajustado para 80 a 90%** pela decisão do proprietário (ver “Correções”) |
| 00:09:13 | “dois dias completos de energia” como critério de dimensionamento | Premissa de projeto; confirmar se é a escolha adotada |
| 00:14:20–00:14:25 | Potência de inversor de 2.361 VA (≈ 2,3 kVA) | Cálculo a conferir; regra de arredondamento para o inversor comercial |
| 00:17:49–00:17:57 | Ligar o alternador diretamente na bateria é “totalmente não recomendado” | Afirmação técnica correta em linhas gerais; a fala explica o motivo (corrente não filtrada). Validar com fontes técnicas e com o fabricante do alternador/DC-DC |
| 00:13:21–00:13:57 | Disjuntores de corrente alternada em circuito de corrente contínua | **Segurança.** Verificar antes de publicar; o vídeo #3 traz o mesmo tema com um relato de uso indevido |

## Conferido sem alteração

- Bateria estacionária de 280 Ah escolhida no vídeo é maior que o mínimo de 269 Ah citado (consistente).
- Uso de carregador DC-DC como alternativa ao alternador (explicação geral, 00:18:05).

## Ainda pendente

- Revisar o áudio linha a linha.
- Validar os itens de segurança elétrica com profissional habilitado.

## Decisões aplicadas na página (2026-12-31)

- A ligação direta do alternador na Iveco aparece como alerta. Aprovado pelo proprietário.
- A aula explica por que o painel de 595 W ficou abaixo dos 653 Wp calculados, com a decisão de compra registrada acima.
- Marca da bateria não publicada, porque a grafia “JH Power” não foi confirmada.
- **Revisão técnica concluída:** o proprietário informou em 2026-12-31 que um eletricista revisou a aula 5 e o PDF “Três diagramas elétricos de motorhome” (`technical_review: approved`). O nome do profissional não foi informado.
- **Versão em inglês:** o proprietário informou em 2026-12-31 que o eletricista também aprovou a aula 5 e o PDF de diagramas em inglês, que acrescentam AWG, 120 V e 230 V e normas de outros países.
