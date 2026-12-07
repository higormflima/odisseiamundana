import type { SolarReport } from './report.ts';
import type { SolarCoverage } from './calculations.ts';
import type { Lang } from '../../i18n/config.ts';
import { solarTerm } from '../../i18n/solar.ts';

export type ReportEntry = [label: string, value: string];

/** Texto da sugestão de controladores, compartilhado entre tela, PDF e planilha. */
export function describeChargeControllers(coverage: Pick<SolarCoverage, 'minimumControllerChargeCurrentA' | 'controllerArrayPowerWp' | 'controllerSuggestion' | 'systemVoltageV'>, lang: Lang = 'pt'): {
  minimumPt: string;
  suggestionPt: string;
} {
  const format = (value: number) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'pt-BR', { maximumFractionDigits: 0 }).format(value);
  const { count, unitCurrentA, arrayPowerPerControllerWp } = coverage.controllerSuggestion;
  return {
    minimumPt: lang === 'en'
      ? `${format(Math.ceil(coverage.minimumControllerChargeCurrentA))} A at ${coverage.systemVoltageV} V for ${format(coverage.controllerArrayPowerWp)} Wp of panels`
      : `${format(Math.ceil(coverage.minimumControllerChargeCurrentA))} A em ${coverage.systemVoltageV} V, para ${format(coverage.controllerArrayPowerWp)} Wp de painéis`,
    suggestionPt: count === 1
      ? lang === 'en' ? `1 ${unitCurrentA} A MPPT controller` : `1 controlador MPPT de ${unitCurrentA} A`
      : lang === 'en'
        ? `${count} ${unitCurrentA} A MPPT controllers, each connected to a portion of the panels (about ${format(arrayPowerPerControllerWp)} Wp per controller). Common market controllers go up to 40 A; higher-current models also exist.`
        : `${count} controladores MPPT de ${unitCurrentA} A, cada um ligado a uma parte dos painéis (cerca de ${format(arrayPowerPerControllerWp)} Wp por controlador). Os controladores comuns no mercado vão até 40 A; também existem modelos de corrente maior.`,
  };
}

export interface BatteryBankDescription {
  /** Ex.: "3 baterias de 100 Ah". */
  headline: string;
  /** Ex.: "LiFePO4 de 12,8 V e 100 Ah cada". */
  unitPt: string;
  /** Forma curta da ligação, para espaços pequenos. */
  connectionShortPt: string;
  /** Instrução de ligação com a tensão e a capacidade resultantes. */
  connectionPt: string;
}

