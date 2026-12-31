// Diagrama unifilar preliminar: converte o modelo elétrico em folhas com unifilar, aterramento e corrente alternada,
// tabela de circuitos e notas, todas com carimbo.
// O desenho usa só linhas e textos, para servir igualmente ao SVG e ao PDF. Regras: docs/regras-diagrama-eletrico.pt-BR.md.

import type { Lang } from '../../i18n/config.ts';
import type {
  ComponentKind, ElectricalSystem, IssueCode, SystemComponent, SystemConnection, UnresolvedReason, VerificationCode,
} from './installation.ts';

export type Point = [x: number, y: number];
export type SheetShape =
  | { type: 'path'; points: Point[]; weight: 'thin' | 'normal' | 'thick'; dashed?: boolean; filled?: boolean }
  | { type: 'text'; x: number; y: number; text: string; size: number; bold: boolean; align: 'left' | 'center' | 'right' };

export interface DiagramSheet {
  format: string;
  /** Quatro unidades por milímetro. */
  width: number;
  height: number;
  title: string;
  description: string;
  shapes: SheetShape[];
}

export interface DiagramMeta {
  projectName: string;
  /** Data no formato AAAA-MM-DD. */
  date: string;
  revision?: string;
  /** Profissional responsável, só quando houver. */
  responsible?: string;
}

export const UNITS_PER_MM = 4;
/** Largura média aproximada de um caractere, em fração do tamanho da fonte. */
export const TEXT_WIDTH_RATIO = 0.56;

const FORMATS = [['A4', 297, 210], ['A3', 420, 297], ['A2', 594, 420], ['A1', 841, 594]] as const;
const FRAME = { left: 80, top: 40, right: 40, bottom: 40 };
const TITLE_BLOCK = { width: 720, height: 84 };
const COLUMN = 150;
const CIRCUIT = 120;
/** Alturas das linhas do desenho, da fonte de energia às cargas. */
const Y = {
  source: 112, sourceProtection: 168, converter: 228, outputProtection: 286, bus: 330,
  feeder: 370, dcPanel: 416, dcProtection: 456, dcLoad: 516,
  inverter: 432, transfer: 498, acPanel: 542, acProtection: 584, acLoad: 648,
};

/** Letras da IEC 81346-2:2019, por fontes secundárias; cargas são identificadas pelo circuito. */
const CLASS_LETTERS: Partial<Record<ComponentKind, string>> = {
  'battery-bank': 'CC', 'vehicle-battery': 'CC', 'pv-array': 'GC', 'pv-controller': 'TA', 'dc-dc-charger': 'TA', 'ac-charger': 'TB',
  inverter: 'TB', 'shore-inlet': 'XD', 'transfer-switch': 'QA', 'dc-bus': 'WC', 'dc-panel': 'WC', 'ac-panel': 'WC',
};

