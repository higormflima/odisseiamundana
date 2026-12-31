import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import YAML from 'yaml';
import { buildMaterial, loadAssets, loadSpecs, outputDir } from '../scripts/build-series-pdfs.mjs';
import { CABLE_AMPACITY, awgFor } from '../src/lib/series/calculators.ts';
import { PROTECTIONS, diagramPrimitives, diagramProtections, localizedDiagram, systemDiagrams } from '../src/lib/series/diagrams.ts';
import { formatDuration, isoDuration } from '../src/lib/series/format.ts';
import { parseProgress } from '../src/scripts/courseProgress.ts';

const root = path.resolve(import.meta.dirname, '..');
const courseDir = path.join(root, 'content', 'series', 'sistemas-eletricos-motorhomes');

async function loadPages() {
  const lessons = (await readdir(path.join(courseDir, 'lessons'))).map((name) => path.join('lessons', name));
  return Promise.all(['hub.mdx', 'hub.en.mdx', ...lessons].map(async (file) => {
    const source = await readFile(path.join(courseDir, file), 'utf8');
    const [, data, body] = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    return { file, data: YAML.parse(data), body };
  }));
}

test('cada material gera o PDF com as páginas anunciadas e já está publicado na pasta de downloads', async () => {
  const [assets, specs] = await Promise.all([loadAssets(), loadSpecs()]);
  assert.equal(specs.length, 14);
  assert.equal(new Set(specs.map(({ spec }) => spec.file_name)).size, specs.length);
  for (const material of specs) {
    const pdf = buildMaterial(material, assets);
    assert.equal(Buffer.from(pdf).subarray(0, 5).toString(), '%PDF-', material.name);
    assert.ok(existsSync(path.join(outputDir, material.spec.file_name)), `falta gerar ${material.spec.file_name}`);
  }
});

test('os PDFs preenchíveis mantêm os campos de formulário e o nome acessível', async () => {
  const [assets, specs] = await Promise.all([loadAssets(), loadSpecs()]);
  for (const checklist of specs.filter(({ spec }) => spec.material_id === 'checklist')) {
    const text = Buffer.from(buildMaterial(checklist, assets)).toString('latin1');
    assert.ok(text.includes('/AcroForm'));
    assert.ok((text.match(/\/FT \/Tx/g) ?? []).length > 100);
    assert.ok((text.match(/\/FT \/Btn/g) ?? []).length > 30);
    assert.ok(text.includes('/TU ('));
  }
});

test('cada página e cada material têm versão em português e em inglês com os mesmos dados', async () => {
  const pages = await loadPages();
  for (const { file, data } of pages.filter((page) => page.data.language === 'pt')) {
    const english = pages.find((page) => page.data.language === 'en' && page.data.lesson_id === data.lesson_id);
    assert.ok(english, `${file}: falta a versão em inglês`);
    for (const key of ['series_id', 'youtube_video_id', 'sort_order', 'icon']) assert.equal(english.data[key], data[key], `${english.file}: ${key}`);
    if (data.lesson_id) assert.ok(english.data.slug, `${english.file}: falta o endereço em inglês`);
    assert.notEqual(english.data.share_image, data.share_image);
  }
  const specs = (await loadSpecs()).map(({ spec }) => spec);
  for (const spec of specs.filter(({ language }) => language !== 'en')) {
    const english = specs.find((other) => other.language === 'en' && other.material_id === spec.material_id);
    assert.ok(english, `${spec.file_name}: falta a versão em inglês`);
    for (const key of ['kind', 'pages', 'sort_order', 'lesson_ids']) assert.deepEqual(english[key], spec[key], `${english.file_name}: ${key}`);
    assert.deepEqual(
      english.sections.map(({ blocks }) => blocks.map(({ type }) => type)),
      spec.sections.map(({ blocks }) => blocks.map(({ type }) => type)),
      `${english.file_name}: os blocos diferem do português`,
    );
  }
});

test('o inglês não leva a páginas em português nem deixa texto sem traduzir', async () => {
  for (const { file, body } of (await loadPages()).filter(({ data }) => data.language === 'en')) {
    assert.doesNotMatch(body, /\]\(\/pt\//, file);
    assert.doesNotMatch(body, /[ãõç]|\d,\d{1,2}\b(?!\d)/i, file);
  }
  for (const id of Object.keys(systemDiagrams)) {
    const texts = diagramPrimitives(localizedDiagram(id, 'en')).filter(({ type }) => type === 'text').map(({ text }) => text);
    assert.doesNotMatch(texts.join(' '), /[ãõçáéíóúê]/i, id);
  }
});

test('a bitola AWG sugerida nunca é mais fina que a métrica', () => {
  const area = (awg) => {
    const gauge = awg.includes('/') ? 1 - Number(awg.split('/')[0]) : Number(awg);
    return (Math.PI / 4) * (0.127 * 92 ** ((36 - gauge) / 39)) ** 2;
  };
  for (const { section } of CABLE_AMPACITY) assert.ok(area(awgFor(section)) >= section, `${section} mm² → ${awgFor(section)} AWG`);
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
  const pages = await loadPages();
  for (const [language, sources] of [['pt', /^## Fontes$/m], ['en', /^## Sources$/m]]) {
    const lessons = pages.filter(({ data }) => data.lesson_id && data.language === language);
    assert.deepEqual(lessons.map(({ data }) => data.sort_order).sort(), [1, 2, 3, 4, 5]);
    for (const { file, body } of lessons) {
      assert.match(body, sources, file);
      assert.doesNotMatch(body, /o vídeo menciona|no guia|transcri|\bHigor\b|\bMaja\b|R\$ ?\d/i, file);
    }
  }
});

test('todas as proteções dos diagramas têm explicação', () => {
  for (const diagram of Object.values(systemDiagrams)) {
    for (const language of ['pt', 'en']) {
      const listed = diagramProtections(diagram, language);
      assert.ok(listed.length > 0);
      for (const { code, text } of listed) {
        assert.ok(code in PROTECTIONS, `${diagram.id}: ${code}`);
        assert.ok(text.length > 10);
      }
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
