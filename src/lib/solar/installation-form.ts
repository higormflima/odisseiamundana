// Etapa "Instalação" do planejador: lista de campos e conversão das respostas para o modelo elétrico do diagrama.
// Nenhum valor é presumido: o que é opcional e fica em branco aparece como "a definir" no diagrama.

import type { Lang } from '../../i18n/config.ts';
import type { ElectricalLoad } from './calculations.ts';
import { loadRunningPowerW } from './installation.ts';
import type { AmbientC, CircuitInput, InstallationInput, InverterNeutralBond } from './installation.ts';

type Text = readonly [pt: string, en: string];
/** Situação do projeto que faz o campo aparecer. */
export type FieldCondition = 'dc' | 'parallel' | 'solar' | 'inverter' | 'ac' | 'dcdc' | 'shore' | 'shore-only' | 'charger' | 'transfer';

export interface InstallationField {
  key: string;
  label: Text;
  unit?: string;
  required?: boolean;
  when?: FieldCondition;
  /** Número por padrão. */
  kind?: 'text' | 'toggle' | 'select';
  options?: ReadonlyArray<readonly [value: string, label: Text]>;
  min?: number;
  max?: number;
  /** Só números inteiros. */
  whole?: boolean;
}

export interface InstallationGroup {
  id: string;
  title: Text;
  note?: Text;
  when?: FieldCondition;
  fields: readonly InstallationField[];
  /** Dados que quase sempre exigem o manual; ficam recolhidos. */
  manual?: readonly InstallationField[];
}

const unknown = ['', ['Não sei: deixar a definir', 'I do not know: leave to be defined']] as const;
const groupedOptions = [
  unknown,
  ['1', ['1: cada circuito passa separado', '1: each circuit runs separately']],
  ...['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'].map((count) => [count, [`${count} circuitos juntos`, `${count} circuits together`]] as const),
] as const;
const fuseFromManual = (key: string, equipment: Text, when?: FieldCondition): InstallationField => ({
  key, when, unit: 'A', label: [`Fusível indicado no manual: ${equipment[0]}`, `Fuse given in the manual: ${equipment[1]}`],
});

