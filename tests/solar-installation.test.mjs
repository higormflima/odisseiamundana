import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { PROTECTIONS } from '../src/lib/series/diagrams.ts';
import { buildElectricalSystem, groupingFactor, loadRunningPowerW, sizeRun } from '../src/lib/solar/installation.ts';
import { courseModule, examples } from './fixtures/installation-examples.mjs';

const protectionCode = (connection) => (connection.protection === 'equipment' ? undefined : connection.protection.code);
const run = (system, code) => system.connections.find((connection) => protectionCode(connection) === code);
const issueCodes = (system) => system.issues.map(({ code }) => code);
const number = (value, digits) => value.toLocaleString('pt-BR', { maximumFractionDigits: digits });

/** Linhas das tabelas de exemplos do documento de regras: uma por proteção. */
export function exampleRows(system) {
  const rows = new Map();
  for (const connection of system.connections) {
    const code = protectionCode(connection);
    if (!code || rows.has(code)) continue;
    const { sizing, currentA } = connection;
    const [protection, section, drop] = sizing.status === 'unresolved'
      ? ['a definir', 'a definir', '—']
      : [`${number(sizing.protectionA, 1)} A`, `${number(sizing.sectionMm2, 1)} mm²`, sizing.status === 'calculated' ? `${number(sizing.dropPercent, 1)}%` : 'manual'];
    rows.set(code, `| ${code} | ${number(currentA, 1)} A | ${protection} | ${section} | ${drop} |`);
  }
  return [...rows.values()];
}

const bank = { ...examples.basic.battery, shortCircuitCurrentA: 3000, mainFuse: { interruptingCapacityA: 20000, ratedVoltageV: 125 } };

test('reproduz os trechos da tabela do curso, com D1 calculado sobre a tensão dos painéis', () => {
  const system = buildElectricalSystem(examples.basic);
  // O curso mantém 6 mm² em D1, por calcular a queda sobre 12 V, e 1,5 mm² nos spots (F6.3).
  for (const [code, sectionMm2, protectionA] of [['D1', 4, 25], ['F1', 10, 40], ['F6.1', 6, 10], ['F6.2', 4, 10], ['F6.3', 2.5, 5]]) {
    const { sizing } = run(system, code);
    assert.deepEqual([sizing.sectionMm2, sizing.protectionA], [sectionMm2, protectionA], code);
  }
  assert.equal(run(system, 'D1').voltageV, courseModule.vmpV);
  assert.deepEqual(issueCodes(system), ['ac-architecture-undefined']);
});

test('todo trecho calculado respeita corrente ≤ proteção ≤ capacidade do cabo e a queda máxima', () => {
  for (const [name, example] of Object.entries(examples)) {
    for (const ambientC of [30, 40, 50]) {
      for (const circuits of [1, 4]) {
        const groupedCircuits = Object.fromEntries(Object.keys(example.groupedCircuits).map((code) => [code, circuits]));
        for (const { id, currentA, sizing } of buildElectricalSystem({ ...example, ambientC, groupedCircuits }).connections) {
          if (sizing.status !== 'calculated') continue;
          assert.ok(currentA <= sizing.protectionA + 1e-9, `${name} ${id}: proteção menor que a corrente`);
          assert.ok(sizing.protectionA <= sizing.ampacityA + 1e-9, `${name} ${id}: proteção maior que o cabo`);
          assert.ok(sizing.dropPercent <= 2.5 + 1e-9, `${name} ${id}: queda acima do limite`);
        }
      }
    }
  }
});

