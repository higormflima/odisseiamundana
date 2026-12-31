// Modelo elétrico da instalação: componentes, ligações, cabos e proteções que darão origem ao diagrama unifilar.
// As respostas do formulário chegam por installation-form.ts. Regras e situação da revisão técnica: docs/regras-diagrama-eletrico.pt-BR.md.

import {
  AMBIENT_FACTORS, CABLE_AMPACITY, RECOMMENDED_DROP_PERCENT, panelArray, voltageDrop,
} from '../series/calculators.ts';
import type { ElectricalLoad } from './calculations.ts';

/** Ponto de partida da proteção em corrente contínua; o valor do fabricante, quando informado, prevalece. */
export const DC_PROTECTION_MARGIN = 1.25;
/** Seção mínima em corrente contínua, em mm², inclusive na iluminação (segunda conferência técnica). */
export const MIN_DC_SECTION = 2.5;
/** Seção mínima em corrente alternada, em mm²: iluminação e força (NBR 5410:2004, tabela 47). */
export const MIN_AC_SECTION = { lighting: 1.5, outlets: 2.5 } as const;
/** Corrente diferencial máxima do DR, em mA (curso, D2 e D3). */
export const MAX_RCD_MA = 30;
/** Fusível de fileira: acima de 1,5 e abaixo de 2,4 vezes a Isc do módulo (critério da NBR 16690). */
export const STRING_FUSE_RANGE = { min: 1.5, max: 2.4 } as const;
/** Fusíveis gPV considerados para as fileiras, em A. */
export const STRING_FUSE_RATINGS = [10, 12, 15, 16, 20, 25, 30, 32] as const;

/** Circuitos reunidos em feixe ou conduto fechado: [até quantos, fator] (NBR 5410:2004, tabela 42, linha 1). */
const GROUPING_FACTORS = [
  [1, 1], [2, 0.8], [3, 0.7], [4, 0.65], [5, 0.6], [6, 0.57], [7, 0.54], [8, 0.52], [11, 0.5], [15, 0.45], [19, 0.41], [Infinity, 0.38],
] as const;

export function groupingFactor(circuits: number): number {
  requireCount(circuits, 'Quantidade de circuitos agrupados');
  return GROUPING_FACTORS.find(([limit]) => circuits <= limit)![1];
}

/** Correntes nominais consideradas em cada tipo de proteção, em A. */
export const PROTECTION_RATINGS = {
  'dc-fuse': [5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 100, 125, 150, 175, 200, 225, 250],
  'dc-breaker': [6, 10, 16, 20, 25, 32, 40, 50, 63],
  'ac-breaker': [6, 10, 13, 16, 20, 25, 32, 40, 50, 63],
} as const;

export type ProtectionDevice = keyof typeof PROTECTION_RATINGS;
export type AmbientC = 30 | 40 | 50;

export interface PvArrayInput {
  module: {
    vocV: number;
    vmpV: number;
    iscA: number;
    impA: number;
    /** Em %/°C, como na ficha. Sem ele, a tensão no frio fica pendente. */
    vocCoefficient?: number;
    /** Fusível máximo por fileira, indicado na etiqueta do painel. */
    maxSeriesFuseA?: number;
    /** Só para identificação no diagrama. */
    powerWp?: number;
  };
  series: number;
  parallel: number;
  minTemperatureC: number;
  /** Distância de ida entre painéis e controlador, em metros. */
  lengthM: number;
  controller: {
    ratedChargeCurrentA: number;
    maxPvVoltageV?: number;
    maxPvShortCircuitCurrentA?: number;
    /** Distância de ida entre controlador e barramento, em metros. */
    lengthM: number;
  };
}

export interface CircuitInput {
  name: string;
  loadIds: string[];
  /** Distância de ida, do quadro ao ponto mais distante, em metros. */
  lengthM: number;
  /** Só em corrente alternada: define a seção mínima. Sem ele, vale a de tomadas. */
  use?: keyof typeof MIN_AC_SECTION;
}

/** Como a saída do inversor se liga à terra: relé que abre com a tomada externa, ligação fixa ou nenhuma. */
export type InverterNeutralBond = 'automatic-relay' | 'permanent' | 'absent';

export interface AcProtectionInput {
  activeConductors: 'line-neutral' | 'line-line';
  inverterNeutralBond?: InverterNeutralBond;
  /** A chave de transferência comuta todos os condutores ativos, inclusive o neutro. */
  transferSwitchesAllPoles?: boolean;
}