const TEXT = {
  pt: {
    locale: 'pt-BR',
    documentTitle: 'Diagrama unifilar', earthingTitle: 'Aterramento e corrente alternada', tableTitle: 'Tabela de circuitos', notesTitle: 'Dados, premissas e pendências', continued: 'continuação',
    warning: 'DOCUMENTO PRELIMINAR PARA ESTUDO. Não utilizar para montagem ou energização.',
    notice: [
      'DOCUMENTO PRELIMINAR PARA ESTUDO',
      'Este diagrama possui caráter exclusivamente informativo e não constitui projeto executivo de instalação elétrica.',
      'Os dimensionamentos apresentados dependem da confirmação das características dos equipamentos, das condições reais de instalação e da verificação dos dispositivos de proteção.',
      'A execução da instalação deverá ser precedida de análise e aprovação por profissional legalmente habilitado, com a documentação de responsabilidade técnica aplicável.',
      'Não utilizar este documento diretamente para montagem, modificação ou energização da instalação elétrica.',
    ],
    undefined: 'a definir', undefinedShort: 'a definir', cableUndefined: 'cabo a definir', rcd: 'DR', manual: 'manual', dc: 'CC', ac: 'CA',
    components: {
      'pv-array': 'Painéis solares', 'pv-controller': 'Controlador', 'battery-bank': 'Banco de baterias', 'dc-bus': 'Barramento',
      'dc-panel': 'Quadro', 'dc-load': 'Circuito', 'vehicle-battery': 'Bateria do motor', 'dc-dc-charger': 'Carregador DC-DC',
      'shore-inlet': 'Tomada externa', 'ac-charger': 'Carregador', inverter: 'Inversor', 'transfer-switch': 'Transferência',
      'ac-panel': 'Quadro', 'ac-load': 'Circuito',
    } satisfies Record<ComponentKind, string>,
    columns: ['Código', 'Identificação', 'Trecho', 'Tensão', 'Corrente', 'Proteção', 'Cabo', 'Distância', 'Agrup.', 'Queda', 'Observação'],
    devices: { 'dc-fuse': 'fusível CC', 'dc-breaker': 'disjuntor CC', 'ac-breaker': 'disjuntor CA' },
    block: { project: 'Projeto', document: 'Documento', status: 'Situação', preliminary: 'PRELIMINAR', incomplete: 'PRELIMINAR · CA incompleta', author: 'Gerado por', reviewer: 'Responsável técnico', noReviewer: 'não definido', date: 'Data', revision: 'Rev.', sheet: 'Folha' },
    author: 'Planejador Elétrico — odisseiamundana.com',
    legend: 'Legenda', codes: 'Códigos',
    symbols: {
      fuse: 'Fusível', breaker: 'Disjuntor', rcd: 'Disjuntor com DR', battery: 'Bateria', pv: 'Gerador fotovoltaico', dcdc: 'Conversor CC/CC',
      inverter: 'Inversor CC/CA', rectifier: 'Carregador CA/CC', transfer: 'Chave de transferência', mainSwitch: 'Chave geral', inlet: 'Tomada externa', load: 'Saída para cargas', conductors: 'Número de condutores',
    },
    codeNotes: [
      'D, F e S: códigos didáticos. F6.1 é o primeiro circuito.',
      '-FC fusível ou disjuntor; -FB DR; -WD cabo; -WC barramento;',
      '-CC bateria; -GC painéis; -TA conversor CC/CC; -TB inversor ou carregador;',
      '-XD tomada; -QA transferência; -QB chave geral; -WE barramento de proteção.',
      'Condutores: 2 = positivo e negativo; L fase; N neutro; PE proteção.',
      '2P: os dois polos abrem juntos. DR: disparo por fuga de corrente.',
      'Agrup.: circuitos no mesmo feixe ou conduto.',
      'Símbolos simplificados, sem comprovação de correspondência com a IEC 60617.',
    ],
    basis: (temperature: number, drop: string, earthing: number, notes: number) => [
      `Cabos de cobre a ${temperature} °C; dois condutores carregados.`,
      `Queda de até ${drop}% por trecho; distância só de ida.`,
      'Símbolos simplificados: ver a legenda.',
      `Aterramento: folha ${earthing}. Normas e pendências: folha ${notes}.`,
    ],
    mainSwitch: { run: 'Banco de baterias, depois de F4', device: 'chave CC', note: 'própria para CC; corrente igual ou maior que F4' },
    branch: { name: 'Ramos do banco em paralelo', note: 'junto ao positivo de cada ramo; manual da bateria' },
    remarks: { poles: (volts: string) => `2P; CC, ${volts} V ou mais`, interrupting: (amps: string) => `interrupção: ${amps} kA ou mais` },
    earthing: {
      busbar: 'Barramento de proteção (PE) e equipotencialização', noCircuits: 'Circuitos CA não informados', loads: 'Cargas CA', noAc: 'Sistema sem corrente alternada.',
      negative: 'Negativo CC do banco', chassis: 'Estrutura do veículo', enclosures: 'Carcaças dos equipamentos', masses: 'Massas metálicas da casa', frames: 'Molduras dos painéis',
      bond: { 'automatic-relay': 'Relé N-PE do inversor', permanent: 'Ligação N-PE fixa', absent: 'Sem ligação N-PE' },
      bondUndefined: 'Ligação N-PE a definir', referenceUndefined: 'Referência à terra a definir', polesUndefined: 'polos a definir',
      incomplete: 'CORRENTE ALTERNADA INCOMPLETA: proteção contra choques e transferência ainda não definidas.',
      informed: 'Arquitetura informada pelo usuário; falta a conferência do profissional.',
      dashed: 'Tracejado: ligação ou dado a confirmar pelo profissional.',
      shoreBond: 'A ligação neutro-terra da rede externa fica na origem dela, fora do veículo.',
      relay: 'Desenho com a tomada externa ligada: o relé N-PE do inversor precisa estar aberto.',
    },
    sections: { notice: 'Aviso', data: 'Dados fornecidos pelo usuário', assumptions: 'Premissas', standards: 'Normas de referência', pending: 'Pendências dos dados', verifications: 'Verificações do profissional' },
    noPending: 'Nenhuma pendência nos dados informados.', openRuns: 'Trechos a definir',
    data: {
      battery: 'Banco', shortCircuit: 'curto-circuito presumido', mainFuse: 'fusível principal', interrupting: 'interrupção', max: 'máximo', stringFuse: 'fusível máximo',
      minimum: 'mínima local', input: 'entrada', output: 'saída', efficiency: 'eficiência', from: 'Corrente alternada', missing: 'não informado',
      conductors: { 'line-neutral': 'fase e neutro', 'line-line': 'duas fases' }, poles: { true: 'chave comuta todos os ativos', false: 'chave não comuta o neutro' },
    },
    assumptions: (temperature: number, drop: string, manufacturer: boolean) => [
      manufacturer
        ? 'Capacidade dos cabos informada pelo usuário a partir do fabricante, com redução por agrupamento.'
        : `Capacidade dos cabos: cobre, PVC 70 °C, método B1, dois condutores carregados, a ${temperature} °C no trajeto (NBR 5410:2004, tabelas 36 e 40).`,
      'Agrupamento em feixe ou conduto fechado (NBR 5410:2004, tabela 42). Sem a quantidade de circuitos, o trecho fica a definir.',
      'Corrente do circuito ≤ proteção ≤ capacidade corrigida do cabo.',
      'Fusíveis CC: valor do manual do aparelho; sem ele, folga preliminar de 25%.',
      'Seção mínima: 2,5 mm² em corrente contínua e em tomadas; 1,5 mm² em iluminação de corrente alternada.',
      `Queda de até ${drop}% por trecho. Nos painéis, sobre a tensão de operação do conjunto.`,
      'Positivo e negativo por cabos próprios, sem retorno pela estrutura.',
    ],
    standards: [
      'Este documento não declara conformidade com nenhuma norma.',
      'NBR 5410:2004: referência para cabos e corrente alternada; não cobre integralmente veículos.',
      'NBR 16690: critério de proteção das fileiras de painéis.',
      'IEC 60364-7-721 e EN 1648-2: referências complementares, não normas brasileiras obrigatórias.',
      'NBR IEC 61439 e especificações dos cabos automotivos: a conferir pelo profissional.',
      'NBR 16752 e IEC 81346-2: referências para folha e identificação.',
    ],
    reasons: {
      'missing-load-power': 'falta a potência de uma carga', 'mixed-or-converter-circuit': 'circuito com conversor 24→12 V',
      'missing-equipment-current': 'falta a corrente do manual', 'depends-on-unresolved-circuit': 'depende de circuito a definir',
      'follow-manufacturer-manual': 'seguir o manual do inversor', 'no-rating-available': 'corrente acima da lista de proteções',
      'no-cable-in-table': 'nenhum cabo da tabela atende', 'missing-grouping': 'falta a quantidade de circuitos agrupados',
      'missing-interrupting-data': 'falta o curto-circuito do banco ou o fusível', 'main-fuse-unsuitable': 'fusível principal não atende ao banco',
      'manufacturer-fuse-below-current': 'fusível do manual menor que a corrente',
    } satisfies Record<UnresolvedReason, string>,
    manufacturer: 'valores do manual informado',
    issues: {
      'pv-voltage-exceeds-controller': 'Painéis: a tensão no frio passa do limite do controlador.',
      'pv-voltage-unverified': 'Painéis: tensão no frio não conferida com o limite do controlador.',
      'pv-current-exceeds-controller': 'Painéis: a corrente de curto-circuito passa do limite do controlador.',
      'pv-current-unverified': 'Painéis: corrente de curto-circuito não conferida com o controlador.',
      'string-protection-unverified': 'Painéis: informe o fusível máximo do módulo para avaliar a corrente reversa.',
      'no-string-fuse-fits': 'Painéis: nenhum fusível de fileira atende ao limite do módulo.',
      'battery-branch-fuse': 'Banco: falta o fusível de cada ramo em paralelo, no manual da bateria.',
      'manufacturer-cable-unverified': 'Inversor: cabo do manual não conferido com a tabela ou com o agrupamento.',
      'manufacturer-fuse-above-cable-ampacity': 'Inversor: o fusível informado passa da capacidade corrigida do cabo.',
      'manufacturer-fuse-below-current': 'Inversor: o fusível informado é menor que a corrente nominal.',
      'load-without-circuit': 'Há carga sem circuito definido.',
      'ac-architecture-undefined': 'Corrente alternada: informe os condutores ativos, a ligação neutro-terra do inversor e, se houver chave, os polos dela.',
      'line-line-inverter-reference': 'Inversor entre duas fases: definir a referência da saída à terra.',
      'inverter-without-neutral-bond': 'Inversor sem ligação neutro-terra: o DR pode não atuar.',
      'transfer-neutral-not-switched': 'A chave não comuta o neutro: confirmar no manual que não haverá duas ligações neutro-terra.',
      'transfer-must-switch-all-poles': 'A chave precisa comutar todos os condutores ativos nesta montagem.',
    } satisfies Record<IssueCode, string>,
    verifications: {
      'dc-protection-coordination': 'Proteções CC: curva, partida das cargas, tensão CC e capacidade de interrupção de cada dispositivo.',
      'cable-installation': 'Cabos: isolação, forma de instalação, terminais, conexões, proteção mecânica e curto-circuito.',
      'battery-bms': 'Banco: limites do BMS e compatibilidade com F4. O BMS não substitui a proteção.',
      'pv-isolation': 'D1: seccionamento dos dois polos conforme o controlador; dispositivo próprio para CC e sem polaridade.',
      'inverter-fault-current': 'Inversor: comprovar que a corrente de curto disponível e a proteção interna coordenam com cabos, disjuntores e DR.',
      'ac-shock-protection': 'Corrente alternada: DR adequado às fontes, continuidade do PE e uma única ligação neutro-terra por vez.',
      'equipotential-bonding': 'Equipotencialização da estrutura, das massas e do negativo CC, com a seção dos condutores.',
    } satisfies Record<VerificationCode, string>,
  },
  en: {
    locale: 'en-US',
    documentTitle: 'Single-line diagram', earthingTitle: 'Earthing and alternating current', tableTitle: 'Circuit schedule', notesTitle: 'Data, assumptions and open points', continued: 'continued',
    warning: 'PRELIMINARY DOCUMENT FOR STUDY. Not for assembly or energising.',
    notice: [
      'PRELIMINARY DOCUMENT FOR STUDY',
      'This diagram is for information only and is not a construction design for an electrical installation.',
      'The sizes shown depend on confirming the equipment characteristics, the actual installation conditions and the protective devices.',
      'Before any installation work, a legally qualified professional must review and approve it, with the applicable technical responsibility documents.',
      'Do not use this document directly to assemble, modify or energise the electrical installation.',
    ],
    undefined: 'to be defined', undefinedShort: 'TBD', cableUndefined: 'cable TBD', rcd: 'RCD', manual: 'manual', dc: 'DC', ac: 'AC',
    components: {
      'pv-array': 'Solar panels', 'pv-controller': 'Controller', 'battery-bank': 'Battery bank', 'dc-bus': 'Busbar',
      'dc-panel': 'Panel', 'dc-load': 'Circuit', 'vehicle-battery': 'Engine battery', 'dc-dc-charger': 'DC-DC charger',
      'shore-inlet': 'Shore power', 'ac-charger': 'Charger', inverter: 'Inverter', 'transfer-switch': 'Transfer',
      'ac-panel': 'Panel', 'ac-load': 'Circuit',
    } satisfies Record<ComponentKind, string>,
    columns: ['Code', 'Designation', 'Run', 'Voltage', 'Current', 'Protection', 'Cable', 'Distance', 'Group', 'Drop', 'Remarks'],
    devices: { 'dc-fuse': 'DC fuse', 'dc-breaker': 'DC breaker', 'ac-breaker': 'AC breaker' },
    block: { project: 'Project', document: 'Document', status: 'Status', preliminary: 'PRELIMINARY', incomplete: 'PRELIMINARY · AC incomplete', author: 'Generated by', reviewer: 'Responsible professional', noReviewer: 'not defined', date: 'Date', revision: 'Rev.', sheet: 'Sheet' },
    author: 'Electrical Planner — odisseiamundana.com',
    legend: 'Legend', codes: 'Codes',
    symbols: {
      fuse: 'Fuse', breaker: 'Circuit breaker', rcd: 'Breaker with RCD', battery: 'Battery', pv: 'Photovoltaic generator', dcdc: 'DC/DC converter',
      inverter: 'DC/AC inverter', rectifier: 'AC/DC charger', transfer: 'Transfer switch', mainSwitch: 'Main switch', inlet: 'Shore power inlet', load: 'Outgoing load feeder', conductors: 'Number of conductors',
    },
    codeNotes: [
      'D, F and S: teaching codes. F6.1 is the first circuit.',
      '-FC fuse or breaker; -FB RCD; -WD cable; -WC busbar;',
      '-CC battery; -GC panels; -TA DC/DC converter; -TB inverter or charger;',
      '-XD inlet; -QA transfer switch; -QB main switch; -WE protective busbar.',
      'Conductors: 2 = positive and negative; L line; N neutral; PE protective.',
      '2P: both poles open together. RCD: trips on leakage current.',
      'Group: circuits in the same bundle or conduit. TBD: to be defined.',
      'Simplified symbols; correspondence with IEC 60617 is not verified.',
    ],
    basis: (temperature: number, drop: string, earthing: number, notes: number) => [
      `Copper cables at ${temperature} °C; two loaded conductors.`,
      `Drop up to ${drop}% per run; one-way distance.`,
      'Simplified symbols: see the legend.',
      `Earthing: sheet ${earthing}. Standards and open points: sheet ${notes}.`,
    ],
    mainSwitch: { run: 'Battery bank, after F4', device: 'DC switch', note: 'DC-rated; current equal to or above F4' },
    branch: { name: 'Parallel battery branches', note: 'at the positive of each branch; battery manual' },
    remarks: { poles: (volts: string) => `2P; DC, ${volts} V or more`, interrupting: (amps: string) => `interrupting: ${amps} kA or more` },
    earthing: {
      busbar: 'Protective (PE) and equipotential busbar', noCircuits: 'AC circuits not entered', loads: 'AC loads', noAc: 'System without alternating current.',
      negative: 'Bank DC negative', chassis: 'Vehicle structure', enclosures: 'Equipment enclosures', masses: 'Metal parts of the house', frames: 'Solar panel frames',
      bond: { 'automatic-relay': 'Inverter N-PE relay', permanent: 'Fixed N-PE bond', absent: 'No N-PE bond' },
      bondUndefined: 'N-PE bond to be defined', referenceUndefined: 'Earth reference to be defined', polesUndefined: 'poles to define',
      incomplete: 'INCOMPLETE ALTERNATING CURRENT: shock protection and transfer are not defined yet.',
      informed: 'Architecture entered by the user; still to be checked by the professional.',
      dashed: 'Dashed: connection or data to be confirmed by the professional.',
      shoreBond: 'The neutral-to-earth bond of the external supply is at its origin, outside the vehicle.',
      relay: 'Drawn with shore power connected: the inverter N-PE relay must be open.',
    },
    sections: { notice: 'Notice', data: 'Data entered by the user', assumptions: 'Assumptions', standards: 'Reference standards', pending: 'Open points in the data', verifications: 'Checks by the professional' },
    noPending: 'No open points in the data entered.', openRuns: 'Runs to be defined',
    data: {
      battery: 'Bank', shortCircuit: 'prospective short circuit', mainFuse: 'main fuse', interrupting: 'interrupting', max: 'maximum', stringFuse: 'maximum fuse',
      minimum: 'site minimum', input: 'input', output: 'output', efficiency: 'efficiency', from: 'Alternating current', missing: 'not entered',
      conductors: { 'line-neutral': 'line and neutral', 'line-line': 'two lines' }, poles: { true: 'switch transfers all live poles', false: 'switch does not transfer the neutral' },
    },
    assumptions: (temperature: number, drop: string, manufacturer: boolean) => [
      manufacturer
        ? 'Cable ampacity entered by the user from the manufacturer, with grouping derating.'
        : `Cable ampacity: copper, 70 °C PVC, method B1, two loaded conductors, at ${temperature} °C along the route (NBR 5410:2004, tables 36 and 40).`,
      'Grouping in a bundle or closed conduit (NBR 5410:2004, table 42). Without the number of circuits, the run is to be defined.',
      'Circuit current ≤ protection ≤ corrected cable ampacity.',
      'DC fuses: value from the appliance manual; otherwise a preliminary 25% margin.',
      'Minimum size: 2.5 mm² for direct current and sockets; 1.5 mm² for alternating-current lighting.',
      `Drop up to ${drop}% per run. For the panels, relative to the array operating voltage.`,
      'Positive and negative on their own cables, without return through the structure.',
    ],
    standards: [
      'This document does not declare compliance with any standard.',
      'NBR 5410:2004: reference for cables and alternating current; does not fully cover vehicles.',
      'NBR 16690: criterion for protecting the panel strings.',
      'IEC 60364-7-721 and EN 1648-2: complementary references, not mandatory Brazilian standards.',
      'NBR IEC 61439 and automotive cable specifications: to be checked by the professional.',
      'NBR 16752 and IEC 81346-2: references for the sheet and designations.',
    ],
    reasons: {
      'missing-load-power': 'power of a load is missing', 'mixed-or-converter-circuit': 'circuit with 24→12 V converter',
      'missing-equipment-current': 'current from manual is missing', 'depends-on-unresolved-circuit': 'depends on an undefined circuit',
      'follow-manufacturer-manual': 'follow the inverter manual', 'no-rating-available': 'current above the rating list',
      'no-cable-in-table': 'no cable in the table fits', 'missing-grouping': 'number of grouped circuits is missing',
      'missing-interrupting-data': 'bank short circuit or fuse data is missing', 'main-fuse-unsuitable': 'main fuse does not suit the bank',
      'manufacturer-fuse-below-current': 'fuse in the manual is below the current',
    } satisfies Record<UnresolvedReason, string>,
    manufacturer: 'values from the manual entered',
    issues: {
      'pv-voltage-exceeds-controller': 'Panels: cold voltage exceeds the controller limit.',
      'pv-voltage-unverified': 'Panels: cold voltage not checked against the controller limit.',
      'pv-current-exceeds-controller': 'Panels: short-circuit current exceeds the controller limit.',
      'pv-current-unverified': 'Panels: short-circuit current not checked against the controller.',
      'string-protection-unverified': 'Panels: enter the maximum module fuse to assess reverse current.',
      'no-string-fuse-fits': 'Panels: no string fuse fits the module limit.',
      'battery-branch-fuse': 'Bank: the fuse for each parallel branch is missing; see the battery manual.',
      'manufacturer-cable-unverified': 'Inverter: cable in the manual not checked against the table or the grouping.',
      'manufacturer-fuse-above-cable-ampacity': 'Inverter: the fuse entered exceeds the corrected cable ampacity.',
      'manufacturer-fuse-below-current': 'Inverter: the fuse entered is below the rated current.',
      'load-without-circuit': 'There is a load without a circuit.',
      'ac-architecture-undefined': 'Alternating current: enter the live conductors, the inverter neutral bond and the poles of any transfer switch.',
      'line-line-inverter-reference': 'Line-to-line inverter: define the earth reference of its output.',
      'inverter-without-neutral-bond': 'Inverter without a neutral-to-earth bond: the RCD may not trip.',
      'transfer-neutral-not-switched': 'The switch does not transfer the neutral: confirm in the manual that there will not be two neutral-to-earth bonds.',
      'transfer-must-switch-all-poles': 'The switch must transfer all live conductors in this arrangement.',
    } satisfies Record<IssueCode, string>,
    verifications: {
      'dc-protection-coordination': 'DC protection: trip curve, load starting current, DC voltage and interrupting capacity of each device.',
      'cable-installation': 'Cables: insulation, installation method, terminals, connections, mechanical protection and short circuit.',
      'battery-bms': 'Bank: BMS limits and compatibility with F4. The BMS does not replace the protection.',
      'pv-isolation': 'D1: isolation of both poles as required by the controller; DC-rated, non-polarised device.',
      'inverter-fault-current': 'Inverter: prove that the available fault current and internal protection coordinate with cables, breakers and RCD.',
      'ac-shock-protection': 'Alternating current: RCD suited to the sources, PE continuity and a single neutral-to-earth bond at a time.',
      'equipotential-bonding': 'Equipotential bonding of the structure, metal parts and DC negative, with conductor sizes.',
    } satisfies Record<VerificationCode, string>,
  },
} as const;