export const installationGroups: readonly InstallationGroup[] = [
  {
    id: 'cables',
    title: ['Caminho dos cabos', 'Cable routes'],
    note: [
      'Meça só a ida, pelo caminho que o cabo vai fazer. Cabos no mesmo feixe ou conduto esquentam mais e precisam ser mais grossos: conte todos os circuitos que passam juntos no pior trecho.',
      'Measure one way only, along the route the cable will take. Cables in the same bundle or conduit run hotter and must be thicker: count every circuit that runs together in the worst section.',
    ],
    fields: [
      { key: 'battery-length', unit: 'm', required: true, label: ['Do banco de baterias ao barramento principal', 'From the battery bank to the main busbar'] },
      { key: 'panel-length', unit: 'm', required: true, when: 'dc', label: ['Do barramento ao quadro de fusíveis', 'From the busbar to the fuse panel'] },
      {
        key: 'ambient', kind: 'select', label: ['Temperatura no caminho dos cabos', 'Temperature along the cable route'],
        options: [['40', ['40 °C', '40 °C']], ['30', ['30 °C', '30 °C']], ['50', ['50 °C', '50 °C']]],
      },
      { key: 'grouped-main', kind: 'select', options: groupedOptions, label: ['Cabos principais juntos (bateria, painéis, controlador, inversor e carregadores)', 'Main cables together (battery, panels, controller, inverter and chargers)'] },
      { key: 'grouped-dc', kind: 'select', options: groupedOptions, when: 'dc', label: ['Circuitos de corrente contínua juntos, depois do quadro', 'Direct-current circuits together, after the panel'] },
      { key: 'grouped-ac', kind: 'select', options: groupedOptions, when: 'ac', label: ['Circuitos de corrente alternada juntos', 'Alternating-current circuits together'] },
    ],
  },
  {
    id: 'battery',
    title: ['Proteção do banco de baterias', 'Battery bank protection'],
    note: [
      'Esses dados estão no manual da bateria e na ficha do fusível. Sem eles, o fusível principal e a chave geral ficam a definir.',
      'These values are in the battery manual and the fuse datasheet. Without them, the main fuse and the main switch stay to be defined.',
    ],
    fields: [],
    manual: [
      { key: 'short-circuit', unit: 'A', label: ['Corrente de curto-circuito do banco inteiro', 'Short-circuit current of the whole bank'] },
      { key: 'fuse-interrupting', unit: 'A', label: ['Capacidade de interrupção do fusível principal', 'Interrupting capacity of the main fuse'] },
      { key: 'fuse-voltage', unit: 'V', label: ['Tensão máxima do fusível principal em corrente contínua', 'Maximum DC voltage of the main fuse'] },
      { key: 'fuse-type', kind: 'text', label: ['Tipo do fusível principal, como Class T', 'Type of main fuse, such as Class T'] },
      { key: 'branch-fuse', unit: 'A', when: 'parallel', label: ['Fusível de cada ramo em paralelo', 'Fuse for each parallel branch'] },
    ],
  },
  {
    id: 'solar', when: 'solar',
    title: ['Painéis e controlador', 'Panels and controller'],
    note: [
      'Use os valores da etiqueta do painel e da ficha do controlador. O diagrama considera um conjunto de painéis iguais ligado a um controlador.',
      'Use the values on the panel label and the controller datasheet. The diagram considers one array of identical panels connected to one controller.',
    ],
    fields: [
      { key: 'pv-series', whole: true, required: true, when: 'solar', label: ['Painéis em série em cada fileira', 'Panels in series in each string'] },
      { key: 'pv-parallel', whole: true, required: true, when: 'solar', label: ['Fileiras em paralelo', 'Strings in parallel'] },
      { key: 'pv-voc', unit: 'V', required: true, when: 'solar', label: ['Tensão em aberto de um painel (Voc)', 'Open-circuit voltage of one panel (Voc)'] },
      { key: 'pv-vmp', unit: 'V', required: true, when: 'solar', label: ['Tensão de operação de um painel (Vmp)', 'Operating voltage of one panel (Vmp)'] },
      { key: 'pv-isc', unit: 'A', required: true, when: 'solar', label: ['Corrente de curto-circuito de um painel (Isc)', 'Short-circuit current of one panel (Isc)'] },
      { key: 'pv-imp', unit: 'A', required: true, when: 'solar', label: ['Corrente de operação de um painel (Imp)', 'Operating current of one panel (Imp)'] },
      { key: 'pv-min-temperature', unit: '°C', min: -60, max: 40, required: true, when: 'solar', label: ['Menor temperatura dos lugares da viagem', 'Lowest temperature at your destinations'] },
      { key: 'controller-current', unit: 'A', required: true, when: 'solar', label: ['Corrente de carga do controlador', 'Controller charge current'] },
      { key: 'pv-length', unit: 'm', required: true, when: 'solar', label: ['Dos painéis ao controlador', 'From the panels to the controller'] },
      { key: 'controller-length', unit: 'm', required: true, when: 'solar', label: ['Do controlador ao barramento', 'From the controller to the busbar'] },
    ],
    manual: [
      { key: 'pv-power', unit: 'Wp', when: 'solar', label: ['Potência de um painel', 'Power of one panel'] },
      { key: 'pv-coefficient', unit: '%/°C', min: -1, max: 0, when: 'solar', label: ['Coeficiente de temperatura da Voc, com o sinal negativo', 'Voc temperature coefficient, with the minus sign'] },
      { key: 'pv-max-fuse', unit: 'A', when: 'solar', label: ['Fusível máximo do painel (maximum series fuse)', 'Maximum series fuse of the panel'] },
      { key: 'controller-max-voltage', unit: 'V', when: 'solar', label: ['Tensão máxima de entrada do controlador', 'Maximum input voltage of the controller'] },
      { key: 'controller-max-short-circuit', unit: 'A', when: 'solar', label: ['Corrente máxima de curto-circuito na entrada do controlador', 'Maximum input short-circuit current of the controller'] },
      fuseFromManual('controller-fuse', ['saída do controlador', 'controller output'], 'solar'),
    ],
  },
  {
    id: 'inverter', when: 'inverter',
    title: ['Inversor', 'Inverter'],
    note: [
      'O cabo e o fusível do inversor seguem sempre o manual do fabricante. Sem os dois valores, o trecho fica a definir.',
      'The inverter cable and fuse always follow the manufacturer’s manual. Without both values, the run stays to be defined.',
    ],
    fields: [
      { key: 'inverter-section', unit: 'mm²', when: 'inverter', label: ['Cabo indicado no manual', 'Cable given in the manual'] },
      { key: 'inverter-fuse', unit: 'A', when: 'inverter', label: ['Fusível indicado no manual', 'Fuse given in the manual'] },
    ],
  },
  {
    id: 'dcdc',
    title: ['Carga pelo alternador', 'Charging from the alternator'],
    fields: [
      { key: 'dcdc', kind: 'toggle', label: ['Terei um carregador DC-DC ligado à bateria do motor', 'I will have a DC-DC charger connected to the engine battery'] },
      { key: 'dcdc-vehicle-voltage', kind: 'select', when: 'dcdc', options: [['12', ['12 V', '12 V']], ['24', ['24 V', '24 V']]], label: ['Tensão da bateria do motor', 'Engine battery voltage'] },
      { key: 'dcdc-output', unit: 'A', required: true, when: 'dcdc', label: ['Corrente de saída do carregador', 'Charger output current'] },
      { key: 'dcdc-input-length', unit: 'm', required: true, when: 'dcdc', label: ['Da bateria do motor ao carregador', 'From the engine battery to the charger'] },
      { key: 'dcdc-output-length', unit: 'm', required: true, when: 'dcdc', label: ['Do carregador ao barramento', 'From the charger to the busbar'] },
      { key: 'dcdc-input', unit: 'A', when: 'dcdc', label: ['Corrente máxima de entrada, no manual', 'Maximum input current, in the manual'] },
      fuseFromManual('dcdc-input-fuse', ['entrada do carregador', 'charger input'], 'dcdc'),
      fuseFromManual('dcdc-output-fuse', ['saída do carregador', 'charger output'], 'dcdc'),
    ],
  },
  {
    id: 'shore',
    title: ['Tomada externa', 'Shore power'],
    fields: [
      { key: 'shore', kind: 'toggle', label: ['Terei uma tomada para ligar o veículo à rede', 'I will have an inlet to connect the vehicle to the grid'] },
      {
        key: 'shore-voltage', kind: 'select', when: 'shore-only', label: ['Tensão da tomada externa', 'Shore power voltage'],
        options: ['220', '127', '230', '120'].map((volts) => [volts, [`${volts} V`, `${volts} V`]] as const),
      },
      { key: 'shore-current', unit: 'A', required: true, when: 'shore', label: ['Corrente nominal da tomada', 'Rated current of the inlet'] },
      { key: 'shore-length', unit: 'm', required: true, when: 'shore', label: ['Da tomada ao quadro ou ao carregador, o mais distante', 'From the inlet to the panel or the charger, whichever is farther'] },
      { key: 'charger', kind: 'toggle', when: 'shore', label: ['A tomada também vai alimentar um carregador de baterias', 'The inlet will also supply a battery charger'] },
      { key: 'charger-output', unit: 'A', required: true, when: 'charger', label: ['Corrente de saída do carregador', 'Charger output current'] },
      { key: 'charger-length', unit: 'm', required: true, when: 'charger', label: ['Do carregador ao barramento', 'From the charger to the busbar'] },
      fuseFromManual('charger-fuse', ['saída do carregador', 'charger output'], 'charger'),
    ],
  },
  {
    id: 'ac', when: 'ac',
    title: ['Proteção em corrente alternada', 'Alternating-current protection'],
    note: [
      'Esses dados definem o aterramento e a proteção contra choques. Na dúvida, deixe a definir e confirme com o profissional.',
      'These values define the earthing and the protection against electric shock. If in doubt, leave them to be defined and check with the professional.',
    ],
    fields: [
      { key: 'conductors', kind: 'select', when: 'ac', label: ['Condutores ativos', 'Live conductors'], options: [unknown, ['line-neutral', ['Fase e neutro', 'Line and neutral']], ['line-line', ['Duas fases', 'Two lines']]] },
      {
        key: 'neutral-bond', kind: 'select', when: 'inverter', label: ['Ligação neutro-terra na saída do inversor', 'Neutral-to-earth bond at the inverter output'],
        options: [unknown, ['automatic-relay', ['Relé automático do inversor', 'Automatic relay in the inverter']], ['permanent', ['Ligação fixa', 'Fixed bond']], ['absent', ['Não existe', 'None']]],
      },
      {
        key: 'transfer-poles', kind: 'select', when: 'transfer', label: ['Chave entre tomada externa e inversor', 'Switch between shore power and inverter'],
        options: [unknown, ['all', ['Comuta fase e neutro, ou as duas fases', 'Transfers line and neutral, or both lines']], ['line', ['Comuta só a fase', 'Transfers only the line']]],
      },
    ],
  },
];

