import assert from 'node:assert/strict';
import test from 'node:test';
import { loadArt } from '../src/lib/solar/diagram-art.ts';
import { buildElectricalSystem } from '../src/lib/solar/installation.ts';
import { buildVisualDiagram, visualToHtml } from '../src/lib/solar/visual-diagram.ts';
import { examples } from './fixtures/installation-examples.mjs';

const build = (input, lang) => {
  const system = buildElectricalSystem(input);
  return { system, visual: buildVisualDiagram(system, { projectName: 'Teste' }, lang) };
};
const number = (value, locale) => value.toLocaleString(locale, { maximumFractionDigits: 1 });

test('o desenho simples mostra toda proteção com os mesmos valores do diagrama técnico', () => {
  for (const [lang, locale] of [['pt', 'pt-BR'], ['en', 'en-US']]) {
    for (const [name, example] of Object.entries(examples)) {
      const { system, visual } = build(example, lang);
      const parts = new Map(visual.parts.map((part) => [part.id, part]));
      assert.equal(parts.size, visual.parts.length, `${name}: peça repetida`);
      for (const { protection, sizing } of system.connections) {
        if (protection === 'equipment') continue;
        const part = parts.get(protection.code);
        assert.ok(part, `${name}: falta ${protection.code}`);
        assert.equal(part.pending, sizing.status === 'unresolved', `${name} ${protection.code}`);
        if (sizing.status === 'unresolved') continue;
        assert.ok(part.facts.some((fact) => fact.endsWith(`: ${number(sizing.protectionA, locale)} A`)), `${name} ${protection.code}: proteção`);
        assert.ok(part.facts.some((fact) => fact.endsWith(`: ${number(sizing.sectionMm2, locale)} mm²`)), `${name} ${protection.code}: cabo`);
      }
      for (const { id } of visual.parts) assert.ok(visual.svg.includes(`data-part="${id}"`), `${name}: ${id} fora do desenho`);
      assert.doesNotMatch(visual.svg, /NaN|undefined/);
    }
  }
});

test('o que falta aparece como a definir, com o que o usuário precisa informar', () => {
  const { visual } = build(examples.basic);
  const byId = Object.fromEntries(visual.parts.map((part) => [part.id, part]));
  assert.ok(byId.F7.pending && byId.F4.pending && byId.S1.pending);
  assert.match(byId.F7.facts[0], /manual do inversor/);
  assert.match(visual.svg, /F7 · a definir/);
  assert.ok(visual.alerts.includes('F7: informe o cabo e o fusível que estão no manual do inversor.'));
  const { visual: ungrouped } = build({ ...examples.complete, groupedCircuits: {} });
  assert.equal(ungrouped.alerts.filter((alert) => /mesmo conduto/.test(alert)).length, 1, 'trechos com o mesmo motivo ficam em uma linha');
});

test('a legenda mostra só o que existe no desenho', () => {
  const { visual } = build({ ...examples.basic, pvArrays: undefined, inverter: undefined });
  assert.doesNotMatch(visual.svg, /Corrente alternada/);
  assert.match(build(examples.complete).visual.svg, /Corrente alternada/);
});

test('nomes digitados pelo usuário são escapados no desenho e no arquivo', () => {
  const name = '<img src=x onerror=alert(1)>';
  const dcCircuits = examples.basic.dcCircuits.map((circuit, index) => (index ? circuit : { ...circuit, name }));
  const system = buildElectricalSystem({ ...examples.basic, dcCircuits });
  const html = visualToHtml(buildVisualDiagram(system, { projectName: name }));
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /<script|https?:\/\/(?!www\.w3\.org)/, 'arquivo sem scripts nem endereços externos');
});

test('a figura de cada aparelho vem do nome, em português ou inglês', () => {
  for (const [name, art] of [
    ['Dometic CFX5 45', 'fridge'], ['Bomba de água DC', 'pump'], ['Water pump DC', 'pump'], ['Ar-condicionado AC de 13.500 BTU', 'aircon'], ['Aquecedor de água elétrico AC', 'shower'],
    ['Roteador ou hotspot 4G/5G DC', 'antenna'], ['Spots de LED', 'lamp'], ['Luminária LED DC + Bomba', 'lamp'], ['Micro-ondas AC', 'microwave'], ['TV LED de 32" AC', 'screen'], ['Máquina de costura', 'appliance'],
  ]) assert.equal(loadArt(name), art, name);
});
