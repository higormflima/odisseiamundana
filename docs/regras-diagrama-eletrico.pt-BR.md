[English](regras-diagrama-eletrico.md) | [Português (Brasil)](regras-diagrama-eletrico.pt-BR.md)

# Regras do diagrama elétrico

**Situação: regras aprovadas em 31/12/2026 para gerar diagramas preliminares no site**, conforme informado pelo proprietário. O diagrama é gerado pela etapa opcional "Instalação" do [Planejador Elétrico](./planejador-eletrico.pt-BR.md).

O Planejador Elétrico vai gerar um diagrama unifilar preliminar para motorhomes e vans, com bitola de cabos e valor de fusíveis e disjuntores. A aprovação vale para as regras, não para cada instalação: todo diagrama continua preliminar e precisa da análise de um profissional habilitado.

## O que o diagrama cobre

- Banco de baterias de 12 V ou 24 V, painéis com controlador, carregador DC-DC, tomada externa com carregador, inversor e chave de transferência.
- Um barramento em corrente contínua, um quadro de fusíveis e um quadro de corrente alternada.
- Quando falta um dado ou nenhum valor atende, o trecho aparece como **"a definir"**, com o motivo. A ferramenta não presume valores.
- A corrente alternada aparece como **"incompleta"** até que os condutores ativos, a ligação neutro-terra do inversor e os polos da chave de transferência sejam informados.

## Regras de cálculo

Na coluna "Origem", "curso" é o nosso curso gratuito de sistemas elétricos para motorhome, publicado em odisseiamundana.com.

| Nº | Regra | Origem |
|---|---|---|
| 1 | Corrente ≤ proteção ≤ capacidade corrigida do cabo, em todo trecho calculado | curso, aula 3; revisão |
| 2 | Proteção em corrente contínua: valor do manual do aparelho. Sem ele, ponto de partida preliminar de corrente × 1,25, no próximo valor comercial **acima** | curso, aula 3; revisão |
| 3 | Queda de tensão de até 2,5% por trecho: 0,0206 × 2 × metros × ampères ÷ mm² | Victron, *Wiring Unlimited* |
| 4 | Capacidade do cabo: a informada pelo fabricante. Sem ela, cobre, PVC 70 °C, método B1, dois condutores carregados | revisão; NBR 5410:2004, tabela 36 |
| 5 | Correção por temperatura: 1,00 a 30 °C, 0,87 a 40 °C e 0,71 a 50 °C; valor inicial de 40 °C | NBR 5410:2004, tabela 40 |
| 6 | Circuitos no mesmo feixe ou conduto: de 1,00 (um) a 0,38 (20 ou mais). **Sem a quantidade, o trecho fica a definir** | revisão; NBR 5410:2004, tabela 42 |
| 7 | A bitola é a maior entre as exigidas pela proteção, pela queda e pela seção mínima | curso, aula 3 |
| 8 | Seção mínima: 2,5 mm² em corrente contínua, inclusive iluminação; em corrente alternada, 1,5 mm² em iluminação e 2,5 mm² em tomadas e força | revisão; NBR 5410:2004, tabela 47 |

### Como cada trecho é calculado

| Código | Trecho | Corrente adotada |
|---|---|---|
| D1 | Painéis → controlador | Proteção: Isc × fileiras × 1,25, com dois polos e tensão CC igual ou maior que a Voc no frio. Queda: Imp × fileiras, sobre a Vmp do conjunto |
| F1 | Controlador → barramento | Corrente nominal do controlador |
| F2 | Bateria do motor → DC-DC | Corrente máxima de entrada do manual; sem ela, "a definir" |
| F3 | DC-DC → barramento | Corrente nominal de saída |
| F4 | Bateria → barramento | A maior entre: todas as cargas mais o inversor em potência nominal; todas as recargas somadas. **Só recebe valor com o curto-circuito presumido do banco e um fusível cuja capacidade de interrupção o cubra** |
| S1 | Chave geral, entre F4 e o barramento | Própria para CC, com corrente igual ou maior que a de F4; sem F4 definido, "a definir" |
| F4.1, F4.2... | Cada ramo do banco em paralelo → banco | Valor do manual da bateria; sem ele, "a definir" |
| F5 | Barramento → quadro | Soma de todos os circuitos |
| F6 | Quadro → cada circuito | Soma das cargas do circuito, todas ligadas |
| F7 | Barramento → inversor | **Cabo e fusível do manual do inversor**; sem os dois, ou com fusível menor que a corrente calculada, "a definir" |
| F8 | Carregador → barramento | Corrente nominal de saída |
| D2 | Quadro de corrente alternada → cada circuito | Potência ÷ tensão, sem folga de 25%; seção mínima da regra 8; DR de até 30 mA |
| D3 | Tomada externa → carregador, chave e quadro | Maior disjuntor que não passa da corrente da tomada; cabo de pelo menos 2,5 mm², que também suporte a saída do inversor; DR de até 30 mA |

