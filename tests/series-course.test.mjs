import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import YAML from 'yaml';
import { buildMaterial, loadAssets, loadSpecs, outputDir } from '../scripts/build-series-pdfs.mjs';
import { PROTECTIONS, diagramProtections, systemDiagrams } from '../src/lib/series/diagrams.ts';
import { formatDuration, isoDuration } from '../src/lib/series/format.ts';
import { parseProgress } from '../src/scripts/courseProgress.ts';

const root = path.resolve(import.meta.dirname, '..');
const courseDir = path.join(root, 'content', 'series', 'sistemas-eletricos-motorhomes');

async function loadPages() {
  const lessons = (await readdir(path.join(courseDir, 'lessons'))).map((name) => path.join('lessons', name));
  return Promise.all(['hub.mdx', ...lessons].map(async (file) => {
    const source = await readFile(path.join(courseDir, file), 'utf8');
    const [, data, body] = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    return { file, data: YAML.parse(data), body };
  }));
}

test('cada material gera o PDF com as páginas anunciadas e já está publicado na pasta de downloads', async () => {
  const [assets, specs] = await Promise.all([loadAssets(), loadSpecs()]);
  assert.equal(specs.length, 7);
  for (const material of specs) {
    const pdf = buildMaterial(material, assets);
    assert.equal(Buffer.from(pdf).subarray(0, 5).toString(), '%PDF-', material.name);
    assert.ok(existsSync(path.join(outputDir, material.spec.file_name)), `falta gerar ${material.spec.file_name}`);
  }
});

test('os PDFs preenchíveis mantêm os campos de formulário e o nome acessível', async () => {
  const [assets, specs] = await Promise.all([loadAssets(), loadSpecs()]);
  const checklist = specs.find(({ name }) => name === 'dimensionamento-energia-solar-checklist.yaml');
  const text = Buffer.from(buildMaterial(checklist, assets)).toString('latin1');
  assert.ok(text.includes('/AcroForm'));
  assert.ok((text.match(/\/FT \/Tx/g) ?? []).length > 100);
  assert.ok((text.match(/\/FT \/Btn/g) ?? []).length > 30);
  assert.ok(text.includes('/TU ('));
});

test('as páginas do curso têm título e descrição no tamanho exibido pelos buscadores', async () => {
  for (const { file, data } of await loadPages()) {
    assert.ok(data.title.length <= 60, `${file}: título com ${data.title.length} caracteres`);
    assert.ok(data.description.length >= 70 && data.description.length <= 160, `${file}: descrição com ${data.description.length} caracteres`);
    assert.ok(data.faq.length >= 3, `${file}: poucas perguntas`);
    assert.ok(existsSync(path.join(root, 'public', data.share_image)), `${file}: falta ${data.share_image}`);
  }
});

test('as aulas seguem a ordem de 1 a 5, trazem fontes e não expõem notas internas', async () => {
  const lessons = (await loadPages()).filter(({ data }) => data.lesson_id);
  assert.deepEqual(lessons.map(({ data }) => data.sort_order).sort(), [1, 2, 3, 4, 5]);
  for (const { file, body } of lessons) {
    assert.match(body, /^## Fontes$/m, file);
    assert.doesNotMatch(body, /o vídeo menciona|no guia|transcriç|\bHigor\b|\bMaja\b|R\$ ?\d/i, file);
  }
});

test('todas as proteções dos diagramas têm explicação', () => {
  for (const diagram of Object.values(systemDiagrams)) {
    const listed = diagramProtections(diagram);
    assert.ok(listed.length > 0);
    for (const { code, text } of listed) {
      assert.ok(code in PROTECTIONS, `${diagram.id}: ${code}`);
      assert.ok(text.length > 10);
    }
  }
});

test('a duração aparece em texto e no formato dos dados estruturados', () => {
  assert.equal(formatDuration(40), '1 min');
  assert.equal(formatDuration(1033), '17 min');
  assert.equal(formatDuration(3600), '1 h');
  assert.equal(formatDuration(4380), '1 h 13 min');
  assert.equal(isoDuration(1033), 'PT17M13S');
  assert.equal(isoDuration(3600), 'PT1H');
  assert.equal(isoDuration(0), 'PT0S');
});

test('o progresso ignora dados inválidos e aulas que não existem mais', () => {
  const ids = ['conceitos-basicos', 'sistemas-modernos'];
  assert.deepEqual([...parseProgress('["introducao","sistemas-modernos"]', ids)], ['sistemas-modernos']);
  assert.equal(parseProgress(null, ids).size, 0);
  assert.equal(parseProgress('{quebrado', ids).size, 0);
  assert.equal(parseProgress('{"a":1}', ids).size, 0);
});