export interface InstallationInput {
  systemVoltageV: 12 | 24;
  loads: ElectricalLoad[];
  /** Potência em funcionamento, por unidade, das cargas informadas só pelo consumo. */
  runningPowerW?: Readonly<Record<string, number>>;
  dcCircuits: CircuitInput[];
  acCircuits?: CircuitInput[];
  batteryLengthM: number;
  battery: {
    series: number;
    parallel: number;
    unitCapacityAh: number;
    /** Curto-circuito presumido nos terminais do banco. Sem ele, F4 fica a definir. */
    shortCircuitCurrentA?: number;
    /** Dados do fusível principal pretendido. Sem eles, F4 fica a definir. */
    mainFuse?: { type?: string; interruptingCapacityA: number; ratedVoltageV: number };
    /** Fusível de cada ramo em paralelo, indicado pelo fabricante da bateria. */
    branchFuseA?: number;
  };
  dcPanelLengthM: number;
  pvArrays?: PvArrayInput[];
  dcDcCharger?: {
    vehicleVoltageV: 12 | 24;
    outputCurrentA: number;
    /** Corrente máxima de entrada publicada pelo fabricante. */
    inputCurrentA?: number;
    inputLengthM: number;
    outputLengthM: number;
  };
  shorePower?: {
    voltageV: number;
    inletRatedCurrentA: number;
    /** Distância de ida, da tomada externa ao quadro de corrente alternada ou ao carregador, a maior delas. */
    lengthM: number;
    charger?: { outputCurrentA: number; outputLengthM: number };
  };
  inverter?: {
    ratedPowerW: number;
    efficiency: number;
    outputVoltageV: number;
    /** Cabo e fusível do manual do inversor; sem os dois, o trecho fica a definir. */
    manufacturerSectionMm2?: number;
    manufacturerFuseA?: number;
  };
  acProtection?: AcProtectionInput;
  /** Temperatura no trajeto dos cabos. */
  ambientC?: AmbientC;
  /** Circuitos no mesmo feixe ou conduto, contando o próprio, por código de proteção. Trecho sem este dado fica a definir. */
  groupedCircuits?: Readonly<Record<string, number>>;
  /** Fusível indicado no manual do aparelho, por código de proteção; substitui a escolha pela folga de 25%. */
  manufacturerFuseA?: Readonly<Record<string, number>>;
  /** Capacidade do cabo publicada pelo fabricante, em A por mm², já na temperatura do trajeto e sem agrupamento. Substitui a tabela. */
  manufacturerAmpacity?: Readonly<Record<number, number>>;
  maxDropPercent?: number;
}

export type UnresolvedReason =
  | 'missing-load-power'
  | 'mixed-or-converter-circuit'
  | 'missing-equipment-current'
  | 'depends-on-unresolved-circuit'
  | 'follow-manufacturer-manual'
  | 'no-rating-available'
  | 'no-cable-in-table'
  | 'missing-grouping'
  | 'missing-interrupting-data'
  | 'main-fuse-unsuitable'
  | 'manufacturer-fuse-below-current';

export type RunSizing =
  | {
    status: 'calculated';
    sectionMm2: number;
    protectionA: number;
    /** Capacidade do cabo já corrigida por temperatura e agrupamento. */
    ampacityA: number;
    dropPercent: number;
    limitedBy: 'drop' | 'protection' | 'minimum-section';
  }
  | { status: 'manufacturer'; sectionMm2: number; protectionA: number }
  | { status: 'unresolved'; reason: UnresolvedReason };

export type ComponentKind =
  | 'pv-array' | 'pv-controller' | 'battery-bank' | 'dc-bus' | 'dc-panel' | 'dc-load'
  | 'vehicle-battery' | 'dc-dc-charger' | 'shore-inlet' | 'ac-charger'
  | 'inverter' | 'transfer-switch' | 'ac-panel' | 'ac-load';

export interface SystemComponent {
  id: string;
  kind: ComponentKind;
  /** Nome dado pelo usuário, só nos circuitos. */
  name?: string;
  loadIds?: string[];
  /** Fusível de cada fileira de painéis, quando exigido e possível. */
  stringFuseA?: number;
  /** Fusível junto ao positivo de cada ramo do banco em paralelo; sem valor, a definir. */
  branchFuse?: { count: number; ratingA?: number };
  /** Dados de identificação mostrados ao lado do símbolo. */
  specs?: {
    series?: number;
    parallel?: number;
    unitPowerWp?: number;
    unitCapacityAh?: number;
    currentA?: number;
    powerW?: number;
    voltageV?: number;
    outputVoltageV?: number;
    inputCurrentA?: number;
    efficiency?: number;
    vocV?: number;
    vmpV?: number;
    iscA?: number;
    impA?: number;
    maxSeriesFuseA?: number;
    minTemperatureC?: number;
    maxPvVoltageV?: number;
    maxPvShortCircuitCurrentA?: number;
    shortCircuitCurrentA?: number;
    mainFuse?: { type?: string; interruptingCapacityA: number; ratedVoltageV: number };
  };
}

export interface ConnectionProtection {
  /** Código igual ao dos diagramas do curso. */
  code: string;
  device: ProtectionDevice;
  rcdMaxMa?: number;
  /** Polos seccionados juntos. */
  poles?: 2;
  /** Tensão CC mínima do dispositivo. */
  minVoltageV?: number;
  /** Capacidade de interrupção mínima. */
  minInterruptingA?: number;
}

export interface SystemConnection {
  id: string;
  from: string;
  to: string;
  circuit: 'pv' | 'dc' | 'ac';
  voltageV: number;
  /** Corrente de funcionamento; ausente quando falta algum dado. */
  currentA?: number;
  lengthM?: number;
  /** Ausente quando não informado: o trecho não é dimensionado. */
  groupedCircuits?: number;
  /** `equipment` indica limitação pelo próprio aparelho. */
  protection: ConnectionProtection | 'equipment';
  /** Chave geral do banco, depois de F4; sem corrente mínima enquanto F4 estiver a definir. */
  mainSwitch?: { code: string; minCurrentA?: number };
  sizing: RunSizing;
}