test('o modelo é coerente: ligações existentes, códigos conhecidos e nenhum trecho sem proteção', () => {
  for (const [name, example] of Object.entries(examples)) {
    const { components, connections } = buildElectricalSystem(example);
    const ids = new Set(components.map(({ id }) => id));
    assert.equal(ids.size, components.length, name);
    assert.equal(new Set(connections.map(({ id }) => id)).size, connections.length, name);
    for (const connection of connections) {
      assert.ok(ids.has(connection.from) && ids.has(connection.to), `${name}: ${connection.id}`);
      const code = protectionCode(connection);
      if (code) assert.ok(code.split('.')[0] in PROTECTIONS, `${name}: ${code}`);
      else assert.equal(connection.from, 'inverter', `${name}: ${connection.id} sem proteção`);
    }
    for (const id of ids) assert.ok(connections.some(({ from, to }) => from === id || to === id), `${name}: ${id} solto`);
  }
});

test('o inversor segue o manual e o cenário inicial de 2.000 W em 12 V não recebe cabo inventado', () => {
  const inverter = { ratedPowerW: 2000, efficiency: 0.9, outputVoltageV: 220 };
  const system = buildElectricalSystem({ ...examples.basic, battery: bank, inverter });
  assert.deepEqual(run(system, 'F7').sizing, { status: 'unresolved', reason: 'follow-manufacturer-manual' });
  assert.deepEqual(run(system, 'F4').sizing, { status: 'unresolved', reason: 'no-rating-available' });
  const informed = buildElectricalSystem({ ...examples.basic, inverter: { ...inverter, manufacturerSectionMm2: 50, manufacturerFuseA: 200 } });
  assert.deepEqual(run(informed, 'F7').sizing, { status: 'manufacturer', sectionMm2: 50, protectionA: 200 });
  assert.deepEqual(issueCodes(informed), ['manufacturer-fuse-above-cable-ampacity', 'ac-architecture-undefined']);
  const tooSmall = buildElectricalSystem({ ...examples.basic, inverter: { ...inverter, manufacturerSectionMm2: 50, manufacturerFuseA: 150 } });
  assert.deepEqual(run(tooSmall, 'F7').sizing, { status: 'unresolved', reason: 'manufacturer-fuse-below-current' });
  assert.ok(issueCodes(tooSmall).includes('manufacturer-fuse-below-current'));
  const { F7, ...withoutF7 } = examples.basic.groupedCircuits;
  assert.ok(issueCodes(buildElectricalSystem({ ...examples.basic, groupedCircuits: withoutF7, inverter: { ...inverter, manufacturerSectionMm2: 95, manufacturerFuseA: 200 } })).includes('manufacturer-cable-unverified'));
});

test('carga sem potência deixa o circuito e os trechos anteriores a definir', () => {
  const loads = examples.basic.loads.map((load) => (load.id === 'fridge' ? { ...load, basis: { kind: 'daily-energy', energyWhPerDay: 500 } } : load));
  const system = buildElectricalSystem({ ...examples.basic, loads });
  assert.equal(run(system, 'F6.1').sizing.reason, 'missing-load-power');
  assert.equal(run(system, 'F5').sizing.reason, 'depends-on-unresolved-circuit');
  assert.equal(run(system, 'F4').sizing.reason, 'depends-on-unresolved-circuit');
  assert.equal(run(system, 'F6.2').sizing.status, 'calculated');
  const informed = buildElectricalSystem({ ...examples.basic, loads, runningPowerW: { fridge: 84 } });
  assert.equal(run(informed, 'F6.1').sizing.sectionMm2, 6);
});

test('potência média não vale como potência em funcionamento', () => {
  const load = { id: 'fridge', supply: 'dc', quantity: 1, simultaneous: true };
  assert.equal(loadRunningPowerW({ ...load, basis: { kind: 'average-power-24h', averagePowerW: 20 } }), undefined);
  assert.equal(loadRunningPowerW({ ...load, basis: { kind: 'compressor-cycle', runningPowerW: 60, operatingWindowHoursPerDay: 24, dutyCycle: 0.4 } }), 60);
  assert.equal(loadRunningPowerW({ ...load, basis: { kind: 'current-time', currentA: 5, voltageV: 12, hoursPerDay: 1 } }), 60);
});