export interface InstallationLoad {
  /** Nome mostrado na lista e no diagrama. */
  name: string;
  load: ElectricalLoad;
}

export interface InstallationContext {
  systemVoltageV: 12 | 24;
  loads: readonly InstallationLoad[];
  battery: { series: number; parallel: number; unitCapacityAh: number };
  /** A etapa Solar está ativada. */
  solar: boolean;
  /** Presente só quando há cargas em corrente alternada. */
  inverter?: { ratedPowerW: number; efficiency: number; outputVoltageV: number };
}

export type InstallationValues = Readonly<Record<string, string | boolean | undefined>>;
export type InstallationConditionContext = Pick<InstallationContext, 'solar' | 'loads'> & { parallel: boolean };

export function activeConditions(values: InstallationValues, context: InstallationConditionContext): Set<FieldCondition> {
  const inverter = context.loads.some(({ load }) => load.supply === 'ac');
  const shore = values.shore === true;
  const entries: Array<[FieldCondition, boolean]> = [
    ['dc', context.loads.some(({ load }) => load.supply === 'dc')], ['parallel', context.parallel], ['solar', context.solar],
    ['inverter', inverter], ['ac', inverter || shore], ['dcdc', values.dcdc === true], ['shore', shore],
    ['shore-only', shore && !inverter], ['charger', shore && values.charger === true], ['transfer', shore && inverter],
  ];
  return new Set(entries.filter(([, active]) => active).map(([condition]) => condition));
}