export type IssueCode =
  | 'pv-voltage-exceeds-controller'
  | 'pv-voltage-unverified'
  | 'pv-current-exceeds-controller'
  | 'pv-current-unverified'
  | 'string-protection-unverified'
  | 'no-string-fuse-fits'
  | 'battery-branch-fuse'
  | 'manufacturer-cable-unverified'
  | 'manufacturer-fuse-above-cable-ampacity'
  | 'manufacturer-fuse-below-current'
  | 'load-without-circuit'
  | 'ac-architecture-undefined'
  | 'line-line-inverter-reference'
  | 'inverter-without-neutral-bond'
  | 'transfer-neutral-not-switched'
  | 'transfer-must-switch-all-poles';

/** Conferências que a ferramenta não faz e que valem mesmo sem nenhum aviso. */
export type VerificationCode =
  | 'dc-protection-coordination'
  | 'cable-installation'
  | 'battery-bms'
  | 'pv-isolation'
  | 'inverter-fault-current'
  | 'ac-shock-protection'
  | 'equipotential-bonding';

export interface InstallationIssue {
  code: IssueCode;
  /** `error` impede a montagem descrita; `pending` pede um dado ou uma conferência. */
  severity: 'error' | 'pending';
  /** Componente, ligação ou carga a que o aviso se refere. */
  target: string;
}

export interface ElectricalSystem {
  systemVoltageV: 12 | 24;
  assumptions: { ambientC: AmbientC; maxDropPercent: number; manufacturerAmpacity: boolean };
  components: SystemComponent[];
  connections: SystemConnection[];
  /** `informed` não significa aprovada: só que há dados para o profissional conferir. */
  acArchitecture: { status: 'not-applicable' | 'undefined' | 'informed' } & Partial<AcProtectionInput>;
  issues: InstallationIssue[];
  verifications: VerificationCode[];
}

const EPSILON = 1e-9;

