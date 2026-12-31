import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ampHoursToWattHours, batteryLife, maxCableLength, panelArray, suggestCable, voltageDrop, wattHoursToAmpHours, wattsToAmps,
} from '../src/lib/series/calculators.ts';

const near = (actual, expected, tolerance) => assert.ok(
  Math.abs(actual - expected) <= tolerance,
  `esperado ${expected} ± ${tolerance}, recebido ${actual}`,
);

const cs6k = { vmp: 31, imp: 8.88, voc: 38, isc: 9.45, vocCoefficient: -0.31 };

test('converte energia, capacidade e corrente', () => {
  assert.equal(ampHoursToWattHours(100, 12), 1200);
  assert.equal(wattHoursToAmpHours(1200, 24), 50);
  near(wattsToAmps(500, 12), 41.7, 0.05);
  near(wattsToAmps(500, 12, 0.85), 49, 0.05);
  assert.ok(Number.isNaN(wattHoursToAmpHours(100, 0)));
});

test('dois painéis em série somam tensão e a Voc sobe no frio', () => {
  const result = panelArray({ ...cs6k, series: 2, parallel: 1, minTemperature: 0 });
  assert.equal(result.vmp, 62);
  assert.equal(result.imp, 8.88);
  assert.equal(result.voc, 76);
  near(result.vocCold, 81.9, 0.05);
});

test('dois painéis em paralelo somam corrente e mantêm a potência', () => {
  const parallel = panelArray({ ...cs6k, series: 1, parallel: 2, minTemperature: 25 });
  const series = panelArray({ ...cs6k, series: 2, parallel: 1, minTemperature: 25 });
  assert.equal(parallel.vmp, 31);
  near(parallel.imp, 17.76, 0.001);
  near(parallel.watts, series.watts, 0.001);
  assert.equal(parallel.vocCold, 38);
});

test('calor não reduz a Voc usada na conferência do limite', () => {
  assert.equal(panelArray({ ...cs6k, series: 1, parallel: 1, minTemperature: 35 }).vocCold, 38);
});

test('a queda de tensão considera ida e volta', () => {
  near(voltageDrop({ current: 10, length: 5, section: 2.5, voltage: 12 }).volts, 0.824, 0.001);
});

test('em 12 V a distância pode definir a bitola antes da corrente', () => {
  const fridge = suggestCable({ current: 7, length: 5, voltage: 12 });
  assert.equal(fridge.section, 6);
  assert.equal(fridge.limitedBy, 'drop');
  const inverter = suggestCable({ current: 49, length: 0.5, voltage: 12, ambient: 40 });
  assert.equal(inverter.section, 10);
  assert.equal(inverter.limitedBy, 'ampacity');
});

test('não sugere cabo para entradas inválidas ou fora da tabela', () => {
  assert.equal(suggestCable({ current: 0, length: 5, voltage: 12 }), undefined);
  assert.equal(suggestCable({ current: 400, length: 1, voltage: 12 }), undefined);
});

test('o comprimento máximo respeita a queda e a corrente do cabo', () => {
  near(maxCableLength({ current: 10, section: 6, voltage: 12 }), 4.37, 0.01);
  assert.equal(maxCableLength({ current: 40, section: 2.5, voltage: 12 }), undefined);
});

test('compara a energia entregue na vida útil da bateria', () => {
  const lead = batteryLife({ capacity: 220, voltage: 12, depth: 30, cycles: 900 });
  near(lead.usableWattHours, 792, 0.001);
  near(lead.lifetimeKilowattHours, 712.8, 0.001);
  assert.equal(lead.costPerKilowattHour, undefined);
  const lithium = batteryLife({ capacity: 100, voltage: 12.8, depth: 80, cycles: 2500, price: 2560 });
  near(lithium.lifetimeKilowattHours, 2560, 0.001);
  near(lithium.costPerKilowattHour, 1, 0.001);
});
