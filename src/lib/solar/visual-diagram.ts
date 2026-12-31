// Diagrama simples, para quem não lê símbolos elétricos: figuras, cores e explicações no lugar da simbologia técnica.
// Usa o mesmo modelo do diagrama técnico (installation.ts); códigos, cabos e proteções são sempre os mesmos nos dois.

import type { Lang } from '../../i18n/config.ts';
import { drawArt, loadArt } from './diagram-art.ts';
import type { ArtName } from './diagram-art.ts';
import type { ElectricalSystem, SystemConnection, UnresolvedReason } from './installation.ts';
import { TEXT_WIDTH_RATIO, escapeXml, issueTexts, wrap } from './single-line-diagram.ts';

export interface VisualPart {
  /** Igual ao `data-part` do grupo no desenho. */
  id: string;
  title: string;
  /** O que a peça faz, em linguagem comum. */
  text: string;
  /** Valores deste sistema. */
  facts: string[];
  /** Falta um dado para definir a peça ou o cabo dela. */
  pending: boolean;
}

export interface VisualDiagram {
  title: string;
  svg: string;
  width: number;
  height: number;
  parts: VisualPart[];
  /** Erros, dados que faltam e, por fim, os trechos a definir, reunidos por motivo. */
  alerts: string[];
}

const COLOR = { positive: '#D0312D', negative: '#282829', ac: '#0095CC', ink: '#282829', muted: '#56606B', heading: '#314B7B', pending: '#A34A00', pendingFill: '#FFF1DC', zone: '#F6F8FB', zoneLine: '#C9D3E0' };