/** Avisos do sistema em texto, sem repetição, com os erros primeiro. */
export function issueTexts(system: ElectricalSystem, lang: Lang = 'pt'): string[] {
  const sorted = [...system.issues].sort((a, b) => Number(b.severity === 'error') - Number(a.severity === 'error'));
  return [...new Set(sorted.map(({ code }) => TEXT[lang].issues[code]))];
}

type Pen = ReturnType<typeof createPen>;

function createPen() {
  const shapes: SheetShape[] = [];
  const path = (points: Point[], weight: 'thin' | 'normal' | 'thick' = 'normal', options: { dashed?: boolean; filled?: boolean } = {}) => {
    shapes.push({ type: 'path', points, weight, ...options });
  };
  return {
    shapes,
    path,
    box: (x: number, y: number, w: number, h: number, weight: 'thin' | 'normal' | 'thick' = 'normal', filled = false) =>
      path([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], weight, filled ? { filled } : {}),
    arc: (x: number, y: number, rx: number, ry: number, from = 0, to = 360, filled = false) => {
      const steps = Math.max(8, Math.round(Math.abs(to - from) / 15));
      path(Array.from({ length: steps + 1 }, (_, index): Point => {
        const angle = ((from + ((to - from) * index) / steps) * Math.PI) / 180;
        return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
      }), 'normal', filled ? { filled } : {});
    },
    text: (x: number, y: number, text: string, size = 10, bold = false, align: 'left' | 'center' | 'right' = 'left') => {
      shapes.push({ type: 'text', x, y, text, size, bold, align });
    },
  };
}

// Símbolos no estilo da IEC 60617, centrados em (x, y) e ligados por cima e por baixo.

function drawFuse(pen: Pen, x: number, y: number) {
  pen.box(x - 5, y - 12, 10, 24);
  pen.path([[x, y - 14], [x, y + 14]]);
}

