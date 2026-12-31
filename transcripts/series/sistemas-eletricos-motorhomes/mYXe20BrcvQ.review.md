# Registro de revisão da transcrição

- Vídeo: [#3 Instalações](https://www.youtube.com/watch?v=mYXe20BrcvQ)
- ID do vídeo: `mYXe20BrcvQ`
- Série: Sistemas Elétricos para Motorhomes (`sistemas-eletricos-motorhomes`), posição 4
- Idioma identificado pelo YouTube: português (`pt-orig`)
- Tipo: legendas geradas automaticamente (ASR)
- Estado: revisão textual preliminar; não revisada no áudio; decisões do proprietário registradas em 2026-12-30. Itens de segurança elétrica precisam de validação técnica antes de publicar
- Fonte bruta: `imports/youtube/channel/mYXe20BrcvQ.raw.pt-orig.vtt` (preservada sem alterações)

## Confirmações do proprietário (2026-12-30)

| Tema | Confirmação |
|---|---|
| Nome do apresentador | **Higor** (não “Igor”) |
| Potência de 1170 W | **Manter como está** |
| Data de publicação | **2026-04-18**, conforme o YouTube |

## Correções na leitura automática

| Tempo aproximado | Texto automático | Correção sugerida | Base |
|---|---|---|---|
| 00:00:11 e 00:00:13 | “Odissé Mondana” | **Odisseia Mundana** | Nome do canal no YouTube |
| 00:00:13, 00:00:15 e 00:07:41 | “Eu sou o Igor”; “Mas Igor” | **Higor** | Confirmado pelo proprietário em 2026-12-30 |
| 00:00:34, 00:00:39 | “motorome” | **motorhome** | Ortografia |
| 00:00:50–00:00:52 | “motor homeome” | **motorhome** | Ortografia (repetição do ASR) |
| 00:01:01–00:01:03 | “tétolo do seu veículo” | **teto** do seu veículo | Ortografia |
| 00:01:25 | “o Shivunk” | **Chivunk** | Registro do projeto |
| 00:03:10 | “marca Canadian” | **Canadian Solar** | Registro do projeto: placas Canadian Solar 275 Wp |
| 00:04:14–00:04:18 | “controlador de carga da marca Epiver ou Epiver… O modelo era Tron de 30 A” | **Epever TRIRON 3210N, 30 A** | Registro do projeto: Epever TRIRON 3210N 30 A 12/24 V MPPT |
| 00:10:55–00:10:57 | “uma outra orbital” | **outra bitola** | Termo técnico para diâmetro de fio; ASR |
| 00:11:03 | “a mesa que passa do controlador” | **a mesma que passa do controlador** | Ortografia |
| 00:13:38 | “quando eu tava construindo Shivunk” | **Chivunk** | Registro do projeto |

## Trechos incertos

| Tempo aproximado | Trecho | Motivo |
|---|---|---|
| 00:06:11 | “uma potência de 1170 W” | **Mantido como está pelo proprietário.** Registro: o arranjo do projeto é de 2 × 275 W = 550 W |
| 00:09:24–00:09:26 | “seu climatizador, o seu inversor de carga, ele vai ter que ser 24 V também” | “Inversor de carga” parece lapso; provavelmente “inversor de tensão”. A afirmação de que o climatizador deve ser 24 V precisa de confirmação |
| 00:13:08 | “o disjuntor funciona como machado” | Termo não identificado; provavelmente outra palavra. Confirmar no áudio |

## Afirmações técnicas para validação

| Tempo aproximado | Afirmação | Motivo da validação |
|---|---|---|
| 00:03:10–00:03:12 | Placas de 275 W com tensão máxima de trabalho 30,8 V e corrente máxima de 8,88 A | Dados de folha técnica. Conferir com o datasheet da placa |
| 00:04:22–00:04:30 | Especificações do controlador (faixa de tensão e corrente) | Conferir com o datasheet Epever TRIRON 3210N |
| 00:12:04–00:12:58 | Fusível ou disjuntor deve ter valor um pouco acima da corrente do circuito | Regra de proteção simplificada. Validar com norma aplicável e profissional habilitado |
| 00:13:21–00:13:34 | Disjuntores de corrente alternada são usados em construções; para 12 V CC existem disjuntores específicos | **Segurança.** Afirmação correta em linhas gerais; deve ser validada antes de publicar |
| 00:13:51–00:13:57 | Autor confessa ter usado disjuntor de corrente alternada no próprio motorhome, “ciente” de que não desarmaria na corrente adequada | **Segurança.** Conteúdo sensível. Não publicar como recomendação sem revisão técnica e sem contexto de risco |

## Conferido sem alteração

- Placas de 275 W em duas unidades, controlador de 30 A, bateria estacionária de 240 Ah e inversor de tensão de 500 W (`solar-power.mdx` publicado e registro do projeto).

## Ainda pendente

- Revisar o áudio linha a linha.
- Validar os itens de segurança elétrica (disjuntores em CC/CA e dimensionamento de proteção) com profissional habilitado.

## Decisões aplicadas na página (2026-12-31)

- O uso de disjuntores residenciais em 12 V aparece como alerta, em relato na primeira pessoa do plural. Aprovado pelo proprietário.
- A potência de 1170 W não foi publicada; a aula usa os 550 Wp do registro do projeto.
- Tensões, correntes e limites foram conferidos na ficha do painel e no manual do controlador citados na aula.
- **Revisão técnica concluída:** o proprietário informou em 2026-12-31 que um eletricista revisou a aula 3 e o PDF “Cabos e fusíveis em 12 V” (`technical_review: approved`). O nome do profissional não foi informado.
- **Versão em inglês:** o proprietário informou em 2026-12-31 que o eletricista também aprovou a aula 3 e o PDF de cabos e fusíveis em inglês, que acrescentam AWG, 120 V e 230 V e normas de outros países.
- **Correção após a revisão técnica:** ao revisar as regras do diagrama elétrico, o revisor apontou que o exemplo do inversor de 500 W arredondava 61,3 A para 60 A, quando o próximo valor é 70 A, e que cabo e fusível dependem do manual. A pedido do proprietário, em 2026-12-31, os dois valores passaram a “conforme o manual” na aula 3 e no PDF, em português e inglês. `technical_review` voltou para `pending` nos quatro arquivos.
- **Correção aprovada:** o proprietário informou em 2026-12-31 que o revisor conferiu e aprovou a mudança do exemplo do inversor (`technical_review: approved` nos quatro arquivos). O nome do profissional não foi informado.