test('aparelho de 12 V por conversor em banco de 24 V fica a definir', () => {
  const loads = examples.complete.loads.map((load) => (load.id === 'pump' ? { ...load, dcConverterEfficiency: 0.88 } : load));
  assert.equal(run(buildElectricalSystem({ ...examples.complete, loads }), 'F6.2').sizing.reason, 'mixed-or-converter-circuit');
});

test('sem a quantidade de circuitos agrupados, o trecho fica a definir', () => {
  const { groupedCircuits, ...withoutGrouping } = examples.complete;
  for (const { sizing } of buildElectricalSystem(withoutGrouping).connections) assert.notEqual(sizing.status, 'calculated');
  const { 'F6.1': _, ...partial } = groupedCircuits;
  assert.equal(run(buildElectricalSystem({ ...examples.complete, groupedCircuits: partial }), 'F6.1').sizing.reason, 'missing-grouping');
  assert.deepEqual([1, 2, 3, 9, 11, 12, 20, 50].map(groupingFactor), [1, 0.8, 0.7, 0.5, 0.5, 0.45, 0.38, 0.38]);
  assert.throws(() => groupingFactor(0), /agrupados/);
});

test('F4 só recebe valor com capacidade de interrupção conferida', () => {
  const main = (changes) => run(buildElectricalSystem({ ...examples.basic, battery: { ...bank, ...changes } }), 'F4');
  assert.equal(main({}).sizing.status, 'calculated');
  assert.equal(main({}).protection.minInterruptingA, 3000);
  assert.equal(main({ shortCircuitCurrentA: undefined }).sizing.reason, 'missing-interrupting-data');
  assert.equal(main({ mainFuse: undefined }).sizing.reason, 'missing-interrupting-data');
  assert.equal(main({ mainFuse: { interruptingCapacityA: 2000, ratedVoltageV: 32 } }).sizing.reason, 'main-fuse-unsuitable');
  assert.equal(main({ mainFuse: { interruptingCapacityA: 5000, ratedVoltageV: 12 } }).sizing.reason, 'main-fuse-unsuitable');
});

test('a chave geral acompanha F4', () => {
  const mainSwitch = (example) => run(buildElectricalSystem(example), 'F4').mainSwitch;
  assert.deepEqual(mainSwitch(examples.lithium), { code: 'S1', minCurrentA: 150 });
  assert.deepEqual(mainSwitch(examples.basic), { code: 'S1', minCurrentA: undefined });
});

test('nenhum trecho calculado em corrente contínua fica abaixo de 2,5 mm²', () => {
  for (const example of Object.values(examples)) {
    for (const { circuit, id, sizing } of buildElectricalSystem(example).connections) {
      if (circuit !== 'ac' && sizing.status === 'calculated') assert.ok(sizing.sectionMm2 >= 2.5, id);
    }
  }
});

test('banco em paralelo exige fusível por ramo', () => {
  const system = buildElectricalSystem({ ...examples.lithium });
  assert.deepEqual(system.components[0].branchFuse, { count: 2, ratingA: undefined });
  assert.ok(issueCodes(system).includes('battery-branch-fuse'));
  const informed = buildElectricalSystem({ ...examples.lithium, battery: { ...examples.lithium.battery, branchFuseA: 100 } });
  assert.ok(!issueCodes(informed).includes('battery-branch-fuse'));
});

test('os valores do fabricante prevalecem sobre a folga de 25% e sobre a tabela de cabos', () => {
  const withFuse = (value) => run(buildElectricalSystem({ ...examples.basic, manufacturerFuseA: { F1: value } }), 'F1').sizing;
  assert.equal(withFuse(30).protectionA, 30);
  assert.equal(withFuse(25).reason, 'manufacturer-fuse-below-current');
  assert.throws(() => buildElectricalSystem({ ...examples.basic, manufacturerFuseA: { F9: 30 } }), /F9/);
  const { sizing } = run(buildElectricalSystem({ ...examples.basic, manufacturerAmpacity: { 10: 60, 6: 45 } }), 'F1');
  assert.deepEqual([sizing.sectionMm2, sizing.ampacityA], [6, 45]);
});