function drawBreaker(pen: Pen, x: number, y: number, rcd = false) {
  pen.path([[x, y - 14], [x, y - 9]]);
  pen.path([[x - 4, y - 13], [x + 4, y - 5]]);
  pen.path([[x + 4, y - 13], [x - 4, y - 5]]);
  pen.path([[x, y + 14], [x, y + 8], [x - 9, y - 9]]);
  if (!rcd) return;
  pen.arc(x, y + 14, 8, 3.5);
  pen.path([[x - 8, y + 14], [x - 16, y + 14], [x - 16, y], [x - 5, y]], 'thin', { dashed: true });
}

/** Chave seccionadora: a barra no contato fixo a distingue do disjuntor. */
function drawSwitch(pen: Pen, x: number, y: number) {
  pen.path([[x, y - 14], [x, y - 9]]);
  pen.path([[x - 5, y - 9], [x + 5, y - 9]]);
  pen.path([[x, y + 14], [x, y + 8], [x - 9, y - 8]]);
}

function drawBattery(pen: Pen, x: number, y: number) {
  for (const offset of [-9, 5]) {
    pen.path([[x - 14, y + offset], [x + 14, y + offset]]);
    pen.path([[x - 7, y + offset + 6], [x + 7, y + offset + 6]], 'thick');
  }
  pen.path([[x, y - 3], [x, y + 5]], 'thin', { dashed: true });
  pen.path([[x, y + 11], [x, y + 18]]);
}

function drawPv(pen: Pen, x: number, y: number) {
  pen.box(x - 18, y - 18, 36, 36);
  pen.path([[x - 2, y + 4], [x + 14, y + 4]]);
  pen.path([[x + 2, y + 10], [x + 10, y + 10]], 'thick');
  for (const offset of [0, 8]) {
    const [tipX, tipY] = [x - 1 + offset, y];
    pen.path([[tipX - 11, tipY - 13], [tipX, tipY]], 'thin');
    pen.path([[tipX - 5.5, tipY - 2.5], [tipX, tipY], [tipX - 1, tipY - 6]], 'thin');
  }
}

function drawConverter(pen: Pen, x: number, y: number, input: 'dc' | 'ac', output: 'dc' | 'ac') {
  pen.box(x - 18, y - 18, 36, 36);
  pen.path([[x - 18, y + 18], [x + 18, y - 18]]);
  const mark = (kind: 'dc' | 'ac', cx: number, cy: number) => {
    if (kind === 'dc') {
      pen.path([[cx - 6, cy - 2], [cx + 6, cy - 2]]);
      pen.path([[cx - 6, cy + 2], [cx + 6, cy + 2]], 'thin', { dashed: true });
    } else {
      pen.path(Array.from({ length: 17 }, (_, index): Point => [cx - 7 + (14 * index) / 16, cy - 3.5 * Math.sin((index * Math.PI) / 8)]));
    }
  };
  mark(input, x - 8, y - 9);
  mark(output, x + 8, y + 9);
}

function drawInlet(pen: Pen, x: number, y: number) {
  pen.box(x - 3, y - 14, 6, 14, 'normal', true);
  pen.arc(x, y + 6, 11, 11, 180, 360);
  pen.path([[x, y - 18], [x, y - 14]]);
  pen.path([[x, y + 6], [x, y + 18]]);
  pen.path([[x - 11, y + 6], [x + 11, y + 6]]);
}

/** Contato reversível: entrada principal por cima e alternativa pela direita. */
function drawTransfer(pen: Pen, x: number, y: number) {
  pen.path([[x, y - 18], [x, y - 10]]);
  pen.path([[x + 18, y - 8], [x + 12, y - 8]]);
  pen.arc(x, y - 8, 2, 2);
  pen.arc(x + 10, y - 8, 2, 2);
  pen.path([[x, y + 18], [x, y + 10], [x - 1, y - 6]]);
  pen.arc(x, y + 10, 1.6, 1.6, 0, 360, true);
}

function drawLoad(pen: Pen, x: number, y: number) {
  pen.path([[x, y - 18], [x, y]]);
  pen.path([[x - 5, y - 9], [x + 5, y - 9], [x, y], [x - 5, y - 9]], 'normal', { filled: true });
}

function drawConductors(pen: Pen, x: number, y: number, conductors: string) {
  pen.path([[x - 5, y + 5], [x + 5, y - 5]], 'thin');
  pen.text(x - 7, y + 3, conductors, 9, false, 'right');
}

/** Dispositivo que abre os dois condutores ativos juntos, com o condutor de proteção passando por fora. */
function drawTwoPoleDevice(pen: Pen, x: number, y: number, gap: number) {
  pen.box(x, y - 18, 70, gap + 30, 'thin');
  for (const row of [y, y + gap]) {
    pen.path([[x, row], [x + 20, row], [x + 46, row - 10]]);
    pen.path([[x + 48, row], [x + 70, row]]);
  }
  pen.path([[x + 33, y - 5], [x + 33, y + gap - 5]], 'thin', { dashed: true });
}

const dot = (pen: Pen, x: number, y: number) => pen.arc(x, y, 3, 3, 0, 360, true);
const textWidth = (text: string, size: number) => text.length * size * TEXT_WIDTH_RATIO;

/** Quebra o texto em até `maxLines` linhas; o que sobra termina em reticências. */
export function wrap(text: string, width: number, size: number, maxLines: number): string[] {
  const limit = Math.max(4, Math.floor(width / (size * TEXT_WIDTH_RATIO)));
  const lines = [''];
  for (const word of text.trim().split(/ +/)) {
    const current = lines[lines.length - 1];
    if (!current) lines[lines.length - 1] = word;
    else if (current.length + 1 + word.length <= limit) lines[lines.length - 1] = `${current} ${word}`;
    else lines.push(word);
  }
  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines) visible[maxLines - 1] += '…';
  return visible.map((line) => (line.length > limit ? `${line.slice(0, limit - 1)}…` : line));
}

