import {
  calculateBatteryCapacity,
  calculateDailyConsumption,
  calculateInverterSizing,
  calculateSolarCoverage,
} from './calculations.ts';
import type { BatteryCapacityParameters, DailyConsumption, ElectricalLoad, InverterSizing, SolarCoverage } from './calculations.ts';
import type { Lang } from '../../i18n/config.ts';
import { solarTerm } from '../../i18n/solar.ts';

export interface SolarReportLoadInput {
  name: string;
  categoryLabelPt: string;
  originLabelPt: string;
  load: ElectricalLoad;
}

export interface SolarReportSolarInput {
  countryLabelPt: string;
  peakSunHours: number;
  moduleDeratingFactor: number;
  systemDeratingFactor: number;
  batteryRoundTripEfficiency: number;
  availableArrayPowerWp?: number;
}

export interface SolarReportInput {
  lang?: Lang;
  projectName: string;
  generatedAt: string;
  applicationVersion: string;
  vehicleLabelPt: string;
  systemVoltageV: 12 | 24;
  loads: SolarReportLoadInput[];
  /** O relatório acompanha o diagrama elétrico preliminar. */
  diagram?: boolean;
  /** Estimativa solar opcional; ausente quando o usuário não pede painéis. */
  solar?: SolarReportSolarInput;
  inverter: {
    ratedPowerW?: number;
    efficiency: number;
    standbyPowerW: number;
    standbyHoursPerDay: number;
    outputVoltageV: number | null;
  };
  battery: BatteryCapacityParameters & {
    nominalVoltageV: number;
    chargeVoltageV?: number;
    dischargeCutoffVoltageV?: number;
  };
  autonomyDays: number;
  unitCapacityAh: number;
  unitVoltageV: number;
  maxParallelBatteries?: number;
  batteryProfileLabelPt: string;
}

export interface SolarReportLoad {
  id: string;
  name: string;
  categoryLabelPt: string;
  originLabelPt: string;
  supply: 'dc' | 'ac';
  quantity: number;
  basisSummaryPt: string;
  energyWhPerDay: number;
}

export interface SolarReport {
  lang: Lang;
  projectName: string;
  generatedAt: string;
  applicationVersion: string;
  vehicleLabelPt: string;
  systemVoltageV: 12 | 24;
  loads: SolarReportLoad[];
  solar?: SolarCoverage & { countryLabelPt: string };
  consumption: DailyConsumption;
  battery: ReturnType<typeof calculateBatteryCapacity>;
  batteryConfiguration: {
    unitVoltageV: number;
    unitCapacityAh: number;
    seriesCount: number;
    parallelCount: number;
    totalCount: number;
    maxParallelBatteries?: number;
    withinKnownLimit: boolean;
    profileLabelPt: string;
    chargeEfficiency?: number;
    chargeVoltageV?: number;
    dischargeCutoffVoltageV?: number;
  };
  inverter: InverterSizing | undefined;
  inverterRatedPowerW?: number;
  inverterOutputVoltageV: number | null;
  inverterEfficiency: number;
  inverterStandbyPowerW: number;
  inverterStandbyHoursPerDay: number;
  warnings: string[];
  calculationNotes: string[];
}