test('iluminação em corrente alternada aceita 1,5 mm²; tomadas, não', () => {
  const acCircuits = examples.complete.acCircuits.map((circuit, index) => ({ ...circuit, use: index ? 'outlets' : 'lighting' }));
  const system = buildElectricalSystem({ ...examples.complete, acCircuits });
  assert.equal(run(system, 'D2.1').sizing.sectionMm2, 1.5);
  assert.equal(run(system, 'D2.2').sizing.sectionMm2, 2.5);
});

test('a corrente alternada só deixa de estar incompleta com a arquitetura informada', () => {
  const status = (acProtection) => {
    const system = buildElectricalSystem({ ...examples.complete, acProtection });
    return [system.acArchitecture.status, ...system.issues.filter(({ target }) => target === 'ac').map(({ code, severity }) => `${severity}:${code}`)];
  };
  const complete = examples.complete.acProtection;
  assert.deepEqual(status(complete), ['informed']);
  assert.deepEqual(status(undefined), ['undefined', 'pending:ac-architecture-undefined']);
  assert.deepEqual(status({ ...complete, inverterNeutralBond: undefined }), ['undefined', 'pending:ac-architecture-undefined']);
  assert.deepEqual(status({ ...complete, transferSwitchesAllPoles: undefined }), ['undefined', 'pending:ac-architecture-undefined']);
  assert.deepEqual(status({ ...complete, inverterNeutralBond: 'absent' }), ['undefined', 'pending:inverter-without-neutral-bond']);
  assert.deepEqual(status({ ...complete, transferSwitchesAllPoles: false }), ['undefined', 'pending:transfer-neutral-not-switched']);
  assert.deepEqual(status({ ...complete, inverterNeutralBond: 'permanent', transferSwitchesAllPoles: false }), ['undefined', 'error:transfer-must-switch-all-poles']);
  assert.deepEqual(status({ activeConductors: 'line-line', transferSwitchesAllPoles: true }), ['undefined', 'pending:line-line-inverter-reference']);
  assert.equal(buildElectricalSystem({ ...examples.basic, inverter: undefined }).acArchitecture.status, 'not-applicable');
});

test('confere os limites do controlador e o fusível por fileira', () => {
  const withArray = (changes, controller = {}) => {
    const [array] = examples.basic.pvArrays;
    return buildElectricalSystem({ ...examples.basic, inverter: undefined, pvArrays: [{ ...array, ...changes, controller: { ...array.controller, ...controller } }] });
  };
  assert.deepEqual(issueCodes(withArray({ series: 3, parallel: 1 })), ['pv-voltage-exceeds-controller']);
  assert.deepEqual(issueCodes(withArray({}, { maxPvShortCircuitCurrentA: 15 })), ['pv-current-exceeds-controller']);
  assert.deepEqual(issueCodes(withArray({}, { maxPvVoltageV: undefined, maxPvShortCircuitCurrentA: undefined })), ['pv-voltage-unverified', 'pv-current-unverified']);
  const { vocCoefficient, ...withoutCoefficient } = courseModule;
  assert.deepEqual(issueCodes(withArray({ module: withoutCoefficient })), ['pv-voltage-unverified']);
  const strings = (parallel, maxSeriesFuseA) => {
    const system = withArray({ parallel, module: { ...courseModule, maxSeriesFuseA } });
    return [system.components.find(({ kind }) => kind === 'pv-array').stringFuseA, ...issueCodes(system)];
  };
  assert.deepEqual(strings(1, undefined), [undefined]);
  assert.deepEqual(strings(2, undefined), [undefined, 'string-protection-unverified']);
  assert.deepEqual(strings(2, 15), [undefined]);
  assert.deepEqual(strings(3, 15), [15]);
  assert.deepEqual(strings(3, 20), [undefined]);
  assert.deepEqual(strings(3, 14), [undefined, 'no-string-fuse-fits']);
});

