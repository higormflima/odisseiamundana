// Contas das mini calculadoras do curso de sistemas elétricos e das tabelas dos materiais em PDF.
// As premissas estão descritas em docs/curso-sistemas-eletricos.md.

/** Resistividade do cobre a 70 °C, em Ω·mm²/m (0,01724 a 20 °C, corrigida em 0,393%/°C). */
export const COPPER_RESISTIVITY = 0.0206;

/** Queda de tensão máxima recomendada entre dois pontos do sistema, em % (Victron, Wiring Unlimited). */
export const RECOMMENDED_DROP_PERCENT = 2.5;

/**
 * Capacidade de condução de corrente, em A: NBR 5410:2004, Tabela 36, cobre, isolação de PVC a 70 °C,
 * método B1, dois condutores carregados, ambiente a 30 °C.
 */
export const CABLE_AMPACITY = [
  { section: 1.5, amps: 17.5 },
  { section: 2.5, amps: 24 },
  { section: 4, amps: 32 },
  { section: 6, amps: 41 },
  { section: 10, amps: 57 },
  { section: 16, amps: 76 },
  { section: 25, amps: 101 },
  { section: 35, amps: 125 },
  { section: 50, amps: 151 },
  { section: 70, amps: 192 },
  { section: 95, amps: 232 },
] as const;

/** Menor bitola AWG que não é mais fina que a métrica (ex.: 6 mm² → 8 AWG, com 8,37 mm²). */
const AWG_SIZES: Readonly<Record<number, string>> = {
  1.5: '14', 2.5: '12', 4: '10', 6: '8', 10: '6', 16: '4', 25: '2', 35: '1', 50: '1/0', 70: '3/0', 95: '4/0',
};

export function awgFor(section: number): string | undefined {
  return AWG_SIZES[section];
}

/** Fator de correção por temperatura ambiente para PVC (NBR 5410:2004, Tabela 40). */
export const AMBIENT_FACTORS: Readonly<Record<number, number>> = { 30: 1, 40: 0.87, 50: 0.71 };

function positive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function ampHoursToWattHours(ampHours: number, voltage: number): number {
  return ampHours * voltage;
}

export function wattHoursToAmpHours(wattHours: number, voltage: number): number {
  return positive(voltage) ? wattHours / voltage : Number.NaN;
}

export function wattsToAmps(watts: number, voltage: number, efficiency = 1): number {
  return positive(voltage) && positive(efficiency) ? watts / voltage / efficiency : Number.NaN;
}

export interface PanelArrayInput {
  vmp: number;
  imp: number;
  voc: number;
  isc: number;
  /** Coeficiente de temperatura da Voc, em %/°C (valor negativo na ficha técnica). */
  vocCoefficient: number;
  series: number;
  parallel: number;
  minTemperature: number;
}

export interface PanelArrayResult {
  watts: number;
  vmp: number;
  imp: number;
  voc: number;
  isc: number;
  /** Voc do arranjo na temperatura mínima: é este valor que se compara ao limite do controlador. */
  vocCold: number;
}

export function panelArray(input: PanelArrayInput): PanelArrayResult {
  const { series, parallel } = input;
  const coldFactor = 1 + (Math.abs(input.vocCoefficient) / 100) * (25 - input.minTemperature);
  return {
    watts: input.vmp * input.imp * series * parallel,
    vmp: input.vmp * series,
    imp: input.imp * parallel,
    voc: input.voc * series,
    isc: input.isc * parallel,
    vocCold: input.voc * series * Math.max(coldFactor, 1),
  };
}

export interface CableInput {
  current: number;
  /** Distância de ida, em metros; a conta considera ida e volta. */
  length: number;
  voltage: number;
}

export function voltageDrop(input: CableInput & { section: number }): { volts: number; percent: number } {
  const volts = (COPPER_RESISTIVITY * 2 * input.length * input.current) / input.section;
  return { volts, percent: (volts / input.voltage) * 100 };
}

export interface CableSuggestion {
  section: number;
  volts: number;
  percent: number;
  /** Corrente que o cabo suporta na temperatura informada. */
  ampacity: number;
  /** Critério que definiu a bitola. */
  limitedBy: 'drop' | 'ampacity';
}

/** Menor bitola comercial que atende, ao mesmo tempo, à corrente e à queda de tensão; `undefined` se nenhuma atender. */
export function suggestCable(
  input: CableInput & { maxDropPercent?: number; ambient?: number },
): CableSuggestion | undefined {
  if (![input.current, input.length, input.voltage].every(positive)) return undefined;
  const maxDrop = input.maxDropPercent ?? RECOMMENDED_DROP_PERCENT;
  const factor = AMBIENT_FACTORS[input.ambient ?? 30] ?? 1;
  const byAmpacity = CABLE_AMPACITY.findIndex(({ amps }) => amps * factor >= input.current);
  const byDrop = CABLE_AMPACITY.findIndex(({ section }) => voltageDrop({ ...input, section }).percent <= maxDrop);
  if (byAmpacity < 0 || byDrop < 0) return undefined;
  const { section, amps } = CABLE_AMPACITY[Math.max(byAmpacity, byDrop)];
  return {
    section,
    ...voltageDrop({ ...input, section }),
    ampacity: amps * factor,
    limitedBy: byDrop > byAmpacity ? 'drop' : 'ampacity',
  };
}

/** Maior distância de ida, em metros, dentro da queda de tensão; `undefined` se o cabo não suportar a corrente. */
export function maxCableLength(
  { current, section, voltage, maxDropPercent = RECOMMENDED_DROP_PERCENT }:
  { current: number; section: number; voltage: number; maxDropPercent?: number },
): number | undefined {
  const cable = CABLE_AMPACITY.find((entry) => entry.section === section);
  if (!cable || cable.amps < current) return undefined;
  return ((voltage * maxDropPercent) / 100) * section / (COPPER_RESISTIVITY * 2 * current);
}

export interface BatteryLifeInput {
  capacity: number;
  voltage: number;
  /** Profundidade de descarga usada por ciclo, em %. */
  depth: number;
  cycles: number;
  price?: number;
}

export interface BatteryLifeResult {
  usableWattHours: number;
  /** Energia entregue ao longo de toda a vida em ciclos, em kWh. */
  lifetimeKilowattHours: number;
  years: number;
  costPerCycle?: number;
  costPerKilowattHour?: number;
}

export function batteryLife(input: BatteryLifeInput): BatteryLifeResult {
  const usableWattHours = input.capacity * input.voltage * (input.depth / 100);
  const lifetimeKilowattHours = (usableWattHours * input.cycles) / 1000;
  const priced = input.price !== undefined && positive(input.price) && positive(lifetimeKilowattHours);
  return {
    usableWattHours,
    lifetimeKilowattHours,
    years: input.cycles / 365,
    ...(priced ? {
      costPerCycle: input.price! / input.cycles,
      costPerKilowattHour: input.price! / lifetimeKilowattHours,
    } : {}),
  };
}