function describeLoadBasis(load: ElectricalLoad, lang: Lang): string {
  const displayNumber = (value: number) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'pt-BR', { maximumFractionDigits: 2 }).format(value);
  const tr = (pt: string, en: string) => solarTerm(lang, pt, en);
  const basis = load.basis;
  switch (basis.kind) {
    case 'power-time':
      return `${displayNumber(basis.powerW)} W × ${basis.hoursPerDay > 0 && basis.hoursPerDay < 1 ? `${displayNumber(basis.hoursPerDay * 60)} ${tr('min/dia', 'min/day')}` : `${displayNumber(basis.hoursPerDay)} ${tr('h/dia', 'h/day')}`}`;
    case 'average-power-24h':
      return `${displayNumber(basis.averagePowerW)} W ${tr('médios', 'average')} × 24 ${tr('h/dia', 'h/day')}`;
    case 'compressor-cycle':
      return `${displayNumber(basis.runningPowerW)} W × ${displayNumber(basis.operatingWindowHoursPerDay)} ${tr('h/dia', 'h/day')} × ${displayNumber(basis.dutyCycle * 100)}%`;
    case 'daily-energy':
      return tr(`${displayNumber(basis.energyWhPerDay)} Wh/dia informado`, `${displayNumber(basis.energyWhPerDay)} Wh/day entered`);
    case 'current-time':
      return `${displayNumber(basis.currentA)} A × ${displayNumber(basis.voltageV)} V × ${displayNumber(basis.hoursPerDay)} ${tr('h/dia', 'h/day')}`;
    case 'monthly-energy':
      return tr(`${displayNumber(basis.energyKWhPerMonth)} kWh/mês ÷ 30 dias`, `${displayNumber(basis.energyKWhPerMonth)} kWh/month ÷ 30 days`);
    case 'amp-hours-per-day':
      return `${displayNumber(basis.ampHoursPerDay)} ${tr('Ah/dia', 'Ah/day')} × ${displayNumber(basis.voltageV)} V`;
  }
}