/** Descreve o banco em linguagem direta: quantas baterias, de que tipo e como ligá-las. */
export function describeBatteryBank(bank: {
  chemistryLabel: string;
  unitVoltageV: number;
  unitCapacityAh: number;
  seriesCount: number;
  parallelCount: number;
}, lang: Lang = 'pt'): BatteryBankDescription {
  const format = (value: number) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'pt-BR', { maximumFractionDigits: 2 }).format(value);
  const total = bank.seriesCount * bank.parallelCount;
  const bankVoltage = `${format(bank.unitVoltageV * bank.seriesCount)} V`;
  const bankCapacity = `${format(bank.unitCapacityAh * bank.parallelCount)} Ah`;
  const headline = lang === 'en'
    ? `${total} ${total === 1 ? 'battery' : 'batteries'} at ${format(bank.unitCapacityAh)} Ah`
    : `${total} ${total === 1 ? 'bateria' : 'baterias'} de ${format(bank.unitCapacityAh)} Ah`;
  const unitPt = lang === 'en'
    ? `${bank.chemistryLabel}, ${format(bank.unitVoltageV)} V and ${format(bank.unitCapacityAh)} Ah${total === 1 ? '' : ' each'}`
    : `${bank.chemistryLabel} de ${format(bank.unitVoltageV)} V e ${format(bank.unitCapacityAh)} Ah ${total === 1 ? '' : 'cada'}`.trim();
  if (total === 1) {
    return { headline, unitPt, connectionShortPt: lang === 'en' ? 'single battery' : 'bateria única', connectionPt: lang === 'en' ? `A single battery, with no inter-battery connection: the bank is ${bankVoltage} and ${bankCapacity}.` : `Uma única bateria, sem ligação entre baterias: o banco tem ${bankVoltage} e ${bankCapacity}.` };
  }
  if (bank.seriesCount === 1) {
    return {
      headline,
      unitPt,
      connectionShortPt: lang === 'en' ? 'connected in parallel' : 'ligadas em paralelo',
      connectionPt: lang === 'en' ? `Parallel connection (positive to positive, negative to negative): voltage remains ${bankVoltage} and capacities add up to form a ${bankCapacity} bank.` : `Ligação em paralelo (positivo com positivo, negativo com negativo): a tensão continua ${bankVoltage} e as capacidades se somam, formando um banco de ${bankCapacity}.`,
    };
  }
  if (bank.parallelCount === 1) {
    return {
      headline,
      unitPt,
      connectionShortPt: lang === 'en' ? 'connected in series' : 'ligadas em série',
      connectionPt: lang === 'en' ? `Series connection (positive of one to negative of the next): voltages add up to ${bankVoltage}, while capacity remains ${bankCapacity}.` : `Ligação em série (positivo de uma no negativo da seguinte): as tensões se somam, formando ${bankVoltage}, e a capacidade continua ${bankCapacity}.`,
    };
  }
  return {
    headline,
    unitPt,
    connectionShortPt: lang === 'en' ? `${bank.parallelCount} strings of ${bank.seriesCount} in series, connected in parallel` : `${bank.parallelCount} conjuntos de ${bank.seriesCount} em série, ligados em paralelo`,
    connectionPt: lang === 'en' ? `Series-parallel connection: build ${bank.parallelCount} strings with ${bank.seriesCount} batteries in series each (each string is ${bankVoltage}) and connect the strings in parallel to form a ${bankVoltage}, ${bankCapacity} bank.` : `Ligação mista: monte ${bank.parallelCount} conjuntos com ${bank.seriesCount} baterias em série cada (cada conjunto tem ${bankVoltage}) e ligue os conjuntos em paralelo, formando um banco de ${bankVoltage} e ${bankCapacity}.`,
  };
}

export interface SolarReportDocument {
  lang: Lang;
  title: string;
  identification: ReportEntry[];
  summary: Array<{ label: string; value: string; detail: string }>;
  loads: Array<{
    name: string;
    detail: string;
    category: string;
    supply: string;
    quantity: string;
    quantityValue: number;
    basis: string;
    energy: string;
    energyWhPerDay: number;
  }>;
  consumption: ReportEntry[];
  /** Mesmos itens de `consumption`, em Wh/dia numéricos, para a planilha. */
  consumptionWh: Array<[label: string, whPerDay: number]>;
  excludedLoadsNote: string;
  battery: ReportEntry[];
  inverter: ReportEntry[];
  inverterNote: string;
  solar: ReportEntry[];
  solarNote: string;
  notes: string[];
  warnings: string[];
  disclaimer: string;
}

