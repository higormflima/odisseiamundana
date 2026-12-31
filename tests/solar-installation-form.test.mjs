import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildElectricalSystem } from '../src/lib/solar/installation.ts';
import { buildInstallationInput, installationGroups, needsRunningPower, planCircuits } from '../src/lib/solar/installation-form.ts';
import { createSolarReportPdf } from '../src/lib/solar/report-pdf.ts';
import { buildDiagramSheets } from '../src/lib/solar/single-line-diagram.ts';
import { examples } from './fixtures/installation-examples.mjs';

const { complete } = examples;
const names = { fridge: 'Geladeira', pump: 'Bomba', spots: 'Spots de LED — exemplo', outlets: 'Tomadas', microwave: 'Micro-ondas' };
const loads = complete.loads.map((load) => ({ load, name: names[load.id] }));
const context = {
  systemVoltageV: 24, loads, solar: true, battery: { series: 1, parallel: 2, unitCapacityAh: 100 },
  inverter: { ratedPowerW: 2000, efficiency: 0.9, outputVoltageV: 220 },
};
/** Respostas do formulário equivalentes ao exemplo 3 do documento de regras. */
const values = {
  'battery-length': '0.5', 'panel-length': '1', ambient: '40', 'grouped-main': '1', 'grouped-dc': '3', 'grouped-ac': '2',
  'short-circuit': '4000', 'fuse-interrupting': '20000', 'fuse-voltage': '125', 'fuse-type': 'Class T', 'branch-fuse': '',
  'pv-series': '2', 'pv-parallel': '2', 'pv-voc': '38', 'pv-vmp': '31', 'pv-isc': '9.45', 'pv-imp': '8.88', 'pv-min-temperature': '0',
  'controller-current': '50', 'pv-length': '4', 'controller-length': '1', 'pv-power': '275', 'pv-coefficient': '-0.31', 'pv-max-fuse': '15',
  'controller-max-voltage': '100', 'controller-max-short-circuit': '40', 'controller-fuse': '',
  'inverter-section': '50', 'inverter-fuse': '125', dcdc: false,
  shore: true, 'shore-current': '16', 'shore-length': '3', charger: true, 'charger-output': '30', 'charger-length': '1',
  conductors: 'line-neutral', 'neutral-bond': 'automatic-relay', 'transfer-poles': 'all',
  'circuit:fridge:length': '5', 'circuit:pump:length': '4', 'circuit:spots:length': '6', 'circuit:outlets:length': '6', 'circuit:microwave:length': '4',
};
const withoutUndefined = (value) => JSON.parse(JSON.stringify(value));

test('o formulário do exemplo 3 gera o mesmo sistema do documento de regras', () => {
  const { input, missing } = buildInstallationInput(values, context);
  assert.equal(missing, undefined);
  const expected = { ...complete, groupedCircuits: { ...complete.groupedCircuits, D3: 2 } };
  assert.deepEqual(withoutUndefined(buildElectricalSystem(input)), withoutUndefined(buildElectricalSystem(expected)));
});

test('campos obrigatórios em branco são listados, e os opcionais ficam a definir', () => {
  const { missing } = buildInstallationInput({ ...values, 'battery-length': '', 'pv-voc': '0', 'circuit:pump:length': '' }, context);
  assert.equal(missing.length, 3);
  assert.match(missing.join(' '), /barramento.*Voc.*Bomba: distância/);
  assert.match(buildInstallationInput({ ...values, 'battery-length': '' }, context, 'en').missing[0], /^Cable routes: From the battery bank/);

  const { input } = buildInstallationInput({ ...values, 'grouped-dc': '', 'short-circuit': '', 'inverter-fuse': '', conductors: '' }, context);
  const system = buildElectricalSystem(input);
  const reasonOf = (code) => system.connections.find(({ protection }) => protection.code === code).sizing.reason;
  assert.equal(reasonOf('F6.1'), 'missing-grouping');
  assert.equal(reasonOf('F4'), 'missing-interrupting-data');
  assert.equal(reasonOf('F7'), 'follow-manufacturer-manual');
  assert.equal(system.acArchitecture.status, 'undefined');
});