const TEXT = {
  pt: {
    locale: 'pt-BR',
    title: 'Como a energia circula no seu motorhome',
    warning: 'Desenho para entender o sistema. Não use para montar nem energizar a instalação.',
    tbd: 'a definir', cable: 'Cabo', rcd: 'DR', perManual: 'Cabo: manual do inversor',
    zones: { solar: 'Energia solar', vehicle: 'Energia do motor', shore: 'Energia do camping', battery: 'Bateria', dc: (v: number) => `Aparelhos em ${v} V`, ac: (v: number) => `Aparelhos em ${v} V` },
    bars: ['+ POSITIVO', '− NEGATIVO'],
    legend: ['Positivo (+)', 'Negativo (−)', 'Corrente alternada: fios de energia e de proteção no mesmo cabo', 'Falta um dado'],
    legendNote: 'As cores são do desenho, não dos fios reais. O aterramento está no diagrama técnico.',
    fuseBox: 'Caixa de fusíveis', breakerBox: 'Quadro de disjuntores', guide: 'O que é cada parte',
    alertsTitle: 'Dados e conferências que faltam',
    names: {
      pv: 'Painéis solares', controller: 'Controlador', vehicle: 'Bateria do motor', dcdc: 'Carregador DC-DC', shore: 'Tomada externa', charger: 'Carregador',
      bars: 'Barramentos', mainSwitch: 'Chave geral', battery: 'Banco de baterias', inverter: 'Inversor', transfer: 'Chave de transferência', fuse: 'Fusível', breaker: 'Disjuntor',
    },
    transferHint: 'escolhe a tomada externa ou o inversor',
    text: {
      pv: 'Transformam a luz do sol em energia para carregar as baterias.',
      controller: 'Ajusta a energia dos painéis para carregar as baterias do jeito certo e evita sobrecarga.',
      vehicle: 'É a bateria original do veículo, carregada pelo alternador com o motor ligado.',
      dcdc: 'Usa a energia do motor para carregar as baterias da casa durante a viagem.',
      shore: 'É onde você liga o cabo de energia do camping ou de casa.',
      charger: 'Carrega as baterias quando o veículo está ligado na tomada externa.',
      bars: 'São os pontos de encontro dos cabos: um reúne os positivos, o outro reúne os negativos.',
      mainSwitch: 'Desliga a bateria do resto do sistema, para manutenção ou emergência.',
      battery: 'Guarda a energia para usar quando não há sol, motor ligado nem tomada.',
      fuseBox: 'Divide a energia entre os aparelhos. Cada circuito tem o próprio fusível.',
      inverter: (from: number, to: number) => `Transforma os ${from} V da bateria nos ${to} V das tomadas de casa.`,
      transfer: 'Escolhe de onde vem a energia das tomadas e impede que as duas fontes se encontrem.',
      breakerBox: 'Divide a energia das tomadas em circuitos. O DR desliga quando percebe fuga de corrente, para reduzir o risco de choque.',
      fuse: (from: string, to: string) => `Protege o cabo entre ${from} e ${to}. Se a corrente passar do limite, ele queima e corta a energia.`,
      breaker: (from: string, to: string) => `Protege o cabo entre ${from} e ${to}. Se a corrente passar do limite, ele desarma e pode ser religado depois de resolver a causa.`,
      load: (code: string) => `Este circuito é protegido por ${code}. Se só ele parar de funcionar, comece a investigar por essa proteção.`,
    },
    batteries: (count: number, ah: string) => (count === 1 ? `1 bateria de ${ah} Ah` : `${count} baterias de ${ah} Ah`),
    wiring: { series: 'ligadas em série', parallel: 'ligadas em paralelo', both: 'ligadas em série e paralelo' },
    total: (ah: string, v: number) => `${ah} Ah em ${v} V no total`,
    branch: 'Fusível por ramo', panels: (count: number, watts?: string) => `${count} ${count === 1 ? 'painel' : 'painéis'}${watts ? ` de ${watts} W` : ''}`,
    facts: {
      rating: 'Valor', cable: 'Cabo', cableManual: 'Cabo, conforme o manual informado', distance: 'Distância', drop: 'Perda de tensão no cabo', current: 'Corrente com tudo ligado', power: 'Potência com tudo ligado',
      rcd: (ma: number) => `Com DR de até ${ma} mA`, two: 'Desliga os dois fios juntos', missing: 'Ainda a definir', atLeast: (a: string) => `Para ${a} A ou mais`,
    },
    reasons: {
      'missing-load-power': 'informe a potência em funcionamento dos aparelhos deste circuito.',
      'mixed-or-converter-circuit': 'há um aparelho de 12 V em banco de 24 V, que usa conversor; peça ajuda ao profissional.',
      'missing-equipment-current': 'informe a corrente de entrada que está no manual do carregador DC-DC.',
      'depends-on-unresolved-circuit': 'primeiro complete os circuitos que ainda estão a definir.',
      'follow-manufacturer-manual': 'informe o cabo e o fusível que estão no manual do inversor.',
      'no-rating-available': 'a corrente é alta demais para a nossa lista; o profissional precisa escolher.',
      'no-cable-in-table': 'nenhum cabo da nossa tabela serve; tente encurtar a distância ou peça ajuda ao profissional.',
      'missing-grouping': 'informe quantos circuitos passam juntos no mesmo conduto.',
      'missing-interrupting-data': 'informe o curto-circuito do banco e os dados do fusível principal, que estão nas fichas técnicas.',
      'main-fuse-unsuitable': 'o fusível principal informado não serve para este banco; escolha outro.',
      'manufacturer-fuse-below-current': 'o fusível informado é menor que a corrente do aparelho; confira o manual.',
    } satisfies Record<UnresolvedReason, string>,
  },
  en: {
    locale: 'en-US',
    title: 'How energy flows in your motorhome',
    warning: 'Drawing for understanding the system. Do not use it to assemble or energise the installation.',
    tbd: 'to define', cable: 'Cable', rcd: 'RCD', perManual: 'Cable: inverter manual',
    zones: { solar: 'Solar energy', vehicle: 'Energy from the engine', shore: 'Campsite power', battery: 'Battery', dc: (v: number) => `${v} V appliances`, ac: (v: number) => `${v} V appliances` },
    bars: ['+ POSITIVE', '− NEGATIVE'],
    legend: ['Positive (+)', 'Negative (−)', 'Alternating current: power and protective wires in one cable', 'Data missing'],
    legendNote: 'Colours belong to the drawing, not to the real wires. Earthing is in the technical diagram.',
    fuseBox: 'Fuse box', breakerBox: 'Breaker panel', guide: 'What each part is',
    alertsTitle: 'Missing data and checks',
    names: {
      pv: 'Solar panels', controller: 'Controller', vehicle: 'Engine battery', dcdc: 'DC-DC charger', shore: 'Shore power', charger: 'Charger',
      bars: 'Busbars', mainSwitch: 'Main switch', battery: 'Battery bank', inverter: 'Inverter', transfer: 'Transfer switch', fuse: 'Fuse', breaker: 'Circuit breaker',
    },
    transferHint: 'selects shore power or the inverter',
    text: {
      pv: 'They turn sunlight into energy to charge the batteries.',
      controller: 'Adjusts the energy from the panels to charge the batteries properly and prevents overcharging.',
      vehicle: 'The original vehicle battery, charged by the alternator while the engine runs.',
      dcdc: 'Uses energy from the engine to charge the house batteries while driving.',
      shore: 'Where you plug in the power cable at a campsite or at home.',
      charger: 'Charges the batteries when the vehicle is plugged into shore power.',
      bars: 'The meeting points for the cables: one joins the positives, the other joins the negatives.',
      mainSwitch: 'Disconnects the battery from the rest of the system, for maintenance or emergencies.',
      battery: 'Stores energy for when there is no sun, engine or shore power.',
      fuseBox: 'Shares the energy among the appliances. Each circuit has its own fuse.',
      inverter: (from: number, to: number) => `Turns the ${from} V of the battery into the ${to} V of household sockets.`,
      transfer: 'Selects where the sockets get their energy and keeps the two sources from meeting.',
      breakerBox: 'Splits the socket supply into circuits. The RCD switches off when it senses leakage current, to reduce the risk of electric shock.',
      fuse: (from: string, to: string) => `Protects the cable between ${from} and ${to}. If the current goes over the limit, it blows and cuts the power.`,
      breaker: (from: string, to: string) => `Protects the cable between ${from} and ${to}. If the current goes over the limit, it trips and can be reset once the cause is fixed.`,
      load: (code: string) => `This circuit is protected by ${code}. If it is the only one that stops working, start by checking that protection.`,
    },
    batteries: (count: number, ah: string) => (count === 1 ? `1 battery, ${ah} Ah` : `${count} batteries, ${ah} Ah each`),
    wiring: { series: 'connected in series', parallel: 'connected in parallel', both: 'in series and parallel' },
    total: (ah: string, v: number) => `${ah} Ah at ${v} V in total`,
    branch: 'Fuse per branch', panels: (count: number, watts?: string) => `${count} ${count === 1 ? 'panel' : 'panels'}${watts ? ` × ${watts} W` : ''}`,
    facts: {
      rating: 'Rating', cable: 'Cable', cableManual: 'Cable, from the manual entered', distance: 'Distance', drop: 'Voltage lost in the cable', current: 'Current with everything on', power: 'Power with everything on',
      rcd: (ma: number) => `With an RCD of up to ${ma} mA`, two: 'Disconnects both wires together', missing: 'Still to be defined', atLeast: (a: string) => `For ${a} A or more`,
    },
    reasons: {
      'missing-load-power': 'enter the running power of the appliances on this circuit.',
      'mixed-or-converter-circuit': 'there is a 12 V appliance on a 24 V bank, which uses a converter; ask the professional for help.',
      'missing-equipment-current': 'enter the input current given in the DC-DC charger manual.',
      'depends-on-unresolved-circuit': 'first complete the circuits that are still to be defined.',
      'follow-manufacturer-manual': 'enter the cable and fuse given in the inverter manual.',
      'no-rating-available': 'the current is too high for our list; the professional needs to choose.',
      'no-cable-in-table': 'no cable in our table fits; try a shorter distance or ask the professional for help.',
      'missing-grouping': 'enter how many circuits run together in the same conduit.',
      'missing-interrupting-data': 'enter the bank short-circuit current and the main fuse data, found in the datasheets.',
      'main-fuse-unsuitable': 'the main fuse entered does not suit this bank; choose another one.',
      'manufacturer-fuse-below-current': 'the fuse entered is below the appliance current; check the manual.',
    } satisfies Record<UnresolvedReason, string>,
  },
} as const;

