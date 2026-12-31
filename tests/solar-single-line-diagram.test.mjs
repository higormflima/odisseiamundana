import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { exampleFiles, outputDir } from '../scripts/build-diagram-examples.mjs';
import { buildElectricalSystem } from '../src/lib/solar/installation.ts';
import { buildDiagramSheets, sheetToSvg, textBounds } from '../src/lib/solar/single-line-diagram.ts';
import { courseModule, examples } from './fixtures/installation-examples.mjs';

const meta = { projectName: 'Teste', date: '2026-12-31' };
const sheetsFor = (input, lang) => buildDiagramSheets(buildElectricalSystem(input), meta, lang);
const texts = (sheet) => sheet.shapes.filter(({ type }) => type === 'text');
const content = (sheet) => texts(sheet).map(({ text }) => text).join('\n');

/** Sistema com `dc` e `ac` circuitos e vários controladores. */
function largeSystem(dc, ac, arrays = 1) {
  const load = (supply, index) => ({
    id: `${supply}${index}`, supply, quantity: 1, simultaneous: true, ratedPowerW: 60, basis: { kind: 'power-time', powerW: 60, hoursPerDay: 1 },
  });
  const circuit = (supply) => (_, index) => ({ name: `Circuito com nome comprido ${index + 1}`, loadIds: [`${supply}${index}`], lengthM: 12.5 });
  const codes = [...Array.from({ length: dc }, (_, index) => `F6.${index + 1}`), ...Array.from({ length: ac }, (_, index) => `D2.${index + 1}`)];
  return {
    ...examples.complete,
    battery: { ...examples.complete.battery, parallel: 4 },
    groupedCircuits: { ...examples.complete.groupedCircuits, ...Object.fromEntries(codes.map((code) => [code, 3])) },
    loads: [...Array.from({ length: dc }, (_, index) => load('dc', index)), ...Array.from({ length: ac }, (_, index) => load('ac', index))],
    dcCircuits: Array.from({ length: dc }, circuit('dc')),
    acCircuits: Array.from({ length: ac }, circuit('ac')),
    pvArrays: Array.from({ length: arrays }, () => ({ ...examples.complete.pvArrays[0], parallel: 3, module: { ...courseModule, maxSeriesFuseA: 15 } })),
    dcDcCharger: { vehicleVoltageV: 12, outputCurrentA: 30, inputLengthM: 5, outputLengthM: 1 },
  };
}

const { inverter, ...withoutInverter } = examples.complete;
const { shorePower, ...withoutShore } = examples.complete;
const { charger, ...shoreOnly } = shorePower;
const scenarios = {
  ...examples,
  'sem inversor': withoutInverter,
  'sem tomada externa': withoutShore,
  'tomada externa sem carregador': { ...examples.complete, shorePower: shoreOnly },
  'só bateria e cargas': { ...examples.basic, pvArrays: [], inverter: undefined },
  'um circuito de cada': largeSystem(1, 1),
  'muitos circuitos': largeSystem(12, 5, 2),
  'sem agrupamento nem arquitetura CA': { ...examples.complete, groupedCircuits: undefined, acProtection: undefined },
  'entre duas fases': { ...examples.complete, acProtection: { activeConductors: 'line-line', transferSwitchesAllPoles: true } },
  'neutro não comutado': { ...examples.complete, acProtection: { activeConductors: 'line-neutral', inverterNeutralBond: 'permanent', transferSwitchesAllPoles: false } },
  'sem ligação neutro-terra': { ...withoutShore, acProtection: { activeConductors: 'line-neutral', inverterNeutralBond: 'absent' } },
};

test('os textos não se sobrepõem nem saem da folha, em português e em inglês', () => {
  for (const [name, input] of Object.entries(scenarios)) {
    for (const lang of ['pt', 'en']) {
      for (const sheet of sheetsFor(input, lang)) {
        const boxes = texts(sheet).map((shape) => ({ text: shape.text, ...textBounds(shape) }));
        boxes.forEach((a, index) => {
          assert.ok(a.left >= 80 && a.right <= sheet.width - 40 && a.top >= 40 && a.bottom <= sheet.height - 40, `${name} (${lang}), ${sheet.title}: "${a.text}" fora da folha`);
          for (const b of boxes.slice(index + 1)) {
            const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            assert.ok(!overlap, `${name} (${lang}), ${sheet.title}: "${a.text}" sobre "${b.text}"`);
          }
        });
      }
    }
  }
});

test('nenhuma linha vertical ou horizontal do desenho passa por cima de um texto', () => {
  for (const [name, input] of Object.entries(scenarios)) {
    for (const lang of ['pt', 'en']) {
      for (const sheet of sheetsFor(input, lang)) {
        const boxes = texts(sheet).map((shape) => ({ text: shape.text, ...textBounds(shape) }));
        for (const { points } of sheet.shapes.filter(({ type }) => type === 'path')) {
          points.slice(1).forEach(([x2, y2], index) => {
            const [x1, y1] = points[index];
            if (x1 !== x2 && y1 !== y2) return;
            for (const box of boxes) {
              const crosses = Math.min(x1, x2) < box.right && Math.max(x1, x2) > box.left && Math.min(y1, y2) < box.bottom && Math.max(y1, y2) > box.top;
              assert.ok(!crosses, `${name} (${lang}), ${sheet.title}: linha sobre "${box.text}"`);
            }
          });
        }
      }
    }
  }
});