test('campos que não se aplicam são ignorados, mesmo com valor salvo', () => {
  const dcOnly = { ...context, loads: loads.slice(0, 3), solar: false, inverter: undefined, battery: { series: 1, parallel: 1, unitCapacityAh: 100 } };
  const { input } = buildInstallationInput({ ...values, shore: false, 'branch-fuse': '80' }, dcOnly);
  for (const key of ['pvArrays', 'shorePower', 'inverter', 'acProtection', 'dcDcCharger']) assert.equal(input[key], undefined, key);
  assert.equal(input.battery.branchFuseA, undefined);
  assert.equal(input.acCircuits.length, 0);
  assert.match(buildInstallationInput({ ...values, charger: false }, dcOnly).missing.join(' '), /Tomada externa/);
});

test('cargas podem dividir um circuito, sem ligação em círculo', () => {
  const joined = { ...values, 'circuit:fridge:join': 'spots', 'circuit:pump:join': 'fridge', 'circuit:spots:join': 'pump', 'circuit:fridge:fuse': '15' };
  assert.deepEqual(planCircuits(loads, joined, 'dc').map(({ members }) => members.map(({ load }) => load.id)), [['fridge', 'pump', 'spots']]);
  const { input } = buildInstallationInput(joined, context);
  assert.deepEqual(input.dcCircuits, [{ name: 'Geladeira + Bomba + Spots de LED', loadIds: ['fridge', 'pump', 'spots'], lengthM: 5 }]);
  assert.deepEqual(input.manufacturerFuseA, { 'F6.1': 15 });
  assert.equal(planCircuits(loads.slice(1), joined, 'dc').length, 1, 'bomba volta a ter circuito próprio e recebe os spots');
  assert.equal(planCircuits(loads, { 'circuit:outlets:join': 'fridge' }, 'ac').length, 2, 'alimentações diferentes não se juntam');
});

test('pede a potência só das cargas informadas pelo consumo', () => {
  const daily = { id: 'daily', supply: 'dc', quantity: 1, simultaneous: true, basis: { kind: 'daily-energy', energyWhPerDay: 100 } };
  assert.equal(needsRunningPower(daily), true);
  assert.equal(needsRunningPower(loads[0].load), false);
  const only = { ...context, loads: [{ load: daily, name: 'Rádio' }], solar: false, inverter: undefined };
  const base = { 'battery-length': '1', 'panel-length': '1', 'circuit:daily:length': '3' };
  assert.deepEqual(buildInstallationInput(base, only).input.runningPowerW, {});
  assert.deepEqual(buildInstallationInput({ ...base, 'circuit:daily:power': '24' }, only).input.runningPowerW, { daily: 24 });
});

test('cada campo tem chave única e textos nos dois idiomas', () => {
  const fields = installationGroups.flatMap(({ fields: main, manual = [] }) => [...main, ...manual]);
  assert.equal(new Set(fields.map(({ key }) => key)).size, fields.length);
  for (const { key, label } of fields) assert.ok(label[0] && label[1], key);
});

test('o PDF recebe as folhas do diagrama no fim, no tamanho delas', () => {
  const font = (file) => readFileSync(new URL(`../public/media/branding/fonts/${file}`, import.meta.url), 'base64');
  const fonts = { regular: font('Manrope-Regular.ttf'), bold: font('Manrope-Bold.ttf'), display: font('DMSerifDisplay-Regular.ttf') };
  const report = {
    lang: 'pt', title: 'Teste', identification: [], summary: [], loads: [], consumption: [], excludedLoadsNote: '', battery: [], inverter: [],
    inverterNote: '', solar: [], solarNote: '', notes: [], warnings: [], disclaimer: 'Estimativa.',
  };
  const sheets = buildDiagramSheets(buildElectricalSystem(complete), { projectName: 'Teste', date: '2026-12-31' });
  const pages = createSolarReportPdf(report, fonts).getNumberOfPages();
  const pdf = createSolarReportPdf(report, fonts, sheets);
  assert.equal(pdf.getNumberOfPages(), pages + sheets.length);
  const { topRightX, topRightY } = pdf.getPageInfo(pages + 1).pageContext.mediaBox;
  assert.deepEqual([topRightX, topRightY].map((points) => Math.round((points * 25.4) / 72)), [297, 210]);
});