export function buildSolarReport(input: SolarReportInput): SolarReport {
  const lang = input.lang ?? 'pt';
  const tr = (pt: string, en: string) => solarTerm(lang, pt, en);
  const displayNumber = (value: number) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'pt-BR', { maximumFractionDigits: 2 }).format(value);
  if (input.inverter.ratedPowerW !== undefined
    && (!Number.isFinite(input.inverter.ratedPowerW) || input.inverter.ratedPowerW <= 0)) {
    throw new RangeError(tr('Informe uma potência do inversor maior que zero.', 'Enter an inverter power greater than zero.'));
  }
  if (!Number.isFinite(input.unitCapacityAh) || input.unitCapacityAh <= 0
    || !Number.isFinite(input.unitVoltageV) || input.unitVoltageV <= 0) {
    throw new RangeError(tr('Informe tensão e capacidade por bateria maiores que zero.', 'Enter battery voltage and capacity greater than zero.'));
  }
  const loads = input.loads.map((item) => item.load);
  const consumption = calculateDailyConsumption(
    loads,
    input.systemVoltageV,
    input.inverter.efficiency,
    input.inverter.standbyPowerW,
    input.inverter.standbyHoursPerDay,
  );
  const battery = calculateBatteryCapacity(
    consumption.totalAtBatteryBusWhPerDay,
    input.autonomyDays,
    input.systemVoltageV,
    input.battery,
  );
  const seriesCount = input.battery.chemistry === 'lifepo4'
    ? 1
    : input.systemVoltageV / input.unitVoltageV;
  if (!Number.isInteger(seriesCount) || seriesCount < 1) {
    throw new RangeError(tr('A tensão por bateria não forma uma configuração compatível com o banco.', 'The battery voltage does not form a configuration compatible with the bank.'));
  }
  const parallelCount = Math.ceil(battery.nominalCapacityAh / input.unitCapacityAh);
  const hasAcLoads = loads.some((load) => load.supply === 'ac');
  const inverter = hasAcLoads
    ? calculateInverterSizing(loads, input.systemVoltageV, input.inverter.efficiency, input.battery)
    : undefined;
  const energyByLoadId = new Map(consumption.loads.map((item) => [item.id, item.applianceEnergyWhPerDay]));
  const reportLoads = input.loads.map(({ load, ...item }) => ({
    id: load.id,
    name: item.name,
    categoryLabelPt: item.categoryLabelPt,
    originLabelPt: item.originLabelPt,
    supply: load.supply,
    quantity: load.quantity,
    basisSummaryPt: describeLoadBasis(load, lang),
    energyWhPerDay: energyByLoadId.get(load.id) ?? 0,
  }));
  const withinKnownLimit = input.maxParallelBatteries === undefined
    || parallelCount <= input.maxParallelBatteries;
  const solar = input.solar ? {
    countryLabelPt: input.solar.countryLabelPt,
    ...calculateSolarCoverage({
      dailyEnergyAtBatteryBusWh: consumption.totalAtBatteryBusWhPerDay,
      peakSunHours: input.solar.peakSunHours,
      moduleDeratingFactor: input.solar.moduleDeratingFactor,
      systemDeratingFactor: input.solar.systemDeratingFactor,
      batteryRoundTripEfficiency: input.solar.batteryRoundTripEfficiency,
      systemVoltageV: input.systemVoltageV,
      availableArrayPowerWp: input.solar.availableArrayPowerWp,
    }),
  } : undefined;
  const warnings = [
    ...(inverter && input.inverter.ratedPowerW !== undefined && inverter.minimumContinuousPowerW > input.inverter.ratedPowerW
      ? [tr(`A potência contínua escolhida para o inversor (${displayNumber(input.inverter.ratedPowerW)} W) é menor que a exigida pelas cargas simultâneas (${displayNumber(inverter.minimumContinuousPowerW)} W). Escolha um inversor maior ou reduza a simultaneidade.`, `The selected continuous inverter power (${displayNumber(input.inverter.ratedPowerW)} W) is lower than required by simultaneous loads (${displayNumber(inverter.minimumContinuousPowerW)} W). Choose a larger inverter or reduce simultaneity.`)]
      : []),
    ...(inverter?.compatibility === 'exceeds-known-limits'
      ? [tr('A corrente calculada do inversor excede um limite de descarga informado para a bateria/BMS.', 'The calculated inverter current exceeds a specified battery/BMS discharge limit.')]
      : []),
    ...(!withinKnownLimit
      ? [tr(`A quantidade em paralelo calculada (${parallelCount}) excede o limite publicado de ${input.maxParallelBatteries}; não há recomendação de configuração.`, `The calculated parallel quantity (${parallelCount}) exceeds the published limit of ${input.maxParallelBatteries}; no configuration is recommended.`)]
      : []),
  ];

  return {
    lang,
    projectName: input.projectName,
    generatedAt: input.generatedAt,
    applicationVersion: input.applicationVersion,
    vehicleLabelPt: input.vehicleLabelPt,
    systemVoltageV: input.systemVoltageV,
    loads: reportLoads,
    solar,
    consumption,
    battery,
    batteryConfiguration: {
      unitVoltageV: input.unitVoltageV,
      unitCapacityAh: input.unitCapacityAh,
      seriesCount,
      parallelCount,
      totalCount: seriesCount * parallelCount,
      maxParallelBatteries: input.maxParallelBatteries,
      withinKnownLimit,
      profileLabelPt: input.batteryProfileLabelPt,
      ...(input.battery.capacityBasis === 'published-discharge' ? {} : { chargeEfficiency: input.battery.chargeEfficiency }),
      chargeVoltageV: input.battery.chargeVoltageV,
      dischargeCutoffVoltageV: input.battery.dischargeCutoffVoltageV,
    },
    inverter,
    inverterRatedPowerW: input.inverter.ratedPowerW,
    inverterOutputVoltageV: input.inverter.outputVoltageV,
    inverterEfficiency: input.inverter.efficiency,
    inverterStandbyPowerW: input.inverter.standbyPowerW,
    inverterStandbyHoursPerDay: input.inverter.standbyHoursPerDay,
    warnings,
    calculationNotes: [
      tr('Consumo da bateria: soma dos equipamentos DC, dos equipamentos AC com as perdas do inversor e do consumo do inversor ligado sem carga.', 'Battery consumption: sum of DC equipment, AC equipment with inverter losses, and inverter consumption while on without load.'),
      ...(consumption.dcConverterLossWhPerDay > 0
        ? [tr('Conversor 24→12 V: a energia dos aparelhos de 12 V é dividida pela eficiência informada do conversor; o consumo sem carga do conversor não foi incluído.', '24→12 V converter: 12 V appliance energy is divided by the entered converter efficiency; converter no-load consumption was not included.')]
        : []),
      battery.capacityBasis === 'published-discharge'
        ? tr(`Capacidade publicada: usamos a descarga da referência ${battery.chemistry === 'agm' ? 'Rolls S12-230AGM-RE' : 'Freedom DF4100'} em C20 a 25 °C. A energia em Wh é aproximada; não foi presumida eficiência de 100%. Valores editados precisam corresponder à bateria escolhida.`, `Published capacity: we use the ${battery.chemistry === 'agm' ? 'Rolls S12-230AGM-RE' : 'Freedom DF4100'} discharge reference at C20 and 25 °C. Wh energy is approximate; 100% efficiency was not assumed. Edited values must match the selected battery.`)
        : tr('Capacidade do banco: consideramos o consumo diário, a autonomia, a profundidade de descarga (DoD) e a eficiência de descarga informada.', 'Bank capacity: we consider daily consumption, autonomy, depth of discharge (DoD), and the entered discharge efficiency.'),
      ...(battery.capacityBasis === 'published-discharge' ? [
        battery.chemistry === 'agm'
          ? tr('DoD inicial de 50%: segue a orientação geral da Rolls para equilibrar capacidade e vida útil em sistemas off-grid; não é um limite máximo específico deste modelo.', 'Initial 50% DoD: follows Rolls’ general guidance for balancing capacity and service life in off-grid systems; it is not a model-specific maximum.')
          : tr('DoD inicial de 20%: é a condição de vida útil publicada pela Freedom, não o limite máximo de descarga.', 'Initial 20% DoD: this is Freedom’s published service-life condition, not the maximum discharge limit.'),
      ] : []),
      tr('Autonomia real: temperatura, envelhecimento, regime de descarga e perdas da instalação podem reduzir o tempo disponível. A contagem por capacidade não aprova a montagem em série/paralelo.', 'Actual autonomy: temperature, aging, discharge rate and installation losses can reduce available time. Capacity-based counting does not validate the series/parallel arrangement.'),
      ...(inverter ? [
        tr('Inversor: usamos apenas as cargas AC marcadas como simultâneas e os picos informados. A escolha final também depende dos limites de descarga da bateria e da duração das partidas.', 'Inverter: we use only AC loads marked as simultaneous and the entered startup peaks. Final selection also depends on battery discharge limits and startup duration.'),
      ] : []),
      ...(solar ? [
        tr('Energia solar: método do mês crítico do Manual de Engenharia para Sistemas Fotovoltaicos (CRESESB/CEPEL, 2014), com a HSP informada. Médias anuais escondem os meses de pouco sol; para uso no inverno, informe a HSP do mês mais crítico do local.', 'Solar energy: critical-month method from the Photovoltaic Systems Engineering Manual (CRESESB/CEPEL, 2014), using the entered PSH. Annual averages hide low-sun months; for winter use, enter the local critical-month PSH.'),
        tr('Controlador de carga: a corrente mínima é uma estimativa conservadora (potência nominal dos painéis ÷ tensão do banco). Confira na ficha do controlador e dos painéis a tensão máxima de entrada, sobretudo em dias frios, quando a tensão dos módulos aumenta.', 'Charge controller: minimum current is a conservative estimate (panel nominal power ÷ bank voltage). Check maximum input voltage on the controller and panel datasheets, especially on cold days when module voltage rises.'),
      ] : []),
      input.diagram ? tr('Cabos, fusíveis e disjuntores: os valores aparecem só no diagrama elétrico preliminar e precisam da revisão de um profissional habilitado. Energia e tempo de recarga não foram calculados.', 'Cables, fuses and breakers: the values appear only in the preliminary electrical diagram and must be reviewed by a qualified professional. Recharge energy and time were not calculated.') : tr(`Fora deste guia: ${solar ? '' : 'painéis, controlador, '}carregadores, cabos, proteções e energia/tempo de recarga não foram dimensionados aqui. Esses itens precisam do projeto da instalação e das normas brasileiras aplicáveis ao veículo.`, `Outside this guide: ${solar ? '' : 'panels, controller, '}chargers, cables, protections, and recharge energy/time were not sized here. These items require the installation design and applicable vehicle regulations.`),
    ],
  };
}