export function buildDiagramSheets(system: ElectricalSystem, meta: DiagramMeta, lang: Lang = 'pt'): DiagramSheet[] {
  const t = TEXT[lang];
  const number = (value: number, digits = 1) => value.toLocaleString(t.locale, { maximumFractionDigits: digits });
  const byId = new Map(system.components.map((component) => [component.id, component]));
  const ofKind = (kind: ComponentKind) => system.components.filter((component) => component.kind === kind);
  const link = (from: string, to: string) => system.connections.find((connection) => connection.from === from && connection.to === to);
  const codeOf = ({ protection }: SystemConnection) => (protection === 'equipment' ? '—' : protection.code);

  // Identificação técnica: letra da classe e número, na ordem do modelo
  const counters = new Map<string, number>();
  const nextTag = (letters: string) => {
    counters.set(letters, (counters.get(letters) ?? 0) + 1);
    return `-${letters}${counters.get(letters)}`;
  };
  const componentTags = new Map(system.components.flatMap(({ id, kind }) => (CLASS_LETTERS[kind] ? [[id, nextTag(CLASS_LETTERS[kind]!)] as const] : [])));
  const protectionTags = new Map<string, string>();
  for (const { protection } of system.connections) {
    if (protection === 'equipment' || protectionTags.has(protection.code)) continue;
    protectionTags.set(protection.code, [nextTag('FC'), ...(protection.rcdMaxMa === undefined ? [] : [nextTag('FB')])].join(' '));
  }
  const cableTags = new Map(system.connections.map(({ id }) => [id, nextTag('WD')]));
  const { mainSwitch } = link('battery', 'bus')!;
  const mainSwitchTag = nextTag('QB');
  const mainSwitchRating = mainSwitch!.minCurrentA === undefined ? undefined : `≥ ${number(mainSwitch!.minCurrentA)} A`;
  const bankComponent = byId.get('battery')!;
  const branchCode = bankComponent.branchFuse && `F4.1–${bankComponent.branchFuse.count}`;
  const branchTag = bankComponent.branchFuse && Array.from({ length: bankComponent.branchFuse.count }, () => nextTag('FC'));

  const componentName = ({ kind, name, id, specs }: SystemComponent) => {
    if (name) return name;
    const index = /^(?:pv|controller)\.(\d+)$/.exec(id)?.[1];
    if (kind === 'dc-panel' || kind === 'dc-bus') return `${t.components[kind]} ${specs?.voltageV} V`;
    if (kind === 'ac-panel') return `${t.components[kind]} ${t.ac}`;
    return index ? `${t.components[kind]} ${index}` : t.components[kind];
  };
  const componentSpecs = ({ kind, specs = {}, stringFuseA, branchFuse }: SystemComponent): string[] => {
    switch (kind) {
      case 'pv-array': return [
        `${specs.series}S${specs.parallel}P${specs.unitPowerWp ? ` × ${number(specs.unitPowerWp)} Wp` : ''}`,
        ...(stringFuseA ? [`${t.symbols.fuse} ${number(stringFuseA)} A/S`] : []),
      ];
      case 'battery-bank': return [
        `${specs.voltageV} V`,
        `${specs.series}S${specs.parallel}P × ${number(specs.unitCapacityAh!)} Ah`,
        ...(branchFuse ? [`${branchCode} · ${branchFuse.ratingA ? `${number(branchFuse.ratingA)} A` : t.undefinedShort}`] : []),
      ];
      case 'inverter': return [`${number(specs.powerW!)} W`, `${specs.outputVoltageV} V`];
      case 'shore-inlet': return [`${specs.voltageV} V, ${number(specs.currentA!)} A`];
      case 'vehicle-battery': return [`${specs.voltageV} V`];
      case 'pv-controller': case 'dc-dc-charger': case 'ac-charger': return [`${number(specs.currentA!)} A`];
      default: return [];
    }
  };

  // Largura necessária e escolha da folha
  const dcCircuits = ofKind('dc-load');
  const acCircuits = ofKind('ac-load');
  const pvArrays = ofKind('pv-array');
  const inverter = byId.get('inverter');
  const shore = byId.get('shore');
  const charger = byId.get('ac-charger');
  const dcWidth = dcCircuits.length > 0 ? Math.max(COLUMN, dcCircuits.length * CIRCUIT) : 0;
  const acWidth = inverter || acCircuits.length > 0 ? Math.max(COLUMN, acCircuits.length * CIRCUIT) : 0;
  const sources = ['battery', ...pvArrays.map(({ id }) => id), ...(byId.has('dc-dc') ? ['vehicle-battery'] : []), ...(charger ? ['ac-charger'] : [])];
  const acCenter = dcWidth + acWidth / 2;
  const shoreOffset = shore ? Math.max(COLUMN * sources.length + 40, acCenter + COLUMN) : 0;
  const drawingWidth = Math.max(dcWidth + acWidth, 40 + COLUMN * sources.length, shore ? shoreOffset + 110 : 0);
  const format = FORMATS.find(([, width]) => width * UNITS_PER_MM - FRAME.left - FRAME.right >= drawingWidth + 16);
  if (!format) throw new RangeError('Há circuitos demais para um único diagrama.');
  const width = format[1] * UNITS_PER_MM;
  const height = format[2] * UNITS_PER_MM;
  const frameRight = width - FRAME.right;
  const frameBottom = height - FRAME.bottom;
  const blockTop = frameBottom - TITLE_BLOCK.height;

  const maxDrop = number(system.assumptions.maxDropPercent);
  const { status: acStatus, activeConductors, inverterNeutralBond, transferSwitchesAllPoles } = system.acArchitecture;

  const newSheet = (heading: string) => {
    const pen = createPen();
    pen.box(FRAME.left, FRAME.top, frameRight - FRAME.left, frameBottom - FRAME.top, 'thick');
    pen.text(FRAME.left + 14, FRAME.top + 20, heading, 14, true);
    pen.text(frameRight - 14, FRAME.top + 19, t.warning, 10, true, 'right');
    return pen;
  };

  const titleBlock = (pen: Pen, documentName: string, index: number, count: number) => {
    const left = frameRight - TITLE_BLOCK.width;
    const half = TITLE_BLOCK.height / 2;
    const [year, month, day] = meta.date.split('-');
    const rows = [
      [[270, t.block.project, meta.projectName], [230, t.block.document, documentName], [220, t.block.status, acStatus === 'undefined' ? t.block.incomplete : t.block.preliminary]],
      [[300, t.block.author, t.author], [220, t.block.reviewer, meta.responsible ?? t.block.noReviewer], [90, t.block.date, lang === 'pt' ? `${day}/${month}/${year}` : meta.date], [50, t.block.revision, meta.revision ?? '0'], [60, t.block.sheet, `${index}/${count}`]],
    ] as const;
    rows.forEach((cells, row) => {
      let x: number = left;
      for (const [cellWidth, caption, value] of cells) {
        pen.box(x, blockTop + row * half, cellWidth, half, 'thin');
        pen.text(x + 6, blockTop + row * half + 13, caption, 9);
        if (value) pen.text(x + 6, blockTop + row * half + 31, wrap(value, cellWidth - 12, 12, 1)[0], 12, row === 0);
        x += cellWidth;
      }
    });
    pen.box(left, blockTop, TITLE_BLOCK.width, TITLE_BLOCK.height);
  };

  // Folha 1: diagrama
  const pen = newSheet(t.documentTitle);
  const origin = FRAME.left + (frameRight - FRAME.left - drawingWidth) / 2;
  const shiftY = Math.max(0, (blockTop - 700) / 2);
  const y = Object.fromEntries(Object.entries(Y).map(([key, value]) => [key, value + shiftY])) as typeof Y;

  const label = (component: SystemComponent, x: number, centerY: number, side: 'left' | 'right' = 'right') => {
    const [first, ...others] = componentSpecs(component);
    const tag = componentTags.get(component.id)!;
    const joined = first ? `${tag} · ${first}` : tag;
    // A coluna vizinha começa logo depois: sem espaço, a identificação ganha linha própria.
    const specs = first && textWidth(joined, 10) > COLUMN - 46 ? [tag, first, ...others] : [joined, ...others];
    const top = centerY - (specs.length * 12) / 2 + 3;
    const [textX, align] = side === 'right' ? [x + 24, 'left' as const] : [x - 24, 'right' as const];
    pen.text(textX, top, componentName(component), 10.5, true, align);
    specs.forEach((line, index) => pen.text(textX, top + 12 * (index + 1), line, 10, false, align));
  };

  /** Trecho vertical com a proteção em `protectionY` e os dados do cabo ao lado. */
  const run = (connection: SystemConnection, x: number, from: number, to: number, protectionY: number) => {
    const { protection, sizing, lengthM } = connection;
    if (protection === 'equipment') {
      pen.path([[x, from], [x, to]]);
      return;
    }
    pen.path([[x, from], [x, protectionY - 14]]);
    pen.path([[x, protectionY + 14], [x, to]]);
    if (protection.device === 'dc-fuse') drawFuse(pen, x, protectionY);
    else drawBreaker(pen, x, protectionY, protection.rcdMaxMa !== undefined);
    const resolved = sizing.status !== 'unresolved';
    const lines = [
      `${protection.code} · ${resolved ? `${number(sizing.protectionA)} A` : t.undefinedShort}`,
      resolved ? `${number(sizing.sectionMm2)} mm²${lengthM === undefined ? '' : ` · ${number(lengthM)} m`}` : t.cableUndefined,
      ...(protection.rcdMaxMa === undefined ? [] : [`${t.rcd} ≤ ${protection.rcdMaxMa} mA`]),
      ...(protection.poles ? [`${protection.poles}P · ${t.dc} ≥ ${number(protection.minVoltageV!)} V`] : []),
    ];
    const top = protectionY - (lines.length * 12) / 2 + 10;
    lines.forEach((line, index) => pen.text(x + 13, top + index * 12, line, 10, index === 0));
  };
  const acConductors = activeConductors === 'line-neutral' ? 'L+N+PE' : activeConductors === 'line-line' ? '2L+PE' : '2+PE';
  const conductors = (connection: SystemConnection) => (connection.circuit === 'ac' ? acConductors : '2');

  const sourceX = (index: number) => origin + 40 + COLUMN * index;
  const shoreX = origin + shoreOffset;
  const columnOf = new Map(sources.map((id, index) => [id, id === 'ac-charger' ? shoreX - COLUMN : sourceX(index)]));

  const batteryX = columnOf.get('battery')!;
  pen.path([[batteryX, y.source + 11], [batteryX, y.source + 18]]);
  drawBattery(pen, batteryX, y.source);
  label(byId.get('battery')!, batteryX, y.source);
  run(link('battery', 'bus')!, batteryX, y.source + 18, y.converter - 14, y.sourceProtection);
  drawSwitch(pen, batteryX, y.converter);
  pen.path([[batteryX, y.converter + 14], [batteryX, y.bus]]);
  [`${mainSwitch!.code} · ${mainSwitchRating ?? t.undefinedShort}`, t.symbols.mainSwitch, mainSwitchTag]
    .forEach((line, index) => pen.text(batteryX + 13, y.converter - 8 + index * 12, line, 10, index === 0));
  drawConductors(pen, batteryX, y.sourceProtection + 30, '2');

  const converterColumn = (sourceId: string, converterId: string, drawSource: typeof drawPv) => {
    const x = columnOf.get(sourceId)!;
    const input = link(sourceId, converterId)!;
    drawSource(pen, x, y.source);
    label(byId.get(sourceId)!, x, y.source);
    run(input, x, y.source + 18, y.converter - 18, y.sourceProtection);
    drawConductors(pen, x, y.sourceProtection + 27, conductors(input));
    drawConverter(pen, x, y.converter, 'dc', 'dc');
    label(byId.get(converterId)!, x, y.converter);
    run(link(converterId, 'bus')!, x, y.converter + 18, y.bus, y.outputProtection);
    drawConductors(pen, x, y.outputProtection + 26, '2');
  };
  for (const { id } of pvArrays) converterColumn(id, id.replace('pv', 'controller'), drawPv);
  if (byId.has('dc-dc')) converterColumn('vehicle-battery', 'dc-dc', drawBattery);

  // Alinha o quadro à coluna mais próxima quando os dois pontos quase coincidem no barramento.
  const dcMiddle = origin + dcWidth / 2;
  const dcCenter = [...columnOf.values()].find((x) => Math.abs(x - dcMiddle) < 20) ?? dcMiddle;
  const acX = origin + acCenter;
  const busPoints = [...sources.map((id) => columnOf.get(id)!), ...(dcWidth ? [dcCenter] : []), ...(inverter ? [acX] : [])];
  const busEnd = Math.max(...busPoints) + 16;
  pen.path([[Math.min(...busPoints) - 16, y.bus], [busEnd, y.bus]], 'thick');
  for (const x of new Set(busPoints)) dot(pen, x, y.bus);
  pen.text(busEnd + 8, y.bus + 4, componentName(byId.get('bus')!), 10.5, true);
  pen.text(busEnd + 8, y.bus + 16, componentTags.get('bus')!, 10);

  const panel = (id: string, circuits: SystemComponent[], center: number, panelY: number, protectionY: number, loadY: number) => {
    const first = center - ((circuits.length - 1) * CIRCUIT) / 2;
    const half = Math.max(74, ((circuits.length - 1) * CIRCUIT) / 2 + 16);
    pen.path([[center - half, panelY], [center + half, panelY]], 'thick');
    dot(pen, center, panelY);
    pen.text(center - half, panelY - 7, componentName(byId.get(id)!), 10.5, true);
    pen.text(center + half, panelY - 7, componentTags.get(id)!, 10, false, 'right');
    circuits.forEach((circuit, index) => {
      const x = first + index * CIRCUIT;
      const connection = link(id, circuit.id)!;
      dot(pen, x, panelY);
      run(connection, x, panelY, loadY - 18, protectionY);
      drawConductors(pen, x, loadY - 26, conductors(connection));
      drawLoad(pen, x, loadY);
      const lines = wrap(circuit.name ?? '', CIRCUIT - 8, 10, 2);
      lines.forEach((line, row) => pen.text(x, loadY + 13 + row * 12, line, 10, true, 'center'));
      pen.text(x, loadY + 13 + lines.length * 12, connection.currentA === undefined ? t.undefined : `${number(connection.currentA)} A`, 10, false, 'center');
    });
  };

  if (dcWidth) {
    run(link('bus', 'dc-panel')!, dcCenter, y.bus, y.dcPanel, y.feeder);
    drawConductors(pen, dcCenter, y.feeder + 25, '2');
    panel('dc-panel', dcCircuits, dcCenter, y.dcPanel, y.dcProtection, y.dcLoad);
  }
  if (inverter) {
    run(link('bus', 'inverter')!, acX, y.bus, y.inverter - 18, y.feeder);
    drawConductors(pen, acX, y.feeder + 25, '2');
    drawConverter(pen, acX, y.inverter, 'dc', 'ac');
    label(inverter, acX, y.inverter);
  }
  const transfer = byId.get('transfer');
  if (transfer) {
    pen.path([[acX, y.inverter + 18], [acX, y.transfer - 18]]);
    drawTransfer(pen, acX, y.transfer);
    label(transfer, acX, y.transfer, 'left');
    pen.path([[acX, y.transfer + 18], [acX, y.acPanel]]);
  } else if (inverter && acCircuits.length > 0) {
    pen.path([[acX, y.inverter + 18], [acX, y.acPanel]]);
  }
  if (acCircuits.length > 0) panel('ac-panel', acCircuits, acX, y.acPanel, y.acProtection, y.acLoad);

  if (shore) {
    const shoreRun = system.connections.find(({ from }) => from === 'shore');
    const branchY = y.converter - 26;
    drawInlet(pen, shoreX, y.source);
    label(shore, shoreX, y.source);
    if (shoreRun) {
      const feedsPanel = acCircuits.length > 0;
      const inputY = transfer ? y.transfer - 8 : y.transfer;
      run(shoreRun, shoreX, y.source + 18, feedsPanel ? inputY : branchY, y.sourceProtection);
      if (feedsPanel) {
        pen.path(transfer ? [[shoreX, inputY], [acX + 18, inputY]] : [[shoreX, inputY], [acX, inputY], [acX, y.acPanel]]);
        drawConductors(pen, shoreX, y.outputProtection, acConductors);
      }
      if (charger) {
        const x = columnOf.get('ac-charger')!;
        pen.path([[shoreX, branchY], [x, branchY], [x, y.converter - 18]]);
        if (feedsPanel) dot(pen, shoreX, branchY);
        drawConverter(pen, x, y.converter, 'ac', 'dc');
        label(charger, x, y.converter);
        run(link('ac-charger', 'bus')!, x, y.converter + 18, y.bus, y.outputProtection);
        drawConductors(pen, x, y.outputProtection + 26, '2');
      }
    }
  }

  // Folha 2: condutores ativos, proteção, neutro-terra, transferência e equipotencialização
  const earth = newSheet(t.earthingTitle);
  {
    const left = FRAME.left + 14 + (frameRight - FRAME.left - 28 - 1040) / 2;
    const at = (x: number) => left + x;
    const shift = Math.max(0, (blockTop - 716) / 2);
    const [gap, shoreY, outputY, inverterY, peY] = [26, 190 + shift, 255 + shift, 320 + shift, 450 + shift];
    const live = activeConductors === 'line-neutral' ? ['L', 'N'] : activeConductors === 'line-line' ? ['L1', 'L2'] : ['1', '2'];
    const transfer = byId.has('transfer');
    const feedsPanel = acCircuits.length > 0;
    const unit = (id: string, x: number, top: number) => {
      earth.box(at(x), top - 24, 130, 88);
      earth.text(at(x + 8), top + 18, componentName(byId.get(id)!), 10.5, true);
      earth.text(at(x + 8), top + 31, componentTags.get(id)!, 10);
    };
    const terminals = (x: number, top: number, align: 'left' | 'right') => {
      [...live, 'PE'].forEach((name, index) => earth.text(at(x), top + index * gap + 3.5, name, 10, false, align));
    };
    /** Os dois ativos, da saída da fonte à entrada do quadro, sem se cruzarem. */
    const toPanel = (from: number, top: number) => {
      const turns = top < outputY ? [530, 515] : [515, 530];
      live.forEach((_, index) => earth.path([
        [at(from), top + index * gap], [at(turns[index]), top + index * gap], [at(turns[index]), outputY + index * gap], [at(650), outputY + index * gap],
      ]));
    };
    const toPe = (x: number, from: number, dashed = false) => {
      earth.path([[at(x), from], [at(x), peY]], 'normal', { dashed });
      dot(earth, at(x), peY);
    };

    if (shore) {
      unit('shore', 0, shoreY);
      terminals(124, shoreY, 'right');
      earth.path([[at(130), shoreY + 2 * gap], [at(150), shoreY + 2 * gap], [at(150), peY]]);
      dot(earth, at(150), peY);
      for (const row of [shoreY, shoreY + gap]) earth.path([[at(130), row], [at(230), row]]);
      drawTwoPoleDevice(earth, at(230), shoreY, gap);
      earth.text(at(230), shoreY - 24, `D3 · ${t.rcd} ≤ 30 mA`, 10, true);
      const lineEnd = feedsPanel ? (transfer ? 470 : 0) : 352;
      if (lineEnd) live.forEach((_, index) => earth.path([[at(300), shoreY + index * gap], [at(feedsPanel ? lineEnd : 340 + index * 12), shoreY + index * gap]]));
      else toPanel(300, shoreY);
      if (charger) {
        earth.box(at(400), 88 + shift, 130, 56);
        earth.text(at(424), 113 + shift, componentName(charger), 10.5, true);
        earth.text(at(424), 126 + shift, componentTags.get('ac-charger')!, 10);
        live.forEach((_, index) => {
          const tap = at(340 + index * 12);
          earth.path([[tap, shoreY + index * gap], [tap, 102 + shift + index * 14], [at(400), 102 + shift + index * 14]]);
          if (feedsPanel) dot(earth, tap, shoreY + index * gap);
        });
        earth.path([[at(530), 130 + shift], [at(600), 130 + shift], [at(600), peY]]);
        earth.text(at(524), 133.5 + shift, 'PE', 10, false, 'right');
        dot(earth, at(600), peY);
      }
    }
    if (inverter) {
      unit('inverter', 0, inverterY);
      terminals(124, inverterY, 'right');
      earth.path([[at(130), inverterY + 2 * gap], [at(165), inverterY + 2 * gap], [at(165), peY]]);
      dot(earth, at(165), peY);
      if (transfer) for (const row of [inverterY, inverterY + gap]) earth.path([[at(130), row], [at(470), row]]);
      else toPanel(130, inverterY);
      const bondX = 210;
      const neutralY = inverterY + gap;
      if (activeConductors === 'line-neutral' && inverterNeutralBond) {
        if (inverterNeutralBond !== 'absent') {
          dot(earth, at(bondX), neutralY);
          if (inverterNeutralBond === 'permanent') toPe(bondX, neutralY);
          else {
            earth.path([[at(bondX), neutralY], [at(bondX), neutralY + 34]]);
            earth.path([[at(bondX - 10), neutralY + 38], [at(bondX), neutralY + 58]]);
            toPe(bondX, neutralY + 58);
          }
        }
        earth.text(at(bondX + 10), neutralY + 52, t.earthing.bond[inverterNeutralBond], 10);
      } else {
        toPe(bondX, neutralY, true);
        earth.text(at(bondX + 10), neutralY + 52, activeConductors === 'line-line' ? t.earthing.referenceUndefined : t.earthing.bondUndefined, 10);
      }
    }
    if (transfer) {
      earth.box(at(470), shoreY - 18, 100, inverterY - shoreY + gap + 36);
      live.forEach((_, index) => {
        const [input, output, alternative] = [shoreY, outputY, inverterY].map((row) => row + index * gap);
        const dashed = index === 1 && transferSwitchesAllPoles === undefined;
        const joined = index === 1 && transferSwitchesAllPoles === false;
        earth.path([[at(470), input], [at(495), input]]);
        earth.path([[at(470), alternative], [at(495), alternative]]);
        earth.path([[at(495), input], [at(540), output]], 'normal', { dashed });
        if (joined) earth.path([[at(495), alternative], [at(540), output]]);
        earth.path([[at(540), output], [at(650), output]]);
        for (const [x, row] of [[495, input], [495, alternative], [540, output]]) dot(earth, at(x), row);
      });
      earth.text(at(470), inverterY + gap + 32, `${componentTags.get('transfer')} · ${componentName(byId.get('transfer')!)}`, 10.5, true);
      if (transferSwitchesAllPoles === undefined) earth.text(at(470), inverterY + gap + 45, t.earthing.polesUndefined, 10);
    }
    if (feedsPanel) {
      earth.box(at(650), outputY - 24, 110, 88);
      earth.text(at(660), outputY + 18, componentName(byId.get('ac-panel')!), 10.5, true);
      earth.text(at(660), outputY + 31, componentTags.get('ac-panel')!, 10);
      toPe(705, outputY + 64);
      for (const row of [outputY, outputY + gap]) {
        earth.path([[at(760), row], [at(800), row]]);
        earth.path([[at(870), row], [at(910), row]]);
      }
      drawTwoPoleDevice(earth, at(800), outputY, gap);
      earth.text(at(790), outputY - 24, `D2${acCircuits.length > 1 ? `.1–${acCircuits.length}` : '.1'} · ${t.rcd} ≤ 30 mA`, 10, true);
      earth.path([[at(760), outputY + 2 * gap], [at(910), outputY + 2 * gap]]);
      earth.box(at(910), outputY - 24, 120, 88);
      earth.text(at(948), outputY + 24, t.earthing.loads, 10.5, true);
      terminals(916, outputY, 'left');
    } else if (inverter) {
      earth.box(at(650), outputY - 24, 220, 88, 'thin');
      earth.text(at(662), outputY + 18, t.earthing.noCircuits, 10.5, true);
    }

    earth.path([[at(0), peY], [at(1040), peY]], 'thick');
    earth.text(at(1040), peY - 8, `-WE1 · ${t.earthing.busbar}`, 10.5, true, 'right');
    const bonded: Array<[string, boolean]> = [
      [t.earthing.negative, true], [t.earthing.chassis, false], [t.earthing.enclosures, false], [t.earthing.masses, false],
      ...(pvArrays.length ? [[t.earthing.frames, false] as [string, boolean]] : []),
    ];
    const cell = 1040 / bonded.length;
    bonded.forEach(([name, dashed], index) => {
      const x = cell * (index + 0.5);
      earth.path([[at(x), peY], [at(x), peY + 40]], 'normal', { dashed });
      dot(earth, at(x), peY);
      earth.box(at(x - 90), peY + 40, 180, 30);
      earth.text(at(x), peY + 59, name, 10.5, true, 'center');
      if (index !== 1) return;
      earth.path([[at(x), peY + 70], [at(x), peY + 80]]);
      earth.path([[at(x - 14), peY + 80], [at(x + 14), peY + 80]]);
      for (const offset of [-14, 0, 14]) earth.path([[at(x + offset), peY + 80], [at(x + offset - 7), peY + 90]], 'thin');
    });
    const remarks = [
      acStatus === 'undefined' ? t.earthing.incomplete : acStatus === 'informed' ? t.earthing.informed : t.earthing.noAc,
      t.earthing.dashed,
      ...(shore ? [t.earthing.shoreBond] : []),
      ...(inverterNeutralBond === 'automatic-relay' && transfer ? [t.earthing.relay] : []),
      ...system.issues.filter(({ target }) => target === 'ac').map(({ code }) => t.issues[code]),
    ];
    remarks.forEach((line, index) => earth.text(at(0), peY + 118 + index * 15, line, 10.5, index === 0));
  }

  // Folhas seguintes: tabela de circuitos e legenda
  const rows = system.connections.map((connection) => {
    const { id, sizing, protection, currentA, lengthM, voltageV, groupedCircuits } = connection;
    const resolved = sizing.status !== 'unresolved';
    const device = protection === 'equipment' ? undefined : protection;
    return [
      codeOf(connection),
      [device && protectionTags.get(device.code), cableTags.get(id)].filter(Boolean).join(' '),
      `${componentName(byId.get(connection.from)!)} → ${componentName(byId.get(connection.to)!)}`,
      `${number(voltageV)} V`,
      currentA === undefined ? '—' : `${number(currentA)} A`,
      device ? `${resolved ? `${number(sizing.protectionA)} A` : t.undefined}, ${t.devices[device.device]}` : '—',
      resolved ? `${number(sizing.sectionMm2)} mm²` : t.undefined,
      lengthM === undefined ? '—' : `${number(lengthM)} m`,
      groupedCircuits === undefined ? '—' : String(groupedCircuits),
      sizing.status === 'calculated' ? `${number(sizing.dropPercent)}%` : sizing.status === 'manufacturer' ? t.manual : '—',
      [
        ...(sizing.status === 'unresolved' ? [t.reasons[sizing.reason]] : sizing.status === 'manufacturer' ? [t.manufacturer] : []),
        ...(device?.rcdMaxMa === undefined ? [] : [`${t.rcd} ≤ ${device.rcdMaxMa} mA`]),
        ...(device?.poles ? [t.remarks.poles(number(device.minVoltageV!))] : []),
        ...(resolved && device?.minInterruptingA ? [t.remarks.interrupting(number(device.minInterruptingA / 1000))] : []),
      ].join('; '),
    ];
  });
  rows.splice(1, 0, [
    mainSwitch!.code, mainSwitchTag, t.mainSwitch.run, rows[0][3], rows[0][4], `${mainSwitchRating ?? t.undefined}, ${t.mainSwitch.device}`,
    '—', '—', '—', '—', t.mainSwitch.note,
  ]);
  if (branchCode) {
    const { ratingA, count } = bankComponent.branchFuse!;
    rows.splice(1, 0, [
      branchCode, count > 2 ? `${branchTag![0]}…${branchTag!.at(-1)}` : branchTag!.join(' '), t.branch.name, `${bankComponent.specs!.voltageV} V`, '—',
      `${ratingA ? `${number(ratingA)} A` : t.undefined}, ${t.devices['dc-fuse']}`, '—', '—', '—', '—', t.branch.note,
    ]);
  }
  const tableLeft = FRAME.left + 14;
  const tableWidth = frameRight - 14 - tableLeft;
  const shares = [0.052, 0.098, 0.215, 0.05, 0.06, 0.145, 0.065, 0.065, 0.05, 0.055, 0.145];
  const tableTop = FRAME.top + 40;
  const rowHeight = 24;
  const legendHeight = 176;
  const capacity = Math.floor((blockTop - legendHeight - tableTop) / rowHeight) - 1;
  const chunks = Array.from({ length: Math.ceil(rows.length / capacity) }, (_, index) => rows.slice(index * capacity, (index + 1) * capacity));
  const tables = chunks.map((chunk, chunkIndex) => {
    const sheet = newSheet(chunkIndex ? `${t.tableTitle} (${t.continued})` : t.tableTitle);
    [t.columns as readonly string[], ...chunk].forEach((cells, row) => {
      let x = tableLeft;
      cells.forEach((cell, column) => {
        const cellWidth = shares[column] * tableWidth;
        const top = tableTop + row * rowHeight;
        sheet.box(x, top, cellWidth, rowHeight, 'thin');
        const lines = cell ? wrap(cell, cellWidth - 6, 9, 2) : [];
        lines.forEach((line, index) => sheet.text(x + 4, top + (lines.length === 1 ? 15.5 : 10.5 + index * 10), line, 9, row === 0 || column === 0));
        x += cellWidth;
      });
    });
    return sheet;
  });

  const last = tables[tables.length - 1];
  const legendTop = blockTop - legendHeight + 18;
  last.text(tableLeft, legendTop, t.legend, 12, true);
  const symbols: Array<[string, (x: number, y: number) => void]> = [
    [t.symbols.fuse, (x, cy) => drawFuse(last, x, cy)],
    [t.symbols.breaker, (x, cy) => drawBreaker(last, x, cy)],
    [t.symbols.rcd, (x, cy) => drawBreaker(last, x, cy, true)],
    [t.symbols.battery, (x, cy) => drawBattery(last, x, cy)],
    [t.symbols.pv, (x, cy) => drawPv(last, x, cy)],
    [t.symbols.dcdc, (x, cy) => drawConverter(last, x, cy, 'dc', 'dc')],
    [t.symbols.inverter, (x, cy) => drawConverter(last, x, cy, 'dc', 'ac')],
    [t.symbols.rectifier, (x, cy) => drawConverter(last, x, cy, 'ac', 'dc')],
    [t.symbols.transfer, (x, cy) => drawTransfer(last, x, cy)],
    [t.symbols.mainSwitch, (x, cy) => drawSwitch(last, x, cy)],
    [t.symbols.inlet, (x, cy) => drawInlet(last, x, cy)],
    [t.symbols.load, (x, cy) => drawLoad(last, x, cy + 9)],
    [t.symbols.conductors, (x, cy) => { last.path([[x, cy - 14], [x, cy + 14]]); drawConductors(last, x, cy, '2'); }],
  ];
  const legendColumn = 128;
  symbols.forEach(([name, draw], index) => {
    const x = tableLeft + 22 + Math.floor(index / 3) * legendColumn;
    const cy = legendTop + 28 + (index % 3) * 46;
    draw(x, cy);
    wrap(name, legendColumn - 52, 10, 2).forEach((line, row, lines) => last.text(x + 26, cy + 4 - (lines.length - 1) * 6 + row * 12, line, 10));
  });
  const codesLeft = tableLeft + 5 * legendColumn + 8;
  last.text(codesLeft, legendTop, t.codes, 12, true);
  t.codeNotes.flatMap((note) => wrap(note, frameRight - 14 - codesLeft, 9, 2))
    .forEach((line, index) => last.text(codesLeft, legendTop + 17 + index * 13, line, 9));

  // Últimas folhas: aviso, dados do usuário, premissas, normas, pendências e verificações, em três colunas
  const openRuns = system.connections.filter(({ sizing }) => sizing.status === 'unresolved').map((connection) => (
    connection.protection === 'equipment'
      ? `${componentName(byId.get(connection.from)!)} → ${componentName(byId.get(connection.to)!)}`
      : connection.protection.code
  ));
  const pending = [
    ...(openRuns.length ? [`${t.openRuns}: ${[...new Set(openRuns)].join(', ')}.`] : []),
    ...new Set(system.issues.map(({ code }) => t.issues[code])),
  ];
  const userData = system.components.flatMap((component): string[] => {
    const { kind, specs = {}, name } = component;
    const amount = (value: number | undefined, unit: string) => (value === undefined ? t.data.missing : `${number(value, 2)}\u00a0${unit}`);
    const title = componentName(component);
    switch (kind) {
      case 'battery-bank': return [
        `${t.data.battery}: ${specs.voltageV} V, ${specs.series}S${specs.parallel}P × ${amount(specs.unitCapacityAh, 'Ah')}; ${t.data.shortCircuit}: ${amount(specs.shortCircuitCurrentA, 'A')}; ${t.data.mainFuse}: ${specs.mainFuse ? `${specs.mainFuse.type ? `${specs.mainFuse.type}, ` : ''}${amount(specs.mainFuse.ratedVoltageV, 'V')}, ${t.data.interrupting} ${amount(specs.mainFuse.interruptingCapacityA, 'A')}` : t.data.missing}.`,
      ];
      case 'pv-array': return [
        `${title}: ${specs.series}S${specs.parallel}P × ${amount(specs.unitPowerWp, 'Wp')}; Voc ${amount(specs.vocV, 'V')}, Vmp ${amount(specs.vmpV, 'V')}, Isc ${amount(specs.iscA, 'A')}, Imp ${amount(specs.impA, 'A')}; ${t.data.stringFuse}: ${amount(specs.maxSeriesFuseA, 'A')}; ${t.data.minimum}: ${amount(specs.minTemperatureC, '°C')}.`,
      ];
      case 'pv-controller': return [`${title}: ${amount(specs.currentA, 'A')}; ${t.data.max}: ${amount(specs.maxPvVoltageV, 'V')}, ${amount(specs.maxPvShortCircuitCurrentA, 'A')}.`];
      case 'dc-dc-charger': return [`${title}: ${t.data.input} ${amount(specs.inputCurrentA, 'A')}, ${t.data.output} ${amount(specs.currentA, 'A')}.`];
      case 'inverter': return [`${title}: ${amount(specs.powerW, 'W')}, ${specs.outputVoltageV} V, ${t.data.efficiency} ${number(specs.efficiency! * 100)}%.`];
      case 'shore-inlet': return [`${title}: ${specs.voltageV} V, ${amount(specs.currentA, 'A')}.`];
      case 'ac-charger': return [`${title}: ${amount(specs.currentA, 'A')}.`];
      case 'dc-load': case 'ac-load': return [`${name}: ${amount(specs.powerW, 'W')}.`];
      default: return [];
    }
  });
  if (acStatus !== 'not-applicable') {
    const facts = [
      activeConductors && t.data.conductors[activeConductors], inverterNeutralBond && t.earthing.bond[inverterNeutralBond],
      transferSwitchesAllPoles !== undefined && t.data.poles[transferSwitchesAllPoles ? 'true' : 'false'],
    ].filter(Boolean);
    userData.push(`${t.data.from}: ${facts.length ? facts.join('; ') : t.data.missing}.`);
  }
  const sections: Array<[string, readonly string[]]> = [
    [t.sections.notice, t.notice], [t.sections.pending, pending.length ? pending : [t.noPending]],
    [t.sections.verifications, system.verifications.map((code) => t.verifications[code])],
    [t.sections.data, userData], [t.sections.assumptions, t.assumptions(system.assumptions.ambientC, maxDrop, system.assumptions.manufacturerAmpacity)],
    [t.sections.standards, t.standards],
  ];
  const notesColumns = 3;
  const notesGap = 26;
  const notesWidth = (tableWidth - notesGap * (notesColumns - 1)) / notesColumns;
  const notesBottom = blockTop - 14;
  const notes = [newSheet(t.notesTitle)];
  let column = 0;
  let cursor = FRAME.top + 48;
  const reserve = (space: number) => {
    if (cursor + space <= notesBottom) return;
    column += 1;
    cursor = FRAME.top + 48;
    if (column < notesColumns) return;
    column = 0;
    notes.push(newSheet(`${t.notesTitle} (${t.continued})`));
  };
  for (const [heading, items] of sections) {
    reserve(56);
    const write = (text: string, size: number, bold: boolean) => notes.at(-1)!.text(tableLeft + column * (notesWidth + notesGap), cursor, text, size, bold);
    write(heading, 12, true);
    cursor += 17;
    for (const item of items) {
      const lines = wrap(item, notesWidth, 9.5, 12);
      reserve(lines.length * 12);
      lines.forEach((line) => { write(line, 9.5, item === t.notice[0]); cursor += 12; });
      cursor += 4;
    }
    cursor += 14;
  }

  const pens = [pen, earth, ...tables, ...notes];
  const names = [t.documentTitle, t.earthingTitle, ...tables.map(() => t.tableTitle), ...notes.map(() => t.notesTitle)];
  const basis = t.basis(system.assumptions.ambientC, maxDrop, 2, 3 + tables.length);
  return pens.map((sheet, index) => {
    titleBlock(sheet, names[index], index + 1, pens.length);
    basis.forEach((line, row) => sheet.text(FRAME.left + 12, blockTop + 22 + row * 15, line, 9));
    return {
      format: format[0], width, height, title: `${names[index]} — ${meta.projectName}`, description: t.notice.join(' '), shapes: sheet.shapes,
    };
  });
}