- As correntes usam a tensão nominal de 12 V ou 24 V. O relatório atual usa a tensão real da bateria, como 12,8 V, e por isso mostra correntes um pouco menores.
- Carga informada só por Wh/dia, Ah/dia, kWh/mês ou potência média exige a potência em funcionamento.
- Aparelho de 12 V ligado por conversor em banco de 24 V fica "a definir" nesta versão.
- O trecho inversor → chave ou quadro segue o manual do inversor.

### Conferências dos painéis

- Voc do conjunto, corrigida para a temperatura mínima, dentro do limite do controlador.
- Isc do conjunto dentro do limite do controlador.
- Fusível por fileira quando (fileiras − 1) × Isc passa do fusível máximo do módulo. O valor fica acima de 1,5 e abaixo de 2,4 vezes a Isc e não passa desse máximo. É o critério da NBR 16690; consultamos o projeto da norma, de 2018, e não a edição publicada.

### Conferências da corrente alternada

- Uma única ligação neutro-terra por vez. Inversor com ligação fixa e chave que não comuta o neutro é apontado como erro.
- Inversor sem ligação neutro-terra: aviso de que o DR pode não atuar.
- Entre duas fases, as duas são tratadas como ativas; a referência da saída do inversor à terra fica a definir.

### Valores comerciais considerados

| Tipo | Correntes (A) |
|---|---|
| Fusível para corrente contínua | 5; 7,5; 10; 15; 20; 25; 30; 40; 50; 60; 70; 80; 100; 125; 150; 175; 200; 225; 250 |
| Fusível de fileira (gPV) | 10; 12; 15; 16; 20; 25; 30; 32 |
| Disjuntor para corrente contínua | 6; 10; 16; 20; 25; 32; 40; 50; 63 |
| Disjuntor para corrente alternada | 6; 10; 13; 16; 20; 25; 32; 40; 50; 63 |

## Exemplos resolvidos

Todos a 40 °C, com painéis de 275 Wp: Voc 38 V, Vmp 31 V, Isc 9,45 A, Imp 8,88 A e fusível máximo hipotético de 15 A. As cargas em corrente contínua são geladeira de 84 W a 5 m, bomba de 75 W a 4 m e sete spots de 3 W a 6 m. Cada trecho segue sozinho, exceto os três circuitos F6 dos exemplos 2 e 3 e os dois D2 do exemplo 3, que dividem o conduto. Os demais equipamentos dos exemplos 2 e 3 são hipotéticos, inclusive o curto-circuito de 4.000 A do banco, o fusível Class T de 20 kA e o cabo e o fusível "do manual".

### Exemplo 1: básico, 12 V

Dois painéis em paralelo a 2 m, controlador de 30 A e inversor de 500 W, com eficiência de 85%. Sem dados do banco nem do manual do inversor, F4 e F7 ficam a definir. F1, F6.1 e F6.2 coincidem com a tabela do curso. Em D1, o curso usa 6 mm², mais folgado, porque calcula a queda sobre 12 V. Nos spots, o curso usa 1,5 mm², abaixo do mínimo da regra 8.

| Código | Corrente | Proteção | Cabo | Queda | Trecho |
|---|---|---|---|---|---|
| F4 | 64 A | a definir | a definir | — | Bateria → barramento, 1 m |
| D1 | 17,8 A | 25 A | 4 mm² | 1,2% | Painéis → controlador, 2 m |
| F1 | 30 A | 40 A | 10 mm² | 1% | Controlador → barramento, 1 m |
| F5 | 15 A | 20 A | 2,5 mm² | 2,1% | Barramento → quadro, 1 m |
| F6.1 | 7 A | 10 A | 6 mm² | 2% | Geladeira, 5 m |
| F6.2 | 6,3 A | 10 A | 4 mm² | 2,1% | Bomba, 4 m |
| F6.3 | 1,8 A | 5 A | 2,5 mm² | 1,4% | Spots, 6 m |
| F7 | 49 A | a definir | a definir | — | Barramento → inversor |

![Diagrama unifilar do exemplo 1](diagram-examples/basic-1.svg)

[Aterramento e corrente alternada do exemplo 1](diagram-examples/basic-2.svg)

[Tabela de circuitos do exemplo 1](diagram-examples/basic-3.svg)