function requirePositive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} precisa ser um número maior que zero.`);
}

function requireCount(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 1) throw new RangeError(`${name} precisa ser um inteiro maior que zero.`);
}

export interface RunInput {
  /** Corrente de funcionamento, usada na queda de tensão. */
  currentA: number;
  /** Menor corrente nominal aceita para a proteção, já com a folga. */
  minimumProtectionA: number;
  /** Proteção já definida por outro critério; dispensa a escolha na lista. */
  fixedProtectionA?: number;
  device: ProtectionDevice;
  lengthM: number;
  voltageV: number;
  ambientC: AmbientC;
  /** Circuitos no mesmo feixe ou conduto; sem ele, o trecho fica a definir. */
  groupedCircuits?: number;
  maxDropPercent: number;
  minimumSectionMm2?: number;
  manufacturerAmpacity?: Readonly<Record<number, number>>;
}

/** Cabos disponíveis em ordem de seção, com a capacidade na temperatura do trajeto. */
function cableCapacities(ambientC: AmbientC, manufacturer?: Readonly<Record<number, number>>): Array<{ section: number; amps: number }> {
  if (!manufacturer) return CABLE_AMPACITY.map(({ section, amps }) => ({ section, amps: amps * AMBIENT_FACTORS[ambientC] }));
  return Object.entries(manufacturer).map(([section, amps]) => {
    requirePositive(Number(section), 'Seção do cabo');
    requirePositive(amps, 'Capacidade do cabo');
    return { section: Number(section), amps };
  }).sort((a, b) => a.section - b.section);
}

/** Escolhe a proteção e, depois, o menor cabo que ela protege e que respeita a queda de tensão. */
export function sizeRun(input: RunInput): RunSizing {
  requirePositive(input.currentA, 'Corrente do trecho');
  requirePositive(input.lengthM, 'Distância do trecho');
  requirePositive(input.voltageV, 'Tensão do trecho');
  const protectionA = input.fixedProtectionA
    ?? PROTECTION_RATINGS[input.device].find((rating) => rating >= input.minimumProtectionA - EPSILON);
  if (protectionA === undefined) return { status: 'unresolved', reason: 'no-rating-available' };
  if (input.groupedCircuits === undefined) return { status: 'unresolved', reason: 'missing-grouping' };

  const grouping = groupingFactor(input.groupedCircuits);
  const cables = cableCapacities(input.ambientC, input.manufacturerAmpacity)
    .map(({ section, amps }) => ({ section, amps: amps * grouping }));
  const drop = (section: number) => voltageDrop({
    current: input.currentA, length: input.lengthM, voltage: input.voltageV, section,
  }).percent;
  const byProtection = cables.findIndex(({ amps }) => amps >= protectionA - EPSILON);
  const byDrop = cables.findIndex(({ section }) => drop(section) <= input.maxDropPercent + EPSILON);
  const byMinimum = cables.findIndex(({ section }) => section >= (input.minimumSectionMm2 ?? 0));
  if (byProtection < 0 || byDrop < 0 || byMinimum < 0) return { status: 'unresolved', reason: 'no-cable-in-table' };

  const index = Math.max(byProtection, byDrop, byMinimum);
  const { section, amps } = cables[index];
  return {
    status: 'calculated',
    sectionMm2: section,
    protectionA,
    ampacityA: amps,
    dropPercent: drop(section),
    limitedBy: index === byProtection ? 'protection' : index === byDrop ? 'drop' : 'minimum-section',
  };
}

/** Potência por unidade em funcionamento; `undefined` quando a carga só informa consumo ou média. */
export function loadRunningPowerW(load: ElectricalLoad, informedW?: number): number | undefined {
  if (informedW !== undefined) {
    requirePositive(informedW, `Potência em funcionamento da carga "${load.id}"`);
    return informedW;
  }
  if (load.ratedPowerW !== undefined) return load.ratedPowerW;
  switch (load.basis.kind) {
    case 'power-time': return load.basis.powerW;
    case 'compressor-cycle': return load.basis.runningPowerW;
    case 'current-time': return load.basis.currentA * load.basis.voltageV;
    default: return undefined;
  }
}

export function buildElectricalSystem(input: InstallationInput): ElectricalSystem {
  const { systemVoltageV } = input;
  if (systemVoltageV !== 12 && systemVoltageV !== 24) throw new RangeError('A tensão do sistema precisa ser 12 V ou 24 V.');
  const ambientC = input.ambientC ?? 40;
  if (!(ambientC in AMBIENT_FACTORS)) throw new RangeError('A temperatura no trajeto precisa ser 30, 40 ou 50 °C.');
  const maxDropPercent = input.maxDropPercent ?? RECOMMENDED_DROP_PERCENT;
  requirePositive(maxDropPercent, 'Queda de tensão máxima');
  const { manufacturerAmpacity, battery } = input;
  const cableLimits = { ambientC, maxDropPercent, manufacturerAmpacity };
  requireCount(battery.series, 'Baterias em série');
  requireCount(battery.parallel, 'Ramos de bateria em paralelo');

  const acCircuits = input.acCircuits ?? [];
  if (acCircuits.length > 0 && !input.inverter && !input.shorePower) {
    throw new RangeError('Circuitos em corrente alternada precisam de inversor ou de tomada externa.');
  }
  if (input.inverter && input.shorePower && input.inverter.outputVoltageV !== input.shorePower.voltageV) {
    throw new RangeError('O inversor e a tomada externa precisam ter a mesma tensão para usar a chave de transferência.');
  }

  const components: SystemComponent[] = [
    {
      id: 'battery', kind: 'battery-bank',
      specs: {
        voltageV: systemVoltageV, series: battery.series, parallel: battery.parallel, unitCapacityAh: battery.unitCapacityAh,
        shortCircuitCurrentA: battery.shortCircuitCurrentA, mainFuse: battery.mainFuse,
      },
      ...(battery.parallel > 1 ? { branchFuse: { count: battery.parallel, ratingA: battery.branchFuseA } } : {}),
    },
    { id: 'bus', kind: 'dc-bus', specs: { voltageV: systemVoltageV } },
  ];
  const connections: SystemConnection[] = [];
  const issues: InstallationIssue[] = [];
  if (battery.parallel > 1 && battery.branchFuseA === undefined) {
    issues.push({ code: 'battery-branch-fuse', severity: 'pending', target: 'battery' });
  }
  const loadsById = new Map(input.loads.map((load) => [load.id, load]));
  if (loadsById.size !== input.loads.length) throw new TypeError('Há cargas com identificador repetido.');
  const assigned = new Set<string>();

  /** Trecho CC comum: fusível do manual ou, sem ele, o próximo acima da folga de 25%; queda sobre a tensão nominal. */
  const dcRun = (code: string, currentA: number, lengthM: number, voltageV: number = systemVoltageV): RunSizing => {
    const fixedProtectionA = input.manufacturerFuseA?.[code];
    if (fixedProtectionA !== undefined && !(fixedProtectionA >= currentA - EPSILON)) {
      return { status: 'unresolved', reason: 'manufacturer-fuse-below-current' };
    }
    return sizeRun({
      ...cableLimits, currentA, lengthM, voltageV, device: 'dc-fuse', groupedCircuits: input.groupedCircuits?.[code],
      minimumProtectionA: currentA * DC_PROTECTION_MARGIN, fixedProtectionA, minimumSectionMm2: MIN_DC_SECTION,
    });
  };
  const fuse = (code: string) => ({ groupedCircuits: input.groupedCircuits?.[code], protection: { code, device: 'dc-fuse' as const } });

  /** Soma as cargas do circuito como se funcionassem juntas e registra a qual circuito cada uma pertence. */
  const circuitPower = (circuit: CircuitInput, supply: 'dc' | 'ac'): number | UnresolvedReason => {
    if (circuit.loadIds.length === 0) throw new RangeError(`O circuito "${circuit.name}" não tem cargas.`);
    let total = 0;
    let reason: UnresolvedReason | undefined;
    for (const id of circuit.loadIds) {
      const load = loadsById.get(id);
      if (!load) throw new RangeError(`O circuito "${circuit.name}" cita uma carga inexistente: "${id}".`);
      if (load.supply !== supply) throw new RangeError(`A carga "${id}" não pode ficar no circuito "${circuit.name}": a alimentação é diferente.`);
      if (assigned.has(id)) throw new RangeError(`A carga "${id}" aparece em mais de um circuito.`);
      assigned.add(id);
      const powerW = loadRunningPowerW(load, input.runningPowerW?.[id]);
      if (load.dcConverterEfficiency !== undefined) reason = 'mixed-or-converter-circuit';
      else if (powerW === undefined) reason ??= 'missing-load-power';
      else total += powerW * load.quantity;
    }
    return reason ?? total;
  };

  // Painéis e controladores
  const pvArrays = input.pvArrays ?? [];
  pvArrays.forEach((array, index) => {
    const { module, series, parallel, controller } = array;
    requireCount(series, 'Painéis em série');
    requireCount(parallel, 'Fileiras em paralelo');
    for (const [name, value] of [
      ['Voc', module.vocV], ['Vmp', module.vmpV], ['Isc', module.iscA], ['Imp', module.impA],
      ['Corrente do controlador', controller.ratedChargeCurrentA],
    ] as const) requirePositive(value, name);
    if (!Number.isFinite(array.minTemperatureC)) throw new RangeError('Informe a temperatura mínima do local.');
    const suffix = pvArrays.length > 1 ? `.${index + 1}` : '';
    const arrayId = `pv${suffix}`;
    const controllerId = `controller${suffix}`;
    const electrical = panelArray({
      vmp: module.vmpV, imp: module.impA, voc: module.vocV, isc: module.iscA,
      vocCoefficient: module.vocCoefficient ?? 0, series, parallel, minTemperature: array.minTemperatureC,
    });

    // As fileiras sãs alimentam a que falhou: o fusível é exigido quando essa corrente passa do limite do módulo.
    let stringFuseA: number | undefined;
    if (parallel > 1 && module.maxSeriesFuseA === undefined) {
      issues.push({ code: 'string-protection-unverified', severity: 'pending', target: arrayId });
    } else if ((parallel - 1) * module.iscA > module.maxSeriesFuseA!) {
      stringFuseA = STRING_FUSE_RATINGS.find((rating) => rating > module.iscA * STRING_FUSE_RANGE.min
        && rating < module.iscA * STRING_FUSE_RANGE.max && rating <= module.maxSeriesFuseA!);
      if (stringFuseA === undefined) issues.push({ code: 'no-string-fuse-fits', severity: 'error', target: arrayId });
    }
    if (controller.maxPvVoltageV !== undefined && electrical.vocCold > controller.maxPvVoltageV) {
      issues.push({ code: 'pv-voltage-exceeds-controller', severity: 'error', target: controllerId });
    } else if (controller.maxPvVoltageV === undefined || module.vocCoefficient === undefined) {
      issues.push({ code: 'pv-voltage-unverified', severity: 'pending', target: controllerId });
    }
    if (controller.maxPvShortCircuitCurrentA === undefined) {
      issues.push({ code: 'pv-current-unverified', severity: 'pending', target: controllerId });
    } else if (electrical.isc > controller.maxPvShortCircuitCurrentA) {
      issues.push({ code: 'pv-current-exceeds-controller', severity: 'error', target: controllerId });
    }

    components.push(
      {
        id: arrayId, kind: 'pv-array', stringFuseA,
        specs: {
          series, parallel, unitPowerWp: module.powerWp, vocV: module.vocV, vmpV: module.vmpV, iscA: module.iscA, impA: module.impA,
          maxSeriesFuseA: module.maxSeriesFuseA, minTemperatureC: array.minTemperatureC,
        },
      },
      {
        id: controllerId, kind: 'pv-controller',
        specs: {
          currentA: controller.ratedChargeCurrentA, maxPvVoltageV: controller.maxPvVoltageV,
          maxPvShortCircuitCurrentA: controller.maxPvShortCircuitCurrentA,
        },
      },
    );
    connections.push({
      id: `${arrayId}-${controllerId}`, from: arrayId, to: controllerId, circuit: 'pv',
      voltageV: electrical.vmp, currentA: electrical.imp, lengthM: array.lengthM,
      groupedCircuits: input.groupedCircuits?.[`D1${suffix}`],
      protection: { code: `D1${suffix}`, device: 'dc-breaker', poles: 2, minVoltageV: Math.ceil(electrical.vocCold) },
      sizing: sizeRun({
        ...cableLimits, currentA: electrical.imp, minimumProtectionA: electrical.isc * DC_PROTECTION_MARGIN,
        device: 'dc-breaker', lengthM: array.lengthM, voltageV: electrical.vmp, minimumSectionMm2: MIN_DC_SECTION, groupedCircuits: input.groupedCircuits?.[`D1${suffix}`],
      }),
    }, {
      id: `${controllerId}-bus`, from: controllerId, to: 'bus', circuit: 'dc',
      voltageV: systemVoltageV, currentA: controller.ratedChargeCurrentA, lengthM: controller.lengthM,
      ...fuse(`F1${suffix}`), sizing: dcRun(`F1${suffix}`, controller.ratedChargeCurrentA, controller.lengthM),
    });
  });

  // Bateria do motor e DC-DC
  if (input.dcDcCharger) {
    const { vehicleVoltageV, outputCurrentA, inputCurrentA, inputLengthM, outputLengthM } = input.dcDcCharger;
    components.push(
      { id: 'vehicle-battery', kind: 'vehicle-battery', specs: { voltageV: vehicleVoltageV } },
      { id: 'dc-dc', kind: 'dc-dc-charger', specs: { currentA: outputCurrentA, inputCurrentA } },
    );
    connections.push({
      id: 'vehicle-battery-dc-dc', from: 'vehicle-battery', to: 'dc-dc', circuit: 'dc',
      voltageV: vehicleVoltageV, currentA: inputCurrentA, lengthM: inputLengthM, ...fuse('F2'),
      sizing: inputCurrentA === undefined
        ? { status: 'unresolved', reason: 'missing-equipment-current' }
        : dcRun('F2', inputCurrentA, inputLengthM, vehicleVoltageV),
    }, {
      id: 'dc-dc-bus', from: 'dc-dc', to: 'bus', circuit: 'dc',
      voltageV: systemVoltageV, currentA: outputCurrentA, lengthM: outputLengthM,
      ...fuse('F3'), sizing: dcRun('F3', outputCurrentA, outputLengthM),
    });
  }

  // Quadro e circuitos em corrente contínua
  let dcLoadsCurrentA: number | undefined = 0;
  if (input.dcCircuits.length > 0) {
    const circuitConnections = input.dcCircuits.map((circuit, index): SystemConnection => {
      const id = `dc-circuit.${index + 1}`;
      const code = `F6.${index + 1}`;
      const power = circuitPower(circuit, 'dc');
      const currentA = typeof power === 'number' ? power / systemVoltageV : undefined;
      components.push({ id, kind: 'dc-load', name: circuit.name, loadIds: circuit.loadIds, specs: { powerW: typeof power === 'number' ? power : undefined } });
      return {
        id: `dc-panel-${id}`, from: 'dc-panel', to: id, circuit: 'dc', voltageV: systemVoltageV, currentA,
        lengthM: circuit.lengthM, ...fuse(code),
        sizing: typeof power === 'number' ? dcRun(code, power / systemVoltageV, circuit.lengthM) : { status: 'unresolved', reason: power },
      };
    });
    dcLoadsCurrentA = circuitConnections.reduce<number | undefined>(
      (sum, { currentA }) => (sum === undefined || currentA === undefined ? undefined : sum + currentA), 0,
    );
    components.push({ id: 'dc-panel', kind: 'dc-panel', specs: { voltageV: systemVoltageV } });
    connections.push({
      id: 'bus-dc-panel', from: 'bus', to: 'dc-panel', circuit: 'dc', voltageV: systemVoltageV,
      currentA: dcLoadsCurrentA, lengthM: input.dcPanelLengthM, ...fuse('F5'),
      sizing: dcLoadsCurrentA === undefined
        ? { status: 'unresolved', reason: 'depends-on-unresolved-circuit' }
        : dcRun('F5', dcLoadsCurrentA, input.dcPanelLengthM),
    }, ...circuitConnections);
  }

  // Inversor: cabo e fusível vêm do manual; a tabela só confere o que foi informado.
  let inverterCurrentA = 0;
  if (input.inverter) {
    const { ratedPowerW, efficiency, manufacturerSectionMm2, manufacturerFuseA } = input.inverter;
    requirePositive(ratedPowerW, 'Potência do inversor');
    if (!(efficiency > 0 && efficiency <= 1)) throw new RangeError('A eficiência do inversor precisa estar no intervalo (0, 1].');
    inverterCurrentA = ratedPowerW / (systemVoltageV * efficiency);
    let sizing: RunSizing = { status: 'unresolved', reason: 'follow-manufacturer-manual' };
    if (manufacturerSectionMm2 !== undefined && manufacturerFuseA !== undefined) {
      requirePositive(manufacturerSectionMm2, 'Cabo indicado no manual do inversor');
      requirePositive(manufacturerFuseA, 'Fusível indicado no manual do inversor');
      sizing = { status: 'manufacturer', sectionMm2: manufacturerSectionMm2, protectionA: manufacturerFuseA };
      const cable = cableCapacities(ambientC, manufacturerAmpacity).find(({ section }) => section === manufacturerSectionMm2);
      const grouped = input.groupedCircuits?.F7;
      if (!cable || grouped === undefined) {
        issues.push({ code: 'manufacturer-cable-unverified', severity: 'pending', target: 'bus-inverter' });
      } else if (cable.amps * groupingFactor(grouped) < manufacturerFuseA) {
        issues.push({ code: 'manufacturer-fuse-above-cable-ampacity', severity: 'pending', target: 'bus-inverter' });
      }
      if (manufacturerFuseA < inverterCurrentA - EPSILON) {
        sizing = { status: 'unresolved', reason: 'manufacturer-fuse-below-current' };
        issues.push({ code: 'manufacturer-fuse-below-current', severity: 'pending', target: 'bus-inverter' });
      }
    }
    components.push({ id: 'inverter', kind: 'inverter', specs: { powerW: ratedPowerW, efficiency, outputVoltageV: input.inverter.outputVoltageV } });
    connections.push({
      id: 'bus-inverter', from: 'bus', to: 'inverter', circuit: 'dc', voltageV: systemVoltageV,
      currentA: inverterCurrentA, ...fuse('F7'), sizing,
    });
  }

  // Tomada externa e carregador
  let chargerCurrentA = 0;
  const shore = input.shorePower;
  let shoreRun: Pick<SystemConnection, 'circuit' | 'voltageV' | 'currentA' | 'lengthM' | 'groupedCircuits' | 'protection' | 'sizing'> | undefined;
  if (shore) {
    requirePositive(shore.inletRatedCurrentA, 'Corrente da tomada externa');
    // A proteção não pode passar da corrente da própria tomada: vale o maior disjuntor que ainda cabe nela.
    const breakerA = [...PROTECTION_RATINGS['ac-breaker']].reverse().find((rating) => rating <= shore.inletRatedCurrentA);
    // O inversor alimenta o mesmo cabo depois da chave de transferência, sem passar por D3: o cabo precisa suportar os dois.
    const inverterOutputA = input.inverter ? input.inverter.ratedPowerW / input.inverter.outputVoltageV : 0;
    const cableCurrentA = Math.max(breakerA ?? 0, inverterOutputA);
    const sizing: RunSizing = breakerA === undefined ? { status: 'unresolved', reason: 'no-rating-available' } : sizeRun({
      ...cableLimits, groupedCircuits: input.groupedCircuits?.D3, currentA: cableCurrentA, minimumProtectionA: cableCurrentA, fixedProtectionA: cableCurrentA, device: 'ac-breaker',
      lengthM: shore.lengthM, voltageV: shore.voltageV, minimumSectionMm2: MIN_AC_SECTION.outlets,
    });
    shoreRun = {
      circuit: 'ac', voltageV: shore.voltageV, currentA: shore.inletRatedCurrentA, lengthM: shore.lengthM,
      groupedCircuits: input.groupedCircuits?.D3, protection: { code: 'D3', device: 'ac-breaker', rcdMaxMa: MAX_RCD_MA },
      sizing: sizing.status === 'calculated' ? { ...sizing, protectionA: breakerA! } : sizing,
    };
    components.push({ id: 'shore', kind: 'shore-inlet', specs: { currentA: shore.inletRatedCurrentA, voltageV: shore.voltageV } });
    if (shore.charger) {
      chargerCurrentA = shore.charger.outputCurrentA;
      components.push({ id: 'ac-charger', kind: 'ac-charger', specs: { currentA: chargerCurrentA } });
      connections.push(
        { id: 'shore-ac-charger', from: 'shore', to: 'ac-charger', ...shoreRun },
        {
          id: 'ac-charger-bus', from: 'ac-charger', to: 'bus', circuit: 'dc', voltageV: systemVoltageV,
          currentA: chargerCurrentA, lengthM: shore.charger.outputLengthM,
          ...fuse('F8'), sizing: dcRun('F8', chargerCurrentA, shore.charger.outputLengthM),
        },
      );
    }
  }

  // Quadro e circuitos em corrente alternada
  if (acCircuits.length > 0) {
    components.push({ id: 'ac-panel', kind: 'ac-panel' });
    const voltageV = input.inverter?.outputVoltageV ?? shore!.voltageV;
    const fromEquipment = (from: string, to: string): SystemConnection => ({
      id: `${from}-${to}`, from, to, circuit: 'ac', voltageV, protection: 'equipment',
      sizing: { status: 'unresolved', reason: 'follow-manufacturer-manual' },
    });
    if (input.inverter && shoreRun) {
      components.push({ id: 'transfer', kind: 'transfer-switch' });
      connections.push(
        { id: 'shore-transfer', from: 'shore', to: 'transfer', ...shoreRun },
        fromEquipment('inverter', 'transfer'),
        // Mesmo cabo do trecho anterior; a distância já foi contada nele até o quadro.
        { id: 'transfer-ac-panel', from: 'transfer', to: 'ac-panel', ...shoreRun, lengthM: undefined },
      );
    } else if (shoreRun) {
      connections.push({ id: 'shore-ac-panel', from: 'shore', to: 'ac-panel', ...shoreRun });
    } else {
      connections.push(fromEquipment('inverter', 'ac-panel'));
    }
    acCircuits.forEach((circuit, index) => {
      const id = `ac-circuit.${index + 1}`;
      const code = `D2.${index + 1}`;
      const power = circuitPower(circuit, 'ac');
      const currentA = typeof power === 'number' ? power / voltageV : undefined;
      components.push({ id, kind: 'ac-load', name: circuit.name, loadIds: circuit.loadIds, specs: { powerW: typeof power === 'number' ? power : undefined } });
      connections.push({
        id: `ac-panel-${id}`, from: 'ac-panel', to: id, circuit: 'ac', voltageV, currentA, lengthM: circuit.lengthM,
        groupedCircuits: input.groupedCircuits?.[code], protection: { code, device: 'ac-breaker', rcdMaxMa: MAX_RCD_MA },
        sizing: currentA === undefined ? { status: 'unresolved', reason: power as UnresolvedReason } : sizeRun({
          ...cableLimits, groupedCircuits: input.groupedCircuits?.[code], currentA, minimumProtectionA: currentA, device: 'ac-breaker',
          lengthM: circuit.lengthM, voltageV, minimumSectionMm2: MIN_AC_SECTION[circuit.use ?? 'outlets'],
        }),
      });
    });
  }

  // Bateria → barramento: o maior valor entre toda a descarga e toda a recarga.
  const chargeCurrentA = pvArrays.reduce((sum, { controller }) => sum + controller.ratedChargeCurrentA, 0)
    + (input.dcDcCharger?.outputCurrentA ?? 0) + chargerCurrentA;
  const mainCurrentA = dcLoadsCurrentA === undefined ? undefined : Math.max(dcLoadsCurrentA + inverterCurrentA, chargeCurrentA);
  const { mainFuse, shortCircuitCurrentA } = battery;
  const sizeMainRun = (): RunSizing => {
    if (mainCurrentA === undefined) return { status: 'unresolved', reason: 'depends-on-unresolved-circuit' };
    if (!mainFuse || shortCircuitCurrentA === undefined) return { status: 'unresolved', reason: 'missing-interrupting-data' };
    requirePositive(shortCircuitCurrentA, 'Curto-circuito presumido do banco');
    if (!(mainFuse.interruptingCapacityA >= shortCircuitCurrentA && mainFuse.ratedVoltageV > systemVoltageV)) {
      return { status: 'unresolved', reason: 'main-fuse-unsuitable' };
    }
    return dcRun('F4', mainCurrentA, input.batteryLengthM);
  };
  const mainSizing = sizeMainRun();
  connections.unshift({
    id: 'battery-bus', from: 'battery', to: 'bus', circuit: 'dc', voltageV: systemVoltageV,
    currentA: mainCurrentA, lengthM: input.batteryLengthM, groupedCircuits: input.groupedCircuits?.F4,
    protection: { code: 'F4', device: 'dc-fuse', minInterruptingA: shortCircuitCurrentA }, sizing: mainSizing,
    mainSwitch: { code: 'S1', minCurrentA: mainSizing.status === 'unresolved' ? undefined : mainSizing.protectionA },
  });

  // Aterramento, neutro e transferência
  const hasAc = Boolean(input.inverter || shore);
  const hasTransfer = components.some(({ kind }) => kind === 'transfer-switch');
  const { activeConductors, inverterNeutralBond, transferSwitchesAllPoles } = input.acProtection ?? {};
  const acIssues: InstallationIssue[] = [];
  const acIssue = (code: IssueCode, severity: InstallationIssue['severity'] = 'pending') => acIssues.push({ code, severity, target: 'ac' });
  if (hasAc) {
    if (!activeConductors || (hasTransfer && transferSwitchesAllPoles === undefined)
      || (input.inverter && activeConductors === 'line-neutral' && !inverterNeutralBond)) acIssue('ac-architecture-undefined');
    if (input.inverter && activeConductors === 'line-line') acIssue('line-line-inverter-reference');
    if (input.inverter && inverterNeutralBond === 'absent') acIssue('inverter-without-neutral-bond');
    if (hasTransfer && transferSwitchesAllPoles === false) {
      if (activeConductors === 'line-line' || inverterNeutralBond === 'permanent') acIssue('transfer-must-switch-all-poles', 'error');
      else acIssue('transfer-neutral-not-switched');
    }
    issues.push(...acIssues);
  }
  const verifications: VerificationCode[] = [
    'dc-protection-coordination', 'cable-installation', 'battery-bms',
    ...(pvArrays.length > 0 ? ['pv-isolation' as const] : []),
    ...(input.inverter ? ['inverter-fault-current' as const] : []),
    ...(hasAc ? ['ac-shock-protection' as const] : []),
    'equipotential-bonding',
  ];

  for (const { id } of input.loads) {
    if (!assigned.has(id)) issues.push({ code: 'load-without-circuit', severity: 'pending', target: id });
  }
  const dcFuseCodes = connections.flatMap(({ protection }) => (protection !== 'equipment' && protection.device === 'dc-fuse' && protection.code !== 'F7' ? [protection.code] : []));
  const unknownCode = Object.keys(input.manufacturerFuseA ?? {}).find((code) => !dcFuseCodes.includes(code));
  if (unknownCode) throw new RangeError(`Não há fusível "${unknownCode}" para receber o valor do manual.`);
  return {
    systemVoltageV, components, connections, issues, verifications,
    assumptions: { ambientC, maxDropPercent, manufacturerAmpacity: manufacturerAmpacity !== undefined },
    acArchitecture: { status: !hasAc ? 'not-applicable' : acIssues.length > 0 ? 'undefined' : 'informed', ...input.acProtection },
  };
}
