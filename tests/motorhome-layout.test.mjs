import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import YAML from 'yaml';
import { buildLayoutModel, validateLayoutModel } from '../src/lib/motorhomeLayout.mjs';

const project = YAML.parse(await readFile(new URL('../metadata/motorhome-projects/fiat-ducato-1997.yaml', import.meta.url), 'utf8'));
const model = project.layout_model;
const withModules = (modules) => ({ ...model, layouts: [{ ...model.layouts[0], modules }] });
const moduleById = (id) => model.layouts[0].modules.find((module) => module.module_id === id);
const messages = (candidate) => validateLayoutModel(candidate).map(({ message }) => message);

test('o layout atual do Ducato cabe na célula sem sobreposições', () => {
  assert.deepEqual(validateLayoutModel(model), []);
  const built = buildLayoutModel(model);
  assert.equal(built.interior.length, 3.29);
  assert.equal(built.interior.width, 2.1);
  assert.equal(built.interior.originX, 2.13);
});

test('rejeita módulos sobrepostos, mas aceita módulos encostados', () => {
  const bench = moduleById('dinette-bench-front');
  const table = moduleById('dinette-table');
  assert.deepEqual(messages(withModules([bench, table])), []);
  assert.match(messages(withModules([bench, { ...table, x: 0.4, z: 0.3 }]))[0], /dinette-table se sobrepõe a dinette-bench-front/);
});

test('rejeita módulos fora da célula', () => {
  const sofa = moduleById('rear-sofa');
  assert.match(messages(withModules([{ ...sofa, x: 1.6 }]))[0], /comprimento interno/);
  assert.match(messages(withModules([{ ...sofa, y: 1.5 }]))[0], /largura interna/);
  assert.match(messages(withModules([{ ...moduleById('wardrobe'), height: 2.1 }]))[0], /altura interna/);
});

test('só aceita módulos à frente da célula no piso da alcova ou no espaço da cabine', () => {
  const bed = moduleById('alcove-bed');
  assert.deepEqual(messages(withModules([bed])), []);
  assert.match(messages(withModules([{ ...bed, z: 0 }]))[0], /painel da cabine/);
  assert.match(messages(withModules([{ ...bed, x: -1.7 }]))[0], /frente da alcova/);
});

test('exige que cabine e célula somem o comprimento total', () => {
  assert.match(messages({ ...model, exterior: { ...model.exterior, length: 6 } })[0], /cab_length \+ cell_length/);
  assert.throws(() => buildLayoutModel({ ...model, exterior: { ...model.exterior, length: 6 } }), /Modelo 3D inválido/);
});

test('aceita peças inteiramente dentro do banheiro, mas não atravessando a parede', () => {
  const bathroom = moduleById('bathroom');
  const toilet = moduleById('toilet');
  assert.deepEqual(messages(withModules([bathroom, toilet])), []);
  assert.match(messages(withModules([bathroom, { ...toilet, x: 2.4 }]))[0], /toilet se sobrepõe a bathroom/);
  assert.match(messages(withModules([moduleById('rear-sofa'), { ...toilet, x: 2.0, y: 0.1 }]))[0], /se sobrepõe/);
});

test('limita os bancos da cabine ao espaço entre o painel, o piso e o teto da cabine', () => {
  const seat = moduleById('driver-seat');
  assert.deepEqual(messages(withModules([seat])), []);
  assert.match(messages(withModules([{ ...seat, x: -1.1 }]))[0], /painel da cabine/);
  assert.match(messages(withModules([{ ...seat, z: -0.4 }]))[0], /piso da cabine/);
  assert.match(messages(withModules([{ ...seat, y: 0 }]))[0], /largura da cabine/);
});

test('monta variantes a partir do layout de base, removendo e acrescentando módulos', () => {
  const beds = buildLayoutModel(model).layouts.find((layout) => layout.layout_id === 'beds');
  const ids = beds.modules.map((module) => module.module_id);
  assert.ok(ids.includes('alcove-bed') && ids.includes('dinette-bed'));
  assert.ok(!ids.includes('dinette-table') && !ids.includes('rear-sofa'));
  const broken = { ...model, layouts: [model.layouts[0], { ...model.layouts[1], remove: ['missing'] }] };
  assert.match(messages(broken)[0], /módulo inexistente/);
  const orphan = { ...model, layouts: [{ ...model.layouts[1], based_on: 'later' }] };
  assert.match(messages(orphan)[0], /layout anterior/);
});