/** Nome curto para o diagrama: a parte antes do travessão, sem a descrição do catálogo. */
export const shortLoadName = (name: string) => name.split(' — ')[0].trim();

/** Chave do campo de uma carga, como `circuit:custom-load-1:length`. */
export const circuitFieldKey = (loadId: string, field: 'join' | 'length' | 'fuse' | 'use' | 'power') => `circuit:${loadId}:${field}`;

export const needsRunningPower = (load: ElectricalLoad) => load.dcConverterEfficiency === undefined && loadRunningPowerW(load) === undefined;

export interface PlannedCircuit {
  /** Carga que dá os dados do circuito; as demais foram ligadas junto com ela. */
  root: InstallationLoad;
  members: InstallationLoad[];
}

/**
 * Cada carga tem circuito próprio, salvo se o usuário a ligar junto com uma carga anterior da lista, da mesma alimentação.
 * Só cargas anteriores valem, para não haver ligação em círculo; se ela sumir da lista, a carga volta a ter circuito próprio.
 */
export function planCircuits(loads: readonly InstallationLoad[], values: InstallationValues, supply: 'dc' | 'ac'): PlannedCircuit[] {
  const circuits: PlannedCircuit[] = [];
  for (const item of loads.filter(({ load }) => load.supply === supply)) {
    const joined = values[circuitFieldKey(item.load.id, 'join')];
    const target = circuits.find(({ members }) => members.some(({ load }) => load.id === joined));
    if (target) target.members.push(item);
    else circuits.push({ root: item, members: [item] });
  }
  return circuits;
}

