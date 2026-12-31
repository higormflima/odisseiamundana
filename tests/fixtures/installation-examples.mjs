// Exemplos resolvidos de docs/regras-diagrama-eletrico.pt-BR.md. Os equipamentos dos exemplos 2 e 3 são hipotéticos.

const dc = (id, powerW, quantity = 1) => ({
  id, supply: 'dc', quantity, simultaneous: true, basis: { kind: 'power-time', powerW, hoursPerDay: 2 },
});
const ac = (id, ratedPowerW) => ({
  id, supply: 'ac', quantity: 1, simultaneous: true, ratedPowerW, basis: { kind: 'power-time', powerW: ratedPowerW, hoursPerDay: 1 },
});

/** Painel do exemplo do curso (275 Wp); o fusível máximo é hipotético. */
export const courseModule = { powerWp: 275, vocV: 38, vmpV: 31, iscA: 9.45, impA: 8.88, vocCoefficient: -0.31, maxSeriesFuseA: 15 };

const loads = [dc('fridge', 84), dc('pump', 75), dc('spots', 3, 7)];
const dcCircuits = [
  { name: 'Geladeira', loadIds: ['fridge'], lengthM: 5 },
  { name: 'Bomba', loadIds: ['pump'], lengthM: 4 },
  { name: 'Spots de LED', loadIds: ['spots'], lengthM: 6 },
];

/** Cada trecho sozinho, exceto os circuitos do quadro, que dividem o mesmo conduto. */
const grouped = (codes, circuits = 1) => ({
  ...Object.fromEntries(codes.map((code) => [code, 1])), 'F6.1': circuits, 'F6.2': circuits, 'F6.3': circuits,
});

export const examples = {
  /** Mesmos trechos da tabela da aula 3 do curso, sem dados do banco nem do inversor. */
  basic: {
    systemVoltageV: 12, loads, dcCircuits, batteryLengthM: 1, dcPanelLengthM: 1,
    battery: { series: 1, parallel: 1, unitCapacityAh: 220 },
    pvArrays: [{
      module: courseModule, series: 1, parallel: 2, minTemperatureC: -10, lengthM: 2,
      controller: { ratedChargeCurrentA: 30, maxPvVoltageV: 100, maxPvShortCircuitCurrentA: 30, lengthM: 1 },
    }],
    inverter: { ratedPowerW: 500, efficiency: 0.85, outputVoltageV: 127 },
    groupedCircuits: grouped(['D1', 'F1', 'F4', 'F5', 'F7']),
  },
  lithium: {
    systemVoltageV: 12, loads, dcCircuits, batteryLengthM: 0.5, dcPanelLengthM: 1,
    battery: {
      series: 1, parallel: 2, unitCapacityAh: 100, shortCircuitCurrentA: 4000,
      mainFuse: { type: 'Class T', interruptingCapacityA: 20000, ratedVoltageV: 125 },
    },
    pvArrays: [{
      module: courseModule, series: 2, parallel: 1, minTemperatureC: 0, lengthM: 4,
      controller: { ratedChargeCurrentA: 40, maxPvVoltageV: 100, maxPvShortCircuitCurrentA: 40, lengthM: 1 },
    }],
    dcDcCharger: { vehicleVoltageV: 12, outputCurrentA: 30, inputCurrentA: 40, inputLengthM: 5, outputLengthM: 1 },
    inverter: { ratedPowerW: 1000, efficiency: 0.9, outputVoltageV: 220, manufacturerSectionMm2: 50, manufacturerFuseA: 125 },
    groupedCircuits: grouped(['D1', 'F1', 'F2', 'F3', 'F4', 'F5', 'F7'], 3),
  },
  complete: {
    systemVoltageV: 24, batteryLengthM: 0.5, dcPanelLengthM: 1,
    battery: {
      series: 1, parallel: 2, unitCapacityAh: 100, shortCircuitCurrentA: 4000,
      mainFuse: { type: 'Class T', interruptingCapacityA: 20000, ratedVoltageV: 125 },
    },
    loads: [...loads, ac('outlets', 1200), ac('microwave', 1300)], dcCircuits,
    acCircuits: [
      { name: 'Tomadas', loadIds: ['outlets'], lengthM: 6 },
      { name: 'Micro-ondas', loadIds: ['microwave'], lengthM: 4 },
    ],
    pvArrays: [{
      module: courseModule, series: 2, parallel: 2, minTemperatureC: 0, lengthM: 4,
      controller: { ratedChargeCurrentA: 50, maxPvVoltageV: 100, maxPvShortCircuitCurrentA: 40, lengthM: 1 },
    }],
    shorePower: { voltageV: 220, inletRatedCurrentA: 16, lengthM: 3, charger: { outputCurrentA: 30, outputLengthM: 1 } },
    inverter: { ratedPowerW: 2000, efficiency: 0.9, outputVoltageV: 220, manufacturerSectionMm2: 50, manufacturerFuseA: 125 },
    acProtection: { activeConductors: 'line-neutral', inverterNeutralBond: 'automatic-relay', transferSwitchesAllPoles: true },
    groupedCircuits: { ...grouped(['D1', 'D3', 'F1', 'F4', 'F5', 'F7', 'F8'], 3), 'D2.1': 2, 'D2.2': 2 },
  },
};