test('separa os códigos quando há mais de um controlador', () => {
  const [array] = examples.basic.pvArrays;
  const system = buildElectricalSystem({ ...examples.basic, pvArrays: [array, array] });
  for (const code of ['D1.1', 'D1.2', 'F1.1', 'F1.2']) assert.ok(run(system, code), code);
});

test('a tomada externa nunca recebe disjuntor maior que ela', () => {
  for (const [inletRatedCurrentA, expected] of [[16, 16], [15, 13], [32, 32]]) {
    const shorePower = { ...examples.complete.shorePower, inletRatedCurrentA };
    assert.equal(run(buildElectricalSystem({ ...examples.complete, shorePower }), 'D3').sizing.protectionA, expected);
  }
});

test('o cabo depois da chave de transferência suporta também a corrente do inversor', () => {
  const shorePower = { ...examples.complete.shorePower, voltageV: 127 };
  const inverter = { ...examples.complete.inverter, ratedPowerW: 3000, outputVoltageV: 127 };
  const { sizing } = buildElectricalSystem({ ...examples.complete, shorePower, inverter })
    .connections.find(({ id }) => id === 'transfer-ac-panel');
  assert.equal(sizing.protectionA, 16);
  assert.ok(sizing.ampacityA >= 3000 / 127);
});

test('avisa carga sem circuito e recusa montagens incoerentes', () => {
  assert.deepEqual(
    buildElectricalSystem({ ...examples.basic, inverter: undefined, dcCircuits: examples.basic.dcCircuits.slice(0, 2) }).issues,
    [{ code: 'load-without-circuit', severity: 'pending', target: 'spots' }],
  );
  const circuit = examples.basic.dcCircuits[0];
  const { inverter, ...withoutInverter } = examples.basic;
  for (const [changes, message] of [
    [{ dcCircuits: [circuit, circuit] }, /mais de um circuito/],
    [{ dcCircuits: [{ ...circuit, loadIds: ['x'] }] }, /inexistente/],
    [{ dcCircuits: [{ ...circuit, loadIds: [] }] }, /não tem cargas/],
    [{ dcCircuits: [{ ...circuit, lengthM: 0 }] }, /Distância/],
    [{ acCircuits: [circuit] }, /inversor ou de tomada externa/],
    [{ ambientC: 45 }, /temperatura/],
    [{ groupedCircuits: { F1: 1.5 } }, /agrupados/],
    [{ battery: { ...examples.basic.battery, parallel: 0 } }, /paralelo/],
  ]) assert.throws(() => buildElectricalSystem({ ...withoutInverter, ...changes }), message);
});

test('sem proteção ou cabo na tabela, o trecho fica a definir', () => {
  const base = { device: 'dc-fuse', lengthM: 1, voltageV: 12, ambientC: 40, groupedCircuits: 1, maxDropPercent: 2.5 };
  assert.equal(sizeRun({ ...base, currentA: 300, minimumProtectionA: 375 }).reason, 'no-rating-available');
  assert.equal(sizeRun({ ...base, currentA: 170, minimumProtectionA: 212.5 }).reason, 'no-cable-in-table');
  assert.equal(sizeRun({ ...base, currentA: 50, minimumProtectionA: 62.5, lengthM: 40 }).reason, 'no-cable-in-table');
});

test('os exemplos do documento de regras mostram os valores calculados', async () => {
  const doc = await readFile(path.resolve(import.meta.dirname, '../docs/regras-diagrama-eletrico.pt-BR.md'), 'utf8');
  const sections = doc.split(/^### Exemplo /m).slice(1);
  assert.equal(sections.length, 3);
  Object.values(examples).forEach((example, index) => {
    for (const row of exampleRows(buildElectricalSystem(example))) assert.ok(sections[index].includes(row), `exemplo ${index + 1}: ${row}`);
  });
});