[Dados, premissas e pendências do exemplo 1](diagram-examples/basic-4.svg)

### Exemplo 2: lítio com DC-DC, 12 V

Dois painéis em série a 4 m, controlador de 40 A, DC-DC de 30 A com entrada de até 40 A e inversor de 1.000 W, com eficiência de 90%.

| Código | Corrente | Proteção | Cabo | Queda | Trecho |
|---|---|---|---|---|---|
| F4 | 107,6 A | 150 A | 70 mm² | 0,3% | Bateria → barramento, 0,5 m |
| D1 | 8,9 A | 16 A | 2,5 mm² | 0,9% | Painéis → controlador, 4 m |
| F1 | 40 A | 50 A | 16 mm² | 0,9% | Controlador → barramento, 1 m |
| F2 | 40 A | 50 A | 35 mm² | 2% | Bateria do motor → DC-DC, 5 m |
| F3 | 30 A | 40 A | 10 mm² | 1% | DC-DC → barramento, 1 m |
| F5 | 15 A | 20 A | 2,5 mm² | 2,1% | Barramento → quadro, 1 m |
| F6.1 | 7 A | 10 A | 6 mm² | 2% | Geladeira, 5 m |
| F6.2 | 6,3 A | 10 A | 4 mm² | 2,1% | Bomba, 4 m |
| F6.3 | 1,8 A | 5 A | 2,5 mm² | 1,4% | Spots, 6 m |
| F7 | 92,6 A | 125 A | 50 mm² | manual | Barramento → inversor |

![Diagrama unifilar do exemplo 2](diagram-examples/lithium-1.svg)

[Aterramento e corrente alternada do exemplo 2](diagram-examples/lithium-2.svg)

[Tabela de circuitos do exemplo 2](diagram-examples/lithium-3.svg)

[Dados, premissas e pendências do exemplo 2](diagram-examples/lithium-4.svg)

### Exemplo 3: completo com tomada externa, 24 V e 220 V

Quatro painéis, em duas fileiras de dois, a 4 m; controlador de 50 A; tomada externa de 16 A a 3 m; carregador de 30 A; inversor de 2.000 W, com eficiência de 90%; tomadas para 1.200 W e micro-ondas de 1.300 W.

| Código | Corrente | Proteção | Cabo | Queda | Trecho |
|---|---|---|---|---|---|
| F4 | 100,1 A | 150 A | 70 mm² | 0,1% | Bateria → barramento, 0,5 m |
| D1 | 17,8 A | 25 A | 4 mm² | 1,2% | Painéis → controlador, 4 m |
| F1 | 50 A | 70 A | 25 mm² | 0,3% | Controlador → barramento, 1 m |
| F5 | 7,5 A | 10 A | 2,5 mm² | 0,5% | Barramento → quadro, 1 m |
| F6.1 | 3,5 A | 5 A | 2,5 mm² | 1,2% | Geladeira, 5 m |
| F6.2 | 3,1 A | 5 A | 2,5 mm² | 0,9% | Bomba, 4 m |
| F6.3 | 0,9 A | 5 A | 2,5 mm² | 0,4% | Spots, 6 m |
| F7 | 92,6 A | 125 A | 50 mm² | manual | Barramento → inversor |
| D3 | 16 A | 16 A | 2,5 mm² | 0,4% | Tomada externa → carregador, chave e quadro, 3 m |
| F8 | 30 A | 40 A | 10 mm² | 0,5% | Carregador → barramento, 1 m |
| D2.1 | 5,5 A | 6 A | 2,5 mm² | 0,2% | Tomadas, 6 m |
| D2.2 | 5,9 A | 6 A | 2,5 mm² | 0,2% | Micro-ondas, 4 m |

![Diagrama unifilar do exemplo 3](diagram-examples/complete-1.svg)

![Aterramento e corrente alternada do exemplo 3](diagram-examples/complete-2.svg)

![Tabela de circuitos do exemplo 3](diagram-examples/complete-3.svg)

![Dados, premissas e pendências do exemplo 3](diagram-examples/complete-4.svg)

## O desenho