type Align = 'start' | 'middle';

/** Nome no meio da frase: só a inicial muda, e siglas como "TV" ficam como estão. */
const inSentence = (name: string) => (/^\p{Lu}\p{Ll}/u.test(name) ? name[0].toLowerCase() + name.slice(1) : name);

const MARGIN = 20;
const GAP = 20;
const SOURCE_WIDTH = 360;
const BATTERY_WIDTH = 200;
/** Linhas horizontais do desenho, de cima para baixo. A primeira faixa some quando não há fonte de recarga. */
const ROW = { sources: 78, sourceArt: 192, sourceEnd: 268, sourceFuse: 306, positive: 350, negative: 376, fuse: 424, zones: 462, content: 502 };
const CIRCUIT_HEIGHT = 84;
const PANEL_WIDTH = 124;
/** Meia distância entre os fios positivo e negativo de um par. */
const PAIR = 8;

export function buildVisualDiagram(system: ElectricalSystem, meta: { projectName: string }, lang: Lang = 'pt'): VisualDiagram {
  const t = TEXT[lang];
  const number = (value: number, digits = 1) => value.toLocaleString(t.locale, { maximumFractionDigits: digits });
  const component = (id: string) => system.components.find((item) => item.id === id);
  const link = (from: string, to: string) => system.connections.find((item) => item.from === from && item.to === to);
  const ofKind = (kind: string) => system.components.filter((item) => item.kind === kind);

  const wires: string[] = [];
  const items: string[] = [];
  const backs: string[] = [];
  const parts: VisualPart[] = [];

  const text = (x: number, y: number, value: string, options: { size?: number; bold?: boolean; color?: string; align?: Align } = {}) => {
    const { size = 13.5, bold = false, color = COLOR.ink, align = 'start' } = options;
    return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}"${bold ? ' font-weight="700"' : ''}${align === 'start' ? '' : ' text-anchor="middle"'}>${escapeXml(value)}</text>`;
  };
  const wire = (points: Array<[number, number]>, kind: 'positive' | 'negative' | 'ac') => {
    const d = points.map(([x, y], index) => `${index ? 'L' : 'M'}${x} ${y}`).join('');
    const width = kind === 'ac' ? 5 : 3.5;
    // A borda branca mostra que o fio passa por cima, sem ligação, quando cruza outro.
    wires.push(`<path d="${d}" stroke="#fff" stroke-width="${width + 5}"/><path d="${d}" stroke="${COLOR[kind]}" stroke-width="${width}"/>`);
  };
  const part = (info: Omit<VisualPart, 'pending'> & { pending?: boolean }, drawing: string, area: [x: number, y: number, w: number, h: number]) => {
    parts.push({ pending: false, ...info });
    const [x, y, w, h] = area;
    items.push(`<g data-part="${info.id}"><title>${escapeXml(`${info.title}. ${info.text}`)}</title><rect data-hit="" x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="transparent"/>${drawing}</g>`);
  };
  const zone = (x: number, y: number, w: number, h: number, name: string, headingX: number) => {
    backs.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${COLOR.zone}" stroke="${COLOR.zoneLine}" stroke-width="1.5"/>`, text(headingX, y + 25, name, { size: 16, bold: true, color: COLOR.heading }));
  };

  /** Dados de um trecho, iguais aos da tabela do diagrama técnico. */
  const runFacts = ({ sizing, lengthM, currentA, protection }: SystemConnection) => {
    const resolved = sizing.status !== 'unresolved';
    return {
      pending: !resolved,
      rating: resolved ? `${number(sizing.protectionA)} A` : t.tbd,
      cable: resolved ? `${number(sizing.sectionMm2)} mm²` : t.tbd,
      facts: [
        ...(resolved
          ? [`${t.facts.rating}: ${number(sizing.protectionA)} A`, `${sizing.status === 'manufacturer' ? t.facts.cableManual : t.facts.cable}: ${number(sizing.sectionMm2)} mm²`]
          : [`${t.facts.missing}: ${t.reasons[sizing.reason]}`]),
        ...(protection !== 'equipment' && protection.rcdMaxMa ? [t.facts.rcd(protection.rcdMaxMa)] : []),
        ...(protection !== 'equipment' && protection.poles ? [t.facts.two] : []),
        ...(lengthM === undefined ? [] : [`${t.facts.distance}: ${number(lengthM)} m`]),
        ...(currentA === undefined ? [] : [`${t.facts.current}: ${number(currentA)} A`]),
        ...(sizing.status === 'calculated' ? [`${t.facts.drop}: ${number(sizing.dropPercent)}%`] : []),
      ],
    };
  };
  const nameOf = (id: string): string => {
    const { kind, name } = component(id)!;
    const names: Partial<Record<typeof kind, string>> = {
      'pv-array': t.names.pv, 'pv-controller': t.names.controller, 'vehicle-battery': t.names.vehicle, 'dc-dc-charger': t.names.dcdc, 'shore-inlet': t.names.shore,
      'ac-charger': t.names.charger, 'dc-bus': t.names.bars, 'battery-bank': t.names.battery, inverter: t.names.inverter, 'transfer-switch': t.names.transfer,
      'dc-panel': t.fuseBox, 'ac-panel': t.breakerBox,
    };
    return name ?? names[kind]!;
  };
  /** Proteção no meio de um cabo, com o valor e a bitola ao lado ou embaixo. */
  const protection = (connection: SystemConnection, x: number, y: number, side: 'right' | 'below', destination = nameOf(connection.to)) => {
    if (connection.protection === 'equipment') return;
    const { code, device, rcdMaxMa } = connection.protection;
    const { pending, rating, cable, facts } = runFacts(connection);
    const fuse = device === 'dc-fuse';
    const fill = pending ? COLOR.pendingFill : fuse ? '#FFD98A' : '#fff';
    const stroke = `stroke="${pending ? COLOR.pending : COLOR.ink}" stroke-width="2"${pending ? ' stroke-dasharray="4 3"' : ''}`;
    let symbol: string;
    if (fuse) {
      // O fusível interrompe só o positivo, que fica à esquerda ou em cima no par.
      const [cx, cy, w, h] = side === 'right' ? [x - PAIR, y, 14, 30] : [x, y - PAIR, 30, 14];
      symbol = `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="4" fill="${fill}" ${stroke}/>`;
    } else {
      symbol = `<rect x="${x - 15}" y="${y - 19}" width="30" height="38" rx="4" fill="${fill}" ${stroke}/><rect x="${x - 5}" y="${y - 10}" width="10" height="18" rx="2" fill="${COLOR.heading}"/>`;
    }
    const color = pending ? COLOR.pending : COLOR.ink;
    const lines = [`${code} · ${rating}`, `${t.cable} ${cable}`, ...(rcdMaxMa ? [`+ ${t.rcd}`] : [])];
    const label = side === 'right'
      ? lines.map((value, index) => text(x + 20, y - 3 + index * 17, value, { bold: index === 0, color })).join('')
      : lines.map((value, index) => text(x, y + 35 + index * 16, value, { bold: index === 0, color, align: 'middle' })).join('');
    const kind = fuse ? t.names.fuse : t.names.breaker;
    const describe = fuse ? t.text.fuse : t.text.breaker;
    part(
      { id: code, title: `${kind} ${code}`, text: describe(inSentence(nameOf(connection.from)), inSentence(destination)), facts, pending },
      symbol + label,
      side === 'right' ? [x - 22, y - 22, 132, 46] : [x - 48, y - 22, 96, 92],
    );
  };
  const equipment = (id: string, art: ArtName, x: number, y: number, title: string, specs: string[], description: string, facts = specs) => part(
    { id, title, text: description, facts },
    `${drawArt(art, x, y)}${text(x, y - 66, title, { size: 14.5, bold: true, align: 'middle' })}${specs.map((value, index) => text(x, y - 48 + index * 16, value, { align: 'middle', color: COLOR.muted })).join('')}`,
    [x - 70, y - 82, 140, 124],
  );
  const pairDown = (x: number, from: number, to: number, bars: boolean) => {
    // Vindo de cima, o par termina nos barramentos; indo para baixo, começa neles.
    wire([[x - PAIR, bars ? ROW.positive : from], [x - PAIR, to]], 'positive');
    wire([[x + PAIR, bars ? ROW.negative : from], [x + PAIR, to]], 'negative');
  };

  const pvArrays = ofKind('pv-array');
  const shore = component('shore');
  const inverter = component('inverter');
  const dcCircuits = ofKind('dc-load');
  const acCircuits = ofKind('ac-load');
  const sources: Array<{ kind: 'pv' | 'vehicle' | 'shore'; id: string }> = [
    ...pvArrays.map(({ id }) => ({ kind: 'pv' as const, id })),
    ...(component('vehicle-battery') ? [{ kind: 'vehicle' as const, id: 'vehicle-battery' }] : []),
    ...(shore ? [{ kind: 'shore' as const, id: 'shore' }] : []),
  ];
  const width = Math.max(1160, sources.length * SOURCE_WIDTH + (sources.length - 1) * GAP + 2 * MARGIN);
  const right = width - MARGIN;
  const columnWidth = (right - MARGIN - BATTERY_WIDTH - 2 * GAP) / 2;
  const [dcLeft, batteryLeft, acLeft] = [MARGIN, MARGIN + columnWidth + GAP, right - columnWidth];
  // Sem recarga informada, os barramentos sobem para o lugar das fontes.
  const lift = sources.length ? 0 : ROW.positive - ROW.sources - 24;
  /** O cabo da tomada externa desce por fora dos barramentos. */
  const acRiserX = right - 14;
  const feedsPanel = Boolean(shore && acCircuits.length);
  const barDrops: number[] = [];
  const panelDrop = 14 + PANEL_WIDTH / 2;
  const lowerDrops = [...(dcCircuits.length ? [dcLeft + panelDrop] : []), batteryLeft + 60, ...(inverter ? [acLeft + panelDrop] : [])];

  // Fontes de energia
  const sourceWidth = sources.length ? (right - MARGIN - GAP * (sources.length - 1)) / sources.length : 0;
  sources.forEach(({ kind, id }, index) => {
    const left = MARGIN + index * (sourceWidth + GAP);
    const middle = left + sourceWidth / 2;
    const slack = (sourceWidth - SOURCE_WIDTH) / 2;
    const converterSide = kind === 'shore' ? -112 : 112;
    // Desloca o conteúdo quando o cabo da fonte cairia quase em cima de outro no barramento.
    const shift = [0, 40, -40, 80, -80].find((offset) => Math.abs(offset) <= slack && lowerDrops.every((x) => Math.abs(middle + converterSide + offset - x) >= 44)) ?? 0;
    const center = middle + shift;
    const y = ROW.sourceArt;
    zone(left, ROW.sources, sourceWidth, ROW.sourceEnd - ROW.sources, kind === 'pv' ? t.zones.solar : t.zones[kind], left + 16);
    const [firstX, secondX] = [center - 112, center + 112];
    const toBars = (converterId: string, x: number) => {
      barDrops.push(x);
      wire([[x - PAIR, y + 20], [x - PAIR, ROW.positive]], 'positive');
      wire([[x + PAIR, y + 20], [x + PAIR, ROW.negative]], 'negative');
      protection(link(converterId, 'bus')!, x, ROW.sourceFuse, 'right');
    };
    if (kind === 'shore') {
      const charger = component('ac-charger');
      const shoreRun = system.connections.find(({ from }) => from === 'shore');
      const { voltageV, currentA } = shore!.specs!;
      const junctionX = center - 58;
      if (shoreRun) {
        wire([[secondX, y], [charger ? firstX : junctionX, y]], 'ac');
        if (feedsPanel) wire([[junctionX, y], [junctionX, ROW.sourceEnd + 14], [acRiserX, ROW.sourceEnd + 14], [acRiserX, ROW.positive]], 'ac');
        protection(shoreRun, center, y, 'below', charger && feedsPanel ? `${t.names.charger} / ${t.breakerBox}` : charger ? t.names.charger : t.breakerBox);
      }
      equipment('shore', 'inlet', secondX, y, t.names.shore, [`${voltageV} V · ${number(currentA!)} A`], t.text.shore);
      if (charger) {
        toBars('ac-charger', firstX);
        equipment('ac-charger', 'charger', firstX, y, t.names.charger, [`${number(charger.specs!.currentA!)} A`], t.text.charger);
      }
      return;
    }
    const converterId = kind === 'pv' ? id.replace('pv', 'controller') : 'dc-dc';
    wire([[firstX, y - PAIR], [secondX, y - PAIR]], 'positive');
    wire([[firstX, y + PAIR], [secondX, y + PAIR]], 'negative');
    protection(link(id, converterId)!, center, y, 'below');
    toBars(converterId, secondX);
    const converter = component(converterId)!.specs!;
    if (kind === 'pv') {
      const { series, parallel, unitPowerWp } = component(id)!.specs!;
      const count = series! * parallel!;
      const wiring = count === 1 ? [] : [series! > 1 && parallel! > 1 ? t.wiring.both : series! > 1 ? t.wiring.series : t.wiring.parallel];
      const panels = t.panels(count, unitPowerWp && number(unitPowerWp));
      equipment(id, 'solar', firstX, y, t.names.pv, [panels], t.text.pv, [panels, ...wiring]);
      equipment(converterId, 'controller', secondX, y, t.names.controller, [`${number(converter.currentA!)} A`], t.text.controller);
    } else {
      equipment(id, 'van', firstX, y, t.names.vehicle, [`${component(id)!.specs!.voltageV} V`], t.text.vehicle);
      equipment(converterId, 'dcdc', secondX, y, t.names.dcdc, [`${number(converter.currentA!)} A`], t.text.dcdc);
    }
  });

  /** Quadro com uma linha por circuito; devolve onde a lista termina. */
  const circuits = (panelId: 'dc-panel' | 'ac-panel', left: number, top: number): number => {
    const loads = panelId === 'dc-panel' ? dcCircuits : acCircuits;
    const ac = panelId === 'ac-panel';
    const panelX = left + 14;
    const panelRight = panelX + PANEL_WIDTH;
    const bottom = top + 30 + loads.length * CIRCUIT_HEIGHT;
    part(
      { id: panelId, title: ac ? t.breakerBox : t.fuseBox, text: ac ? t.text.breakerBox : t.text.fuseBox, facts: [] },
      `<rect x="${panelX}" y="${top}" width="${PANEL_WIDTH}" height="${bottom - top}" rx="8" fill="#E3E9F1" stroke="${COLOR.heading}" stroke-width="2"/>${text(panelX + PANEL_WIDTH / 2, top + 20, ac ? t.breakerBox : t.fuseBox, { size: ac ? 10.5 : 12, bold: true, align: 'middle', color: COLOR.heading })}`,
      [panelX, top, PANEL_WIDTH, 30],
    );
    loads.forEach((load, index) => {
      const y = top + 30 + (index + 0.5) * CIRCUIT_HEIGHT;
      const connection = link(panelId, load.id)!;
      if (connection.protection === 'equipment') return;
      const { code } = connection.protection;
      const { pending, rating, cable, facts } = runFacts(connection);
      const color = pending ? COLOR.pending : COLOR.ink;
      const artX = panelRight + 118;
      if (ac) wire([[panelRight, y], [artX, y]], 'ac');
      else {
        wire([[panelRight, y - PAIR], [artX, y - PAIR]], 'positive');
        wire([[panelRight, y + PAIR], [artX, y + PAIR]], 'negative');
      }
      const textX = artX + 38;
      const nameLines = wrap(load.name!, left + columnWidth - 10 - textX, 14, 3);
      const power = load.specs?.powerW;
      const lines = [...nameLines, ...(power === undefined ? [] : [`${number(power)} W`])];
      const firstLine = y + 5 - ((lines.length - 1) * 17) / 2;
      part(
        {
          id: code, title: load.name!, text: t.text.load(code), pending,
          facts: [...(power === undefined ? [] : [`${t.facts.power}: ${number(power)} W`]), ...facts],
        },
        [
          `<rect x="${panelX + 10}" y="${y - 27}" width="${PANEL_WIDTH - 20}" height="54" rx="6" fill="${pending ? COLOR.pendingFill : '#fff'}" stroke="${pending ? COLOR.pending : COLOR.zoneLine}" stroke-width="1.5"${pending ? ' stroke-dasharray="4 3"' : ''}/>`,
          text(panelX + PANEL_WIDTH / 2, y - 5, code, { size: 14, bold: true, align: 'middle', color }),
          text(panelX + PANEL_WIDTH / 2, y + 14, `${rating}${ac ? ` + ${t.rcd}` : ''}`, { align: 'middle', color }),
          text((panelRight + artX - 28) / 2, y - (ac ? 11 : 17), pending ? '?' : cable, { size: 13, bold: true, align: 'middle', color }),
          drawArt(loadArt(load.name!), artX, y, 0.8),
          ...lines.map((value, row) => text(textX, firstLine + row * 17, value, { size: row < nameLines.length ? 14 : 13, bold: row < nameLines.length, color: row < nameLines.length ? COLOR.ink : COLOR.muted })),
        ].join(''),
        [panelRight - PANEL_WIDTH + 6, y - 38, left + columnWidth - panelX - 12, 76],
      );
    });
    return bottom;
  };

  let bottom = 0;
  // Aparelhos em corrente contínua
  if (dcCircuits.length) {
    const x = dcLeft + 14 + PANEL_WIDTH / 2;
    barDrops.push(x);
    pairDown(x, 0, ROW.content, true);
    protection(link('bus', 'dc-panel')!, x, ROW.fuse, 'right');
    bottom = circuits('dc-panel', dcLeft, ROW.content);
  }

  // Bateria
  {
    const x = batteryLeft + 60;
    const center = batteryLeft + BATTERY_WIDTH / 2;
    const { series, parallel, unitCapacityAh, voltageV } = component('battery')!.specs!;
    const { branchFuse } = component('battery')!;
    const count = series! * parallel!;
    const mainRun = link('battery', 'bus')!;
    const { code, minCurrentA } = mainRun.mainSwitch!;
    const switchPending = minCurrentA === undefined;
    const artY = ROW.content + 128;
    barDrops.push(x);
    // Cada fio termina no polo da bateria da frente; o negativo vira antes para os dois não se cruzarem.
    const [plusX, minusX, poleY] = count === 1 ? [center - 24, center + 24, artY - 26] : [center - 29, center + 20, artY - 36];
    wire([[x - PAIR, ROW.positive], [x - PAIR, artY - 48], [plusX, artY - 48], [plusX, poleY]], 'positive');
    wire([[x + PAIR, ROW.negative], [x + PAIR, artY - 58], [minusX, artY - 58], [minusX, poleY]], 'negative');
    part(
      {
        id: code, title: `${t.names.mainSwitch} ${code}`, text: t.text.mainSwitch, pending: switchPending,
        facts: [switchPending ? `${t.facts.missing}: ${t.reasons['depends-on-unresolved-circuit']}` : t.facts.atLeast(number(minCurrentA))],
      },
      `<circle cx="${x - PAIR}" cy="${ROW.fuse}" r="11" fill="${switchPending ? COLOR.pendingFill : '#fff'}" stroke="${switchPending ? COLOR.pending : COLOR.positive}" stroke-width="2.5"${switchPending ? ' stroke-dasharray="4 3"' : ''}/><path d="M${x - PAIR} ${ROW.fuse - 6}v12" stroke="${COLOR.positive}" stroke-width="4" stroke-linecap="round"/>${text(x + 20, ROW.fuse - 3, `${code} · ${switchPending ? t.tbd : `${number(minCurrentA)} A`}`, { bold: true, color: switchPending ? COLOR.pending : COLOR.ink })}${text(x + 20, ROW.fuse + 14, t.names.mainSwitch, { color: switchPending ? COLOR.pending : COLOR.ink })}`,
      [x - 24, ROW.fuse - 22, 132, 46],
    );
    protection(mainRun, x, ROW.content + 34, 'right');
    const branchValue = branchFuse && (branchFuse.ratingA === undefined ? t.tbd : `${number(branchFuse.ratingA)} A`);
    const lines = [
      t.batteries(count, number(unitCapacityAh!)),
      ...(count === 1 ? [] : [series! > 1 && parallel! > 1 ? t.wiring.both : series! > 1 ? t.wiring.series : t.wiring.parallel]),
      t.total(number(parallel! * unitCapacityAh!), voltageV!),
      ...(branchValue ? [`${t.branch}: ${branchValue}`] : []),
    ];
    const branchPending = Boolean(branchFuse && branchFuse.ratingA === undefined);
    part(
      { id: 'battery', title: t.names.battery, text: t.text.battery, facts: lines, pending: branchPending },
      `${drawArt(count === 1 ? 'battery' : 'batteries', center, artY, 1.15)}${lines.map((value, index) => text(center, artY + 66 + index * 18, value, {
        size: index === 0 ? 14.5 : 13, bold: index === 0, align: 'middle', color: branchPending && index === lines.length - 1 ? COLOR.pending : index === 0 ? COLOR.ink : COLOR.muted,
      })).join('')}`,
      [batteryLeft + 8, artY - 42, BATTERY_WIDTH - 16, 100 + lines.length * 18],
    );
    bottom = Math.max(bottom, artY + 66 + lines.length * 18);
  }

  // Aparelhos em corrente alternada
  if (inverter || acCircuits.length) {
    const x = acLeft + 14 + PANEL_WIDTH / 2;
    const transfer = component('transfer');
    let cursor = ROW.content;
    if (inverter) {
      const y = ROW.content + 34;
      const { powerW, outputVoltageV } = inverter.specs!;
      const labelX = x + 56;
      barDrops.push(x);
      pairDown(x, 0, y - 20, true);
      protection(link('bus', 'inverter')!, x, ROW.fuse, 'right');
      const next = transfer ? y + 108 : y + 78;
      if (acCircuits.length) {
        wire([[x, y + 20], [x, next]], 'ac');
        items.push(text(x + 16, y + 52, t.perManual, { size: 13, color: COLOR.muted }));
      }
      part(
        { id: 'inverter', title: t.names.inverter, text: t.text.inverter(system.systemVoltageV, outputVoltageV!), facts: [`${number(powerW!)} W`, `${outputVoltageV} V`] },
        `${drawArt('inverter', x, y)}${text(labelX, y - 2, t.names.inverter, { size: 14.5, bold: true })}${text(labelX, y + 16, `${number(powerW!)} W · ${system.systemVoltageV} V → ${outputVoltageV} V`, { color: COLOR.muted })}`,
        [x - 46, y - 34, columnWidth - 40, 66],
      );
      cursor = next;
      if (transfer) {
        wire([[acRiserX, ROW.positive], [acRiserX, next], [x, next]], 'ac');
        wire([[x, next], [x, next + 58]], 'ac');
        part(
          { id: 'transfer', title: t.names.transfer, text: t.text.transfer, facts: [] },
          `${drawArt('transfer', x, next)}${text(labelX, next - 12, t.names.transfer, { size: 14.5, bold: true })}${text(labelX, next + 22, t.transferHint, { size: 13, color: COLOR.muted })}`,
          [x - 42, next - 34, columnWidth - 60, 66],
        );
        cursor = next + 58;
      }
    } else {
      cursor = ROW.content + 40;
      wire([[acRiserX, ROW.positive], [acRiserX, ROW.content + 6], [x, ROW.content + 6], [x, cursor]], 'ac');
    }
    if (acCircuits.length) cursor = circuits('ac-panel', acLeft, cursor);
    bottom = Math.max(bottom, cursor);
  }

  // Áreas de baixo, todas com a mesma altura
  bottom += 18;
  const zoneHeight = bottom - ROW.zones;
  if (dcCircuits.length) zone(dcLeft, ROW.zones, columnWidth, zoneHeight, t.zones.dc(system.systemVoltageV), dcLeft + 14 + PANEL_WIDTH / 2 + 24);
  zone(batteryLeft, ROW.zones, BATTERY_WIDTH, zoneHeight, t.zones.battery, batteryLeft + 84);
  if (inverter || acCircuits.length) {
    const voltage = inverter?.specs?.outputVoltageV ?? shore!.specs!.voltageV!;
    zone(acLeft, ROW.zones, columnWidth, zoneHeight, t.zones.ac(voltage), acLeft + 14 + PANEL_WIDTH / 2 + 24);
  }

  // Barramentos, com o nome no maior espaço livre entre os cabos
  const [barStart, barEnd] = [MARGIN + 10, right - 40];
  const stops = [barStart, ...barDrops.sort((a, b) => a - b), barEnd];
  const gaps = stops.slice(1).map((stop, index) => ({ size: stop - stops[index], center: (stop + stops[index]) / 2 }));
  const labelCenter = gaps.reduce((best, gap) => (gap.size > best.size ? gap : best)).center;
  const bars = [ROW.positive, ROW.negative].map((y, index) => `<rect x="${barStart}" y="${y - 9}" width="${barEnd - barStart}" height="18" rx="4" fill="${index ? COLOR.negative : COLOR.positive}"/>`).join('');
  const barLabels = [ROW.positive, ROW.negative].map((y, index) => text(labelCenter, y + 4.5, t.bars[index], { size: 12.5, bold: true, color: '#fff', align: 'middle' })).join('');
  part({ id: 'bars', title: t.names.bars, text: t.text.bars, facts: [] }, barLabels, [labelCenter - 70, ROW.positive - 11, 140, ROW.negative - ROW.positive + 22]);
  /** Bolinhas nos pontos em que o fio de fato se liga ao barramento. */
  const joints = barDrops.map((x) => `<circle cx="${x - PAIR}" cy="${ROW.positive}" r="5"/><circle cx="${x + PAIR}" cy="${ROW.negative}" r="5"/>`).join('');

  // Legenda
  const legendTop = bottom + 34;
  const swatch = (x: number, y: number, color: string) => `<path d="M${x} ${y}h30" stroke="${color}" stroke-width="5"/>`;
  const shown = [true, true, Boolean(inverter || shore), parts.some(({ pending }) => pending)];
  let legendX = MARGIN + 6;
  const legend = [
    ...t.legend.flatMap((value, index) => {
      if (!shown[index]) return [];
      const x = legendX;
      legendX += 62 + value.length * 13.5 * TEXT_WIDTH_RATIO;
      return [
        index < 3
          ? swatch(x, legendTop - 5, [COLOR.positive, COLOR.negative, COLOR.ac][index])
          : `<rect x="${x}" y="${legendTop - 14}" width="30" height="18" rx="4" fill="${COLOR.pendingFill}" stroke="${COLOR.pending}" stroke-width="2" stroke-dasharray="4 3"/>`,
        text(x + 38, legendTop, value),
      ];
    }),
    text(MARGIN + 6, legendTop + 26, t.legendNote, { color: COLOR.muted }),
  ].join('');
  const height = legendTop + 44;

  const title = `${t.title} — ${meta.projectName}`;
  const svg = [
    // Sem fontes, o cabeçalho desce junto com o corte do espaço vazio.
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${lift} ${width} ${height - lift}" role="img" font-family="Manrope, Arial, sans-serif">`,
    `<title>${escapeXml(title)}</title><desc>${escapeXml(t.warning)}</desc>`,
    `<rect y="${lift}" width="${width}" height="${height - lift}" fill="#fff"/>`,
    text(MARGIN, lift + 34, wrap(title, width - 2 * MARGIN, 21, 1)[0], { size: 21, bold: true, color: COLOR.heading }),
    text(MARGIN, lift + 58, t.warning, { size: 14, bold: true, color: COLOR.pending }),
    ...backs,
    bars,
    `<g fill="none" stroke-linejoin="round">${wires.join('')}</g>`,
    `<g fill="#fff" stroke="${COLOR.ink}" stroke-width="2">${joints}</g>`,
    ...items,
    legend,
    '</svg>',
    '',
  ].join('\n');
  const open = new Map<UnresolvedReason, Set<string>>();
  for (const { protection: device, sizing } of system.connections) {
    if (device === 'equipment' || sizing.status !== 'unresolved') continue;
    open.set(sizing.reason, (open.get(sizing.reason) ?? new Set<string>()).add(device.code));
  }
  const openRuns = [...open].map(([reason, codes]) => `${[...codes].join(', ')}: ${t.reasons[reason]}`);
  return { title, svg, width, height: height - lift, parts, alerts: [...issueTexts(system, lang), ...openRuns] };
}