export function presentSolarReport(
  report: SolarReport,
  excludedLoads: string[],
  usesMaximumInverterEfficiency: boolean,
): SolarReportDocument {
  const lang = report.lang;
  const tr = (pt: string, en: string) => solarTerm(lang, pt, en);
  const format = (value: number, maximumFractionDigits = 2) =>
    new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'pt-BR', { maximumFractionDigits }).format(value);
  const energy = (value: number) => `${format(value)} Wh`;
  const dailyEnergy = (value: number) => `${energy(value)}${tr('/dia', '/day')}`;
  const bank = report.batteryConfiguration;
  const battery = report.battery;
  const consumption = report.consumption;
  const inverter = report.inverter;
  const chemistry = battery.chemistry === 'lifepo4' ? 'LiFePO4' : battery.chemistry === 'agm' ? 'AGM' : tr('Chumbo-ácido', 'Lead-acid');
  const bankDescription = describeBatteryBank({
    chemistryLabel: chemistry,
    unitVoltageV: bank.unitVoltageV,
    unitCapacityAh: bank.unitCapacityAh,
    seriesCount: bank.seriesCount,
    parallelCount: bank.parallelCount,
  }, lang);
  const autonomy = `${format(battery.autonomyDays)} ${battery.autonomyDays === 1 ? tr('dia', 'day') : tr('dias', 'days')}`;
  const outputVoltage = report.inverterOutputVoltageV === null ? tr('Não informada', 'Not provided') : `${report.inverterOutputVoltageV} V AC`;

  const batteryEntries: ReportEntry[] = [
    [tr('Referência de bateria', 'Battery reference'), bank.profileLabelPt],
    [tr('Capacidade mínima calculada', 'Calculated minimum capacity'), tr(`${format(battery.nominalCapacityAh)} Ah · ${energy(battery.nominalCapacityWh)} no banco de ${report.systemVoltageV} V`, `${format(battery.nominalCapacityAh)} Ah · ${energy(battery.nominalCapacityWh)} in the ${report.systemVoltageV} V bank`)],
    [tr('Energia necessária para a autonomia', 'Energy required for autonomy'), energy(battery.usableCapacityWh)],
    [tr('Capacidade de cada unidade', 'Capacity of each unit'), `${format(bank.unitVoltageV)} V · ${format(bank.unitCapacityAh)} Ah`],
    [tr('Quantidade por capacidade', 'Quantity by capacity'), bank.withinKnownLimit ? `${bankDescription.headline} — ${bankDescription.unitPt}` : tr('Não recomendada: o limite publicado de unidades em paralelo foi excedido.', 'Not recommended: the published parallel-unit limit was exceeded.')],
    ...(bank.withinKnownLimit ? [[tr('Como ligar as baterias', 'How to connect the batteries'), bankDescription.connectionPt]] satisfies ReportEntry[] : []),
    [tr('Profundidade de descarga (DoD)', 'Depth of discharge (DoD)'), tr(`${format(battery.depthOfDischarge * 100)}% da capacidade nominal`, `${format(battery.depthOfDischarge * 100)}% of nominal capacity`)],
    [tr('Como a capacidade foi estimada', 'How capacity was estimated'), `${dailyEnergy(battery.dailyEnergyAtBatteryBusWh)} × ${autonomy} ÷ ${format(battery.depthOfDischarge * 100)}% DoD${battery.dischargeEfficiency === undefined ? '' : ` ÷ ${format(battery.dischargeEfficiency * 100)}% ${tr('de eficiência de descarga', 'discharge efficiency')}`} = ${energy(battery.nominalCapacityWh)} ${tr('nominais', 'nominal')}.`],
  ];
  if (battery.capacityBasis === 'published-discharge') {
    batteryEntries.push([tr('Energia utilizável aproximada por unidade', 'Approximate usable energy per unit'), tr(`${energy(bank.unitVoltageV * bank.unitCapacityAh * battery.depthOfDischarge)} no DoD escolhido`, `${energy(bank.unitVoltageV * bank.unitCapacityAh * battery.depthOfDischarge)} at the selected DoD`)]);
  }

  const solar = report.solar;
  const consumptionWh: Array<[string, number]> = [
    [tr('Equipamentos DC', 'DC equipment'), consumption.dcLoadsWhPerDay],
    ...(consumption.dcConverterLossWhPerDay > 0
      ? [[tr('Perdas no conversor 24→12 V', '24→12 V converter losses'), consumption.dcConverterLossWhPerDay]] satisfies Array<[string, number]>
      : []),
    ...(inverter ? [
      [tr('Equipamentos AC, antes das perdas', 'AC equipment, before losses'), consumption.acLoadsWhPerDay],
      [tr('Perdas estimadas no inversor', 'Estimated inverter losses'), consumption.inverterInputWhPerDay - consumption.acLoadsWhPerDay],
      [tr('Inversor ligado sem carga', 'Inverter on at no load'), consumption.inverterStandbyWhPerDay],
    ] satisfies Array<[string, number]> : []),
    [tr('Total exigido da bateria', 'Total required from battery'), consumption.totalAtBatteryBusWhPerDay],
  ];
  const percent = (value: number) => `${format(value * 100, 1)}%`;
  const coverageLabel = (fraction: number) => fraction >= 1 ? tr('100% ou mais', '100% or more') : percent(fraction);
  const solarEntries: ReportEntry[] = solar ? [
    [tr('Local / insolação usada', 'Location / irradiation used'), `${solar.countryLabelPt} · ${format(solar.peakSunHours, 3)} ${tr('HSP/dia', 'PSH/day')}`],
    [tr('Potência ideal de painéis', 'Ideal panel power'), tr(`${format(Math.ceil(solar.idealArrayPowerWp))} Wp para repor 100% do consumo diário`, `${format(Math.ceil(solar.idealArrayPowerWp))} Wp to replace 100% of daily consumption`)],
    ...(solar.availableArrayPowerWp === undefined ? [] : [
      [tr('Potência que cabe no veículo', 'Panel power that fits the vehicle'), `${format(solar.availableArrayPowerWp)} Wp`],
      ...(solar.availableArrayPowerWp > solar.idealArrayPowerWp
        ? [[tr('Potência recomendada para instalar', 'Recommended installation power'), tr(`${format(Math.ceil(solar.idealArrayPowerWp))} Wp: o espaço disponível comporta mais do que o consumo exige`, `${format(Math.ceil(solar.idealArrayPowerWp))} Wp: available space accommodates more than consumption requires`)]] satisfies ReportEntry[]
        : []),
      [tr('Geração estimada', 'Estimated generation'), tr(`${dailyEnergy(solar.estimatedGenerationWhPerDay ?? 0)} disponíveis para as cargas`, `${dailyEnergy(solar.estimatedGenerationWhPerDay ?? 0)} available to loads`)],
      [tr('Cobertura do consumo', 'Consumption coverage'), coverageLabel(solar.coverageFraction ?? 0)],
      [tr('Déficit diário', 'Daily deficit'), (solar.deficitWhPerDay ?? 0) > 0 ? tr(`${dailyEnergy(solar.deficitWhPerDay ?? 0)} a repor por outra fonte`, `${dailyEnergy(solar.deficitWhPerDay ?? 0)} to be supplied by another source`) : tr('Sem déficit com a HSP informada', 'No deficit at the entered PSH')],
    ] satisfies ReportEntry[]),
    [tr('Controlador de carga (MPPT): corrente mínima', 'Charge controller (MPPT): minimum current'), describeChargeControllers(solar, lang).minimumPt],
    [tr('Controlador sugerido', 'Suggested controller'), describeChargeControllers(solar, lang).suggestionPt],
    [tr('Fatores de perda usados', 'Loss factors used'), tr(`Módulos (Red1) ${format(solar.moduleDeratingFactor)} · sistema (Red2) ${format(solar.systemDeratingFactor)} · eficiência global da bateria ${percent(solar.batteryRoundTripEfficiency)}`, `Modules (Red1) ${format(solar.moduleDeratingFactor)} · system (Red2) ${format(solar.systemDeratingFactor)} · overall battery efficiency ${percent(solar.batteryRoundTripEfficiency)}`)],
    [tr('Como a potência foi estimada', 'How power was estimated'), `${dailyEnergy(solar.dailyEnergyAtBatteryBusWh)} ÷ ${percent(solar.batteryRoundTripEfficiency)} ÷ (${format(solar.peakSunHours, 3)} h × ${format(solar.moduleDeratingFactor)} × ${format(solar.systemDeratingFactor)}) = ${format(solar.idealArrayPowerWp, 0)} Wp`],
  ] : [];
  const solarNote = !solar
    ? ''
    : solar.deficitWhPerDay !== undefined && solar.deficitWhPerDay > 0
      ? tr('O déficit pode ser reposto pelo alternador (com carregador DC-DC), por tomada externa ou com redução do consumo. Em dias nublados a geração cai, e a autonomia do banco cobre esse intervalo.', 'The deficit can be supplied by the alternator (with a DC-DC charger), shore power, or reduced consumption. On cloudy days generation falls, and bank autonomy covers that interval.')
      : tr('Valores para a HSP informada. Em dias nublados ou meses de pouco sol a geração cai; a autonomia do banco cobre esse intervalo.', 'Values use the entered PSH. On cloudy days or low-sun months generation falls; bank autonomy covers that interval.');

  return {
    lang,
    title: report.projectName || tr('Guia do sistema elétrico', 'Electrical system guide'),
    identification: [
      [tr('Veículo', 'Vehicle'), report.vehicleLabelPt],
      [tr('Tensão do banco', 'Bank voltage'), `${report.systemVoltageV} V DC`],
      ...(solar ? [[tr('Local / insolação de referência', 'Location / reference irradiation'), `${solar.countryLabelPt} · ${format(solar.peakSunHours, 3)} ${tr('HSP/dia', 'PSH/day')}`]] satisfies ReportEntry[] : []),
      [tr('Gerado em', 'Generated on'), report.generatedAt],
      [tr('Versão da calculadora', 'Calculator version'), report.applicationVersion],
    ],
    summary: [
      { label: tr('Consumo diário da bateria', 'Daily battery consumption'), value: dailyEnergy(consumption.totalAtBatteryBusWhPerDay), detail: tr(`${format(consumption.totalAtBatteryBusWhPerDay / 1000, 3)} kWh/dia, incluindo as perdas do inversor informadas.`, `${format(consumption.totalAtBatteryBusWhPerDay / 1000, 3)} kWh/day, including the entered inverter losses.`) },
      { label: tr('Autonomia desejada', 'Desired autonomy'), value: autonomy, detail: tr('Sem reposição de energia durante esse período.', 'No energy replenishment during this period.') },
      { label: tr('Banco estimado', 'Estimated bank'), value: bank.withinKnownLimit ? bankDescription.headline : tr('Rever configuração', 'Review configuration'), detail: bank.withinKnownLimit ? `${bankDescription.unitPt}. ${bankDescription.connectionPt} ${tr('Estimativa por capacidade; confira a montagem no manual da bateria.', 'Capacity-based estimate; check the arrangement in the battery manual.')}` : tr('A quantidade calculada excede o limite publicado de paralelos.', 'The calculated quantity exceeds the published parallel limit.') },
      { label: tr('Inversor: potência contínua mínima', 'Inverter: minimum continuous power'), value: inverter ? `${format(inverter.minimumContinuousPowerW)} W` : tr('Não necessário', 'Not required'), detail: inverter ? tr('Para as cargas AC marcadas como simultâneas. Confirme também a partida dos aparelhos.', 'For AC loads marked as simultaneous. Also confirm appliance startup requirements.') : tr('As cargas selecionadas usam apenas corrente contínua (DC).', 'The selected loads use direct current (DC) only.') },
      ...(solar ? [solar.coverageFraction === undefined
        ? { label: tr('Painéis solares', 'Solar panels'), value: `${format(Math.ceil(solar.idealArrayPowerWp))} Wp`, detail: tr('Potência ideal para repor o consumo diário com a HSP informada.', 'Ideal power to replace daily consumption at the entered PSH.') }
        : { label: tr('Cobertura solar', 'Solar coverage'), value: coverageLabel(solar.coverageFraction), detail: tr(`${format(solar.availableArrayPowerWp ?? 0)} Wp no veículo; o ideal seria ${format(Math.ceil(solar.idealArrayPowerWp))} Wp.`, `${format(solar.availableArrayPowerWp ?? 0)} Wp on the vehicle; ideal power would be ${format(Math.ceil(solar.idealArrayPowerWp))} Wp.`) }] : []),
    ],
    loads: report.loads.map((load) => ({
      name: load.name,
      detail: `${load.categoryLabelPt} · ${load.supply.toUpperCase()} · ${load.originLabelPt}`,
      category: load.categoryLabelPt,
      supply: load.supply.toUpperCase(),
      quantity: String(load.quantity),
      quantityValue: load.quantity,
      basis: load.basisSummaryPt,
      energy: dailyEnergy(load.energyWhPerDay),
      energyWhPerDay: load.energyWhPerDay,
    })),
    consumption: consumptionWh.map(([label, value]) => [label, dailyEnergy(value)]),
    consumptionWh,
    excludedLoadsNote: excludedLoads.length
      ? tr(`Não incluídos por incompatibilidade com a tensão do banco: ${excludedLoads.join('; ')}.`, `Excluded because of incompatibility with bank voltage: ${excludedLoads.join('; ')}.`)
      : '',
    battery: batteryEntries,
    inverter: inverter ? [
      ...(report.inverterRatedPowerW === undefined ? [] : [[tr('Potência contínua escolhida', 'Selected continuous power'), `${format(report.inverterRatedPowerW)} W`]] satisfies ReportEntry[]),
      [tr('Potência contínua mínima', 'Minimum continuous power'), `${format(inverter.minimumContinuousPowerW)} W`],
      [tr('Pico mínimo com os dados informados', 'Minimum peak with entered data'), `${format(inverter.minimumPeakPowerW)} W`],
      [tr('Tensão de saída escolhida', 'Selected output voltage'), outputVoltage],
      [tr('Corrente estimada no banco', 'Estimated bank current'), tr(`${format(inverter.minimumContinuousBatteryCurrentA)} A contínuos · ${format(inverter.minimumPeakBatteryCurrentA)} A de pico`, `${format(inverter.minimumContinuousBatteryCurrentA)} A continuous · ${format(inverter.minimumPeakBatteryCurrentA)} A peak`)],
      [tr('Eficiência usada no cálculo', 'Efficiency used in calculation'), `${format(report.inverterEfficiency * 100)}%`],
      [tr('Funcionamento sem carga', 'No-load operation'), tr(`${format(report.inverterStandbyPowerW)} W por ${format(report.inverterStandbyHoursPerDay)} h/dia`, `${format(report.inverterStandbyPowerW)} W for ${format(report.inverterStandbyHoursPerDay)} h/day`)],
    ] : [[tr('Para as cargas selecionadas', 'For the selected loads'), tr('Não é necessário inversor: todos os equipamentos usam DC.', 'No inverter is required: all equipment uses DC.')]],
    inverterNote: inverter
      ? tr('As potências são mínimos calculados, não a indicação de um modelo. Sem dados de partida de todos os aparelhos, o pico não confirma que eles conseguirão ligar. Confira a tensão dos equipamentos, a forma de onda e os limites da bateria antes da compra.', 'These power values are calculated minimums, not a model recommendation. Without startup data for every appliance, peak power does not confirm they can start. Check equipment voltage, waveform and battery limits before purchase.')
      : '',
    solar: solarEntries,
    solarNote,
    notes: [
      ...report.calculationNotes,
    ],
    warnings: [
      ...report.warnings,
      ...(excludedLoads.length ? [tr('Há equipamentos selecionados que não entraram no consumo. Confira a lista de exclusões antes de usar a estimativa.', 'Some selected equipment was excluded from consumption. Check the exclusion list before using the estimate.')] : []),
      ...(usesMaximumInverterEfficiency && inverter ? [tr('A eficiência do perfil Victron SUN é máxima; o rendimento real varia com a carga.', 'The Victron SUN profile efficiency is maximum; actual efficiency varies with load.')] : []),
    ],
    disclaimer: tr('Este guia é um ponto de partida, não um projeto executivo. Antes da instalação, peça a revisão de um profissional qualificado, considerando as fichas dos equipamentos, as condições reais de montagem e as normas brasileiras aplicáveis.', 'This guide is a starting point, not an executive design. Before installation, have a qualified professional review it, considering equipment datasheets, actual installation conditions and applicable regulations.'),
  };
}