export type InstallationResult = { input: InstallationInput; missing?: undefined } | { input?: undefined; missing: string[] };

/** Monta a entrada do modelo elétrico ou devolve o nome dos campos obrigatórios que faltam. */
export function buildInstallationInput(values: InstallationValues, context: InstallationContext, lang: Lang = 'pt'): InstallationResult {
  const language = lang === 'en' ? 1 : 0;
  const { systemVoltageV, loads, battery, inverter } = context;
  const conditions = activeConditions(values, { ...context, parallel: battery.parallel > 1 });
  const missing: string[] = [];
  const parse = (key: string): number | undefined => {
    const raw = values[key];
    if (typeof raw !== 'string' || !raw.trim()) return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  };
  // Campo de um grupo que não se aplica não entra, mesmo que ainda tenha um valor salvo.
  const fields = installationGroups.flatMap((group) => [...group.fields, ...(group.manual ?? [])]
    .filter(({ when }) => (!group.when || conditions.has(group.when)) && (!when || conditions.has(when)))
    .map((field) => ({ ...field, title: group.title })));
  const numbers = new Map<string, number>();
  const texts = new Map<string, string>();
  for (const { key, kind, required, min, max, whole, label, title } of fields) {
    if (kind === 'toggle') continue;
    if (kind) {
      const text = values[key];
      if (typeof text === 'string' && text.trim()) texts.set(key, text.trim());
      continue;
    }
    const value = parse(key);
    const valid = value !== undefined && (min === undefined ? value > 0 : value >= min) && (max === undefined || value <= max) && (!whole || Number.isInteger(value));
    if (valid) numbers.set(key, value);
    else if (required || value !== undefined) missing.push(`${title[language]}: ${label[language]}`);
  }

  const lengthLabel = ['distância', 'distance'][language];
  const runningPowerW: Record<string, number> = {};
  const manufacturerFuseA: Record<string, number> = {};
  const groupedCircuits: Record<string, number> = {};
  const setGrouped = (key: string, codes: string[]) => {
    const count = Number(texts.get(key));
    if (count >= 1) for (const code of codes) groupedCircuits[code] = count;
  };
  const setFuse = (code: string, value: number | undefined) => { if (value !== undefined) manufacturerFuseA[code] = value; };
  const toCircuits = (supply: 'dc' | 'ac') => planCircuits(loads, values, supply).map(({ root, members }, index): CircuitInput => {
    const lengthM = parse(circuitFieldKey(root.load.id, 'length'));
    if (lengthM === undefined || lengthM <= 0) missing.push(`${root.name}: ${lengthLabel}`);
    for (const { load } of members) {
      const powerW = needsRunningPower(load) ? parse(circuitFieldKey(load.id, 'power')) : undefined;
      if (powerW !== undefined && powerW > 0) runningPowerW[load.id] = powerW;
    }
    const fuseA = parse(circuitFieldKey(root.load.id, 'fuse'));
    if (supply === 'dc' && fuseA !== undefined && fuseA > 0) setFuse(`F6.${index + 1}`, fuseA);
    return {
      name: members.map(({ name }) => shortLoadName(name)).join(' + '), loadIds: members.map(({ load }) => load.id), lengthM: lengthM ?? 0,
      ...(supply === 'ac' ? { use: values[circuitFieldKey(root.load.id, 'use')] === 'lighting' ? 'lighting' as const : 'outlets' as const } : {}),
    };
  });
  const dcCircuits = toCircuits('dc');
  const acCircuits = toCircuits('ac');
  const hasShore = conditions.has('shore');
  if (hasShore && !inverter && !conditions.has('charger')) {
    missing.push(['Tomada externa: sem aparelhos em corrente alternada, marque o carregador ou desmarque a tomada', 'Shore power: with no AC appliances, select the charger or clear the inlet'][language]);
  }
  if (missing.length > 0) return { missing };

  const n = (key: string) => numbers.get(key)!;
  setGrouped('grouped-main', ['F1', 'F2', 'F3', 'F4', 'F5', 'F7', 'F8', 'D1']);
  setGrouped('grouped-dc', dcCircuits.map((_, index) => `F6.${index + 1}`));
  setGrouped('grouped-ac', ['D3', ...acCircuits.map((_, index) => `D2.${index + 1}`)]);
  for (const [code, key] of [['F1', 'controller-fuse'], ['F2', 'dcdc-input-fuse'], ['F3', 'dcdc-output-fuse'], ['F8', 'charger-fuse']]) setFuse(code, numbers.get(key));
  const interruptingCapacityA = numbers.get('fuse-interrupting');
  const ratedVoltageV = numbers.get('fuse-voltage');
  const conductors = texts.get('conductors') as 'line-neutral' | 'line-line' | undefined;
  const transferPoles = texts.get('transfer-poles');

  return { input: {
    systemVoltageV, loads: loads.map(({ load }) => load), runningPowerW, dcCircuits, acCircuits,
    batteryLengthM: n('battery-length'), dcPanelLengthM: numbers.get('panel-length') ?? 0,
    battery: {
      ...battery, shortCircuitCurrentA: numbers.get('short-circuit'), branchFuseA: numbers.get('branch-fuse'),
      ...(interruptingCapacityA !== undefined && ratedVoltageV !== undefined
        ? { mainFuse: { type: texts.get('fuse-type'), interruptingCapacityA, ratedVoltageV } } : {}),
    },
    ...(conditions.has('solar') ? { pvArrays: [{
      module: {
        powerWp: numbers.get('pv-power'), vocV: n('pv-voc'), vmpV: n('pv-vmp'), iscA: n('pv-isc'), impA: n('pv-imp'),
        vocCoefficient: numbers.get('pv-coefficient'), maxSeriesFuseA: numbers.get('pv-max-fuse'),
      },
      series: n('pv-series'), parallel: n('pv-parallel'), minTemperatureC: n('pv-min-temperature'), lengthM: n('pv-length'),
      controller: {
        ratedChargeCurrentA: n('controller-current'), maxPvVoltageV: numbers.get('controller-max-voltage'),
        maxPvShortCircuitCurrentA: numbers.get('controller-max-short-circuit'), lengthM: n('controller-length'),
      },
    }] } : {}),
    ...(conditions.has('dcdc') ? { dcDcCharger: {
      vehicleVoltageV: texts.get('dcdc-vehicle-voltage') === '24' ? 24 as const : 12 as const, outputCurrentA: n('dcdc-output'),
      inputCurrentA: numbers.get('dcdc-input'), inputLengthM: n('dcdc-input-length'), outputLengthM: n('dcdc-output-length'),
    } } : {}),
    ...(hasShore ? { shorePower: {
      voltageV: inverter?.outputVoltageV ?? Number(texts.get('shore-voltage')), inletRatedCurrentA: n('shore-current'), lengthM: n('shore-length'),
      ...(conditions.has('charger') ? { charger: { outputCurrentA: n('charger-output'), outputLengthM: n('charger-length') } } : {}),
    } } : {}),
    ...(inverter ? { inverter: { ...inverter, manufacturerSectionMm2: numbers.get('inverter-section'), manufacturerFuseA: numbers.get('inverter-fuse') } } : {}),
    ...(conductors ? { acProtection: {
      activeConductors: conductors, inverterNeutralBond: texts.get('neutral-bond') as InverterNeutralBond | undefined,
      transferSwitchesAllPoles: transferPoles === undefined ? undefined : transferPoles === 'all',
    } } : {}),
    ambientC: Number(texts.get('ambient') ?? 40) as AmbientC, groupedCircuits, manufacturerFuseA,
  } };
}