test('toda proteção e todo circuito do modelo aparecem no desenho e na tabela', () => {
  for (const [name, input] of Object.entries(scenarios)) {
    const system = buildElectricalSystem(input);
    const [diagram, ...tables] = buildDiagramSheets(system, meta);
    const table = tables.map(content).join('\n').split('\n');
    const drawn = content(diagram);
    assert.ok(drawn.includes('S1 · ') && table.includes('S1'), `${name}: chave geral`);
    for (const { protection } of system.connections) {
      if (protection === 'equipment') continue;
      assert.ok(drawn.includes(`${protection.code} · `), `${name}: ${protection.code} fora do desenho`);
      assert.ok(table.includes(protection.code), `${name}: ${protection.code} fora da tabela`);
    }
  }
});

test('toda folha leva o aviso, a situação e a numeração', () => {
  for (const lang of ['pt', 'en']) {
    const sheets = sheetsFor(examples.complete, lang);
    sheets.forEach((sheet, index) => {
      assert.match(content(sheet), lang === 'pt' ? /DOCUMENTO PRELIMINAR PARA ESTUDO/ : /PRELIMINARY DOCUMENT FOR STUDY/);
      assert.ok(content(sheet).includes(`${index + 1}/${sheets.length}`));
    });
    if (lang === 'en') assert.doesNotMatch(sheets.map((sheet) => content(sheet).replace(/Geladeira|Bomba|Spots de LED|Tomadas|Micro-ondas/g, '')).join('\n'), /[ãõçáéíóúê]|a definir/i);
  }
});

test('o aviso recomendado na revisão técnica aparece por inteiro', () => {
  const notes = content(sheetsFor(examples.complete).at(-1)).replaceAll('\n', ' ');
  for (const sentence of [
    'Este diagrama possui caráter exclusivamente informativo e não constitui projeto executivo de instalação elétrica.',
    'Os dimensionamentos apresentados dependem da confirmação das características dos equipamentos, das condições reais de instalação e da verificação dos dispositivos de proteção.',
    'A execução da instalação deverá ser precedida de análise e aprovação por profissional legalmente habilitado, com a documentação de responsabilidade técnica aplicável.',
    'Não utilizar este documento diretamente para montagem, modificação ou energização da instalação elétrica.',
  ]) assert.ok(notes.includes(sentence), sentence);
});

test('a corrente alternada sem arquitetura definida aparece como incompleta em todas as folhas', () => {
  for (const sheet of sheetsFor(examples.lithium)) assert.match(content(sheet), /CA incompleta/);
  assert.match(content(sheetsFor(examples.lithium)[1]), /CORRENTE ALTERNADA INCOMPLETA/);
  for (const sheet of sheetsFor(examples.complete)) assert.doesNotMatch(content(sheet), /incompleta/i);
});

test('mostra o responsável técnico só quando houver', () => {
  assert.match(content(sheetsFor(examples.basic)[0]), /Responsável técnico\nnão definido/);
  const [sheet] = buildDiagramSheets(buildElectricalSystem(examples.basic), { ...meta, responsible: 'Nome, registro' });
  assert.match(content(sheet), /Responsável técnico\nNome, registro/);
});

test('trechos a definir aparecem como pendência, sem valor', () => {
  const sheets = sheetsFor(examples.basic);
  const notes = content(sheets.at(-1));
  assert.match(content(sheets[0]), /F7 · a definir\ncabo a definir/);
  assert.match(notes, /Trechos a definir: F4, F7\./);
  assert.doesNotMatch(notes, /Nenhuma pendência/);
  const complete = sheetsFor(examples.complete).at(-1);
  assert.match(content(complete).replaceAll('\n', ' '), /Trechos a definir: Inversor → Transferência/);
});

test('a folha cresce com a quantidade de circuitos', () => {
  for (const example of Object.values(examples)) assert.equal(sheetsFor(example).length, 4);
  assert.equal(sheetsFor(examples.complete)[0].format, 'A4');
  assert.notEqual(sheetsFor(largeSystem(12, 5, 2))[0].format, 'A4');
  assert.throws(() => sheetsFor(largeSystem(40, 5)), /circuitos demais/);
});

test('o SVG escapa os textos do usuário', () => {
  const dcCircuits = examples.basic.dcCircuits.map((circuit, index) => (index ? circuit : { ...circuit, name: '<b>&"x' }));
  const system = buildElectricalSystem({ ...examples.basic, dcCircuits });
  const svg = buildDiagramSheets(system, { ...meta, projectName: '<script>' }).map(sheetToSvg).join('');
  assert.doesNotMatch(svg, /<script|<b>/);
  assert.match(svg, /&#60;b&#62;&#38;&#34;x/);
});

test('os diagramas publicados na documentação estão atualizados', async () => {
  for (const { name, svg } of exampleFiles()) {
    const saved = (await readFile(path.join(outputDir, name), 'utf8')).replaceAll('\r\n', '\n');
    assert.equal(saved, svg, `${name}: rode scripts/build-diagram-examples.mjs`);
  }
});