/** Explicação de uma peça, com os valores do sistema. */
export function partHtml({ title, text, facts, pending }: VisualPart): string {
  const list = facts.length ? `<ul>${facts.map((fact) => `<li>${escapeXml(fact)}</li>`).join('')}</ul>` : '';
  return `<strong${pending ? ' data-pending=""' : ''}>${escapeXml(title)}</strong><p>${escapeXml(text)}</p>${list}`;
}

/** Página única, sem scripts nem arquivos externos, para guardar, imprimir ou enviar. */
export function visualToHtml(visual: VisualDiagram, lang: Lang = 'pt'): string {
  const t = TEXT[lang];
  return `<!doctype html>
<html lang="${t.locale}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeXml(visual.title)}</title>
<style>
body { max-width: 1160px; margin: 0 auto; padding: 20px; color: ${COLOR.ink}; font: 15px/1.5 Manrope, Arial, sans-serif; }
.drawing { overflow-x: auto; } svg { display: block; width: 100%; min-width: 900px; height: auto; }
h2 { margin: 28px 0 12px; color: ${COLOR.heading}; font-size: 20px; }
.parts { columns: 300px 3; column-gap: 28px; } .parts > div { break-inside: avoid; padding-bottom: 14px; }
p { margin: 2px 0; } ul { margin: 2px 0; padding-left: 20px; } [data-pending] { color: ${COLOR.pending}; }
footer { margin-top: 24px; color: ${COLOR.muted}; font-size: 13px; }
@media print { @page { size: A4 landscape; margin: 10mm; } body { max-width: none; padding: 0; } .drawing { overflow: visible; break-after: page; } svg { min-width: 0; max-height: 185mm; } * { print-color-adjust: exact; } }
</style>
<div class="drawing">${visual.svg}</div>
${visual.alerts.length ? `<h2>${t.alertsTitle}</h2><ul>${visual.alerts.map((alert) => `<li>${escapeXml(alert)}</li>`).join('')}</ul>` : ''}
<h2>${t.guide}</h2>
<div class="parts">${visual.parts.map((part) => `<div>${partHtml(part)}</div>`).join('')}</div>
<footer>${t.warning} odisseiamundana.com</footer>
</html>
`;
}