const STROKE = { thin: 0.8, normal: 1.4, thick: 3 } as const;
const ANCHOR = { left: 'start', center: 'middle', right: 'end' } as const;
export const escapeXml = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const round = (value: number) => Number(value.toFixed(2));

export function sheetToSvg(sheet: DiagramSheet): string {
  const body = sheet.shapes.map((shape) => {
    if (shape.type === 'text') {
      return `<text x="${round(shape.x)}" y="${round(shape.y)}" font-size="${shape.size}"${shape.bold ? ' font-weight="700"' : ''}${shape.align === 'left' ? '' : ` text-anchor="${ANCHOR[shape.align]}"`}>${escapeXml(shape.text)}</text>`;
    }
    const d = shape.points.map(([x, y], index) => `${index ? 'L' : 'M'}${round(x)} ${round(y)}`).join('');
    return `<path d="${d}" stroke-width="${STROKE[shape.weight]}"${shape.dashed ? ' stroke-dasharray="3 2"' : ''}${shape.filled ? ' fill="#111"' : ''}/>`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sheet.width} ${sheet.height}" role="img" font-family="Manrope, Arial, sans-serif">`,
    `<title>${escapeXml(sheet.title)}</title>`,
    `<desc>${escapeXml(sheet.description)}</desc>`,
    `<rect width="${sheet.width}" height="${sheet.height}" fill="#fff"/>`,
    '<g fill="none" stroke="#111" stroke-linejoin="round">',
    ...body.filter((element) => element.startsWith('<path')),
    '</g>',
    '<g fill="#111">',
    ...body.filter((element) => element.startsWith('<text')),
    '</g>',
    '</svg>',
    '',
  ].join('\n');
}

/** Retângulo aproximado ocupado por um texto, usado para conferir sobreposições. */
export function textBounds({ x, y, text, size, align }: Extract<SheetShape, { type: 'text' }>) {
  const width = textWidth(text, size);
  const left = align === 'left' ? x : align === 'center' ? x - width / 2 : x - width;
  return { left, right: left + width, top: y - size * 0.75, bottom: y + size * 0.2 };
}
