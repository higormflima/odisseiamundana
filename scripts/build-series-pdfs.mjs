#!/usr/bin/env node
// Gera os materiais em PDF do curso de elétrica a partir dos YAML editoriais.
// Entrada: content/series/<série>/downloads/*.yaml. Saída: public/downloads/series/<série>/.
// Os arquivos `*.en.yaml` (com `language: en`) geram as versões em inglês.
// Uso: node --experimental-strip-types scripts/build-series-pdfs.mjs

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { fontCharacters, renderPdf, validateSpec } from './series-pdf-renderer.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SERIES_ID = 'sistemas-eletricos-motorhomes';
export const sourceDir = path.join(projectRoot, 'content', 'series', SERIES_ID, 'downloads');
export const outputDir = path.join(projectRoot, 'public', 'downloads', 'series', SERIES_ID);
const brandingDir = path.join(projectRoot, 'public', 'media', 'branding');

export async function loadAssets() {
  const names = ['Manrope-Regular', 'Manrope-Bold', 'DMSerifDisplay-Regular'];
  const files = await Promise.all(names.map((name) => readFile(path.join(brandingDir, 'fonts', `${name}.ttf`))));
  return {
    fonts: Object.fromEntries(names.map((name, index) => [name, files[index]])),
    logo: new Uint8Array(await readFile(path.join(brandingDir, 'optimized', 'logo-pdf.png'))),
  };
}

export async function loadSpecs() {
  const names = (await readdir(sourceDir)).filter((name) => name.endsWith('.yaml')).sort();
  return Promise.all(names.map(async (name) => ({ name, spec: YAML.parse(await readFile(path.join(sourceDir, name), 'utf8')) })));
}

/** Valida e desenha um material, conferindo o número de páginas anunciado no site. */
export function buildMaterial({ name, spec }, assets) {
  validateSpec(spec, name, fontCharacters(assets.fonts['Manrope-Regular']));
  const { buffer, pages } = renderPdf(spec, assets);
  if (pages !== spec.pages) throw new Error(`${name}: o PDF tem ${pages} páginas, mas o YAML informa ${spec.pages}.`);
  return buffer;
}

async function main() {
  const assets = await loadAssets();
  await mkdir(outputDir, { recursive: true });
  for (const material of await loadSpecs()) {
    const buffer = buildMaterial(material, assets);
    await writeFile(path.join(outputDir, material.spec.file_name), buffer);
    console.log(`${material.spec.file_name}: ${material.spec.pages} página(s), ${Math.round(buffer.length / 1024)} KB`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