- São quatro folhas: unifilar; aterramento e corrente alternada; tabela de circuitos com legenda; dados do usuário, premissas, normas e pendências. Sistemas grandes ganham folhas extras.
- A folha é A4 e passa para A3 ou maior quando há muitos circuitos. Todas têm carimbo, com situação e responsável técnico quando houver, e o aviso resumido. O aviso completo está na última.
- Os códigos do curso (D1, F1...) continuam no desenho. A tabela acrescenta a identificação do componente e do cabo, como `-FC1 -WD1`, com as letras da IEC 81346-2 obtidas de fontes secundárias.
- Os símbolos são simplificados, **no estilo** da IEC 60617 e sem comprovação de correspondência. A legenda diz isso.
- O traço com número indica os condutores: 2 em corrente contínua; L+N+PE, 2L+PE ou, sem definição, 2+PE em corrente alternada.
- A folha de aterramento mostra o barramento de proteção, a estrutura do veículo, as massas, os condutores ativos, os DRs, a chave e a ligação neutro-terra. O tracejado indica o que falta confirmar.

## O que a ferramenta não verifica

Estes itens aparecem no diagrama como verificações do profissional:

- Curva de atuação, partida das cargas, tensão CC e capacidade de interrupção das demais proteções.
- Terminais, conexões, proteção mecânica e curto-circuito nos cabos.
- Limites do BMS.
- Coordenação entre a corrente de curto do inversor, os cabos, os disjuntores e o DR.
- Tipo do DR, continuidade do PE e seção dos condutores de equipotencialização.

Também ficam fora: proteção contra surtos, queda de tensão somada do banco até a carga e tensão mínima dos painéis no calor.

## O que mudou com a primeira revisão

| Tema | Resposta do revisor | Ajuste |
|---|---|---|
| Normas | NBR 5410 como referência, sem cobrir todo o veículo; IEC 60364-7-721 e EN 1648-2 não são normas brasileiras obrigatórias | Texto na última folha, sem declarar conformidade |
| Cabos | Tabela 36, com prioridade ao fabricante | Regra 4 |
| Folga de 25% | Critério preliminar, não regra universal | Regra 2: o manual prevalece e a coordenação fica como verificação |
| Agrupamento | Exigir a quantidade; não presumir | Regra 6 |
| Painéis | Queda sobre a tensão do arranjo; avaliar corrente reversa; dois polos | D1 e conferências dos painéis |
| Bateria | Conferir a interrupção antes de recomendar; proteger cada ramo | F4 e F4.1, F4.2... |
| Corrente alternada | 1,5 mm² em iluminação, 2,5 mm² em tomadas; comprovar a coordenação com o inversor | Regra 8 e verificação do profissional |
| Neutro e terra | Não tratar como completo sem a arquitetura definida | Folha de aterramento e situação "CA incompleta" |
| Valores comerciais | Aprovados | Sem mudança; a lista gPV é nova |
| Identificação | Manter os códigos do curso e acrescentar a técnica | Tabela de circuitos |
| Aviso | Texto recomendado | Adotado na íntegra |
| Apresentação | Condutores reais, PE, legenda, normas e premissas | Quatro folhas |

A folha segue a NBR 16752:2020 como referência. As NBR 10068 e NBR 8196, citadas na resposta, constam como canceladas.

## Segunda conferência

| Pergunta | Resposta | Ajuste |
|---|---|---|
| Os ajustes atendem à primeira revisão? | Sim | — |
| O critério de fileiras e a lista gPV estão corretos pela NBR 16690 publicada? | Sim | — |
| Circuitos em corrente contínua devem ter pelo menos 2,5 mm²? | Pelo menos 2,5 mm² | Regra 8, em todos os trechos calculados |
| O esquema de aterramento está correto? | Correto | O ponto de ligação do negativo não foi indicado; continua tracejado, a confirmar em cada projeto |
| Exigir chave geral além de F4? | Adicionar | S1 |
| As regras podem gerar diagramas preliminares no site? | Sim, sem ressalvas | — |

## Registro da revisão

| Campo | Valor |
|---|---|
| Revisor e registro profissional | não informados |
| Data | 31/12/2026, informada pelo proprietário |
| Resultado e ressalvas | Regras aprovadas, com 2,5 mm² em corrente contínua e chave geral. Os dois pontos foram aplicados depois da resposta |

## Manutenção

As regras estão em `src/lib/solar/installation.ts`, as contas de cabo em `src/lib/series/calculators.ts` e o desenho em `src/lib/solar/single-line-diagram.ts`. Depois de mudar qualquer um deles, gere os desenhos dos exemplos com `node --experimental-strip-types scripts/build-diagram-examples.mjs` e o PDF para o revisor com `node --experimental-strip-types scripts/build-diagram-review-pdf.mjs`, que usa o Edge ou o Chrome instalado. Os exemplos vêm de `tests/fixtures/installation-examples.mjs`, e `tests/solar-installation.test.mjs` falha se as tabelas deste documento ficarem diferentes do cálculo. Se outra regra mudar depois da aprovação, ela precisa de nova revisão.
