// Gera os diagramas dos três exemplos de docs/regras-diagrama-eletrico.pt-BR.md, para a revisão técnica.
// Uso: node --experimental-strip-types scripts/build-diagram-examples.mjs [pasta para prévias em PNG]

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildElectricalSystem } from '../src/lib/solar/installation.ts';
import { buildDiagramSheets, sheetToSvg } from '../src/lib/solar/single-line-diagram.ts';
import { buildVisualDiagram, visualToHtml } from '../src/lib/solar/visual-diagram.ts';
import { examples } from '../tests/fixtures/installation-examples.mjs';

export const outputDir = path.resolve(import.meta.dirname, '../docs/diagram-examples');

const names = { basic: 'Exemplo 1: básico, 12 V', lithium: 'Exemplo 2: lítio com DC-DC, 12 V', complete: 'Exemplo 3: completo, 24 V e 220 V' };

export function exampleFiles() {
  return Object.entries(examples).flatMap(([id, example]) =>
    buildDiagramSheets(buildElectricalSystem(example), { projectName: names[id], date: '2026-12-31' })
      .map((sheet, index) => ({ name: `${id}-${index + 1}.svg`, svg: sheetToSvg(sheet) })));
}

/** Diagrama simples dos mesmos exemplos, em páginas que abrem direto no navegador. */
export function visualExampleFiles() {
  return Object.entries(examples).map(([id, example]) => (
    { name: `${id}-simples.html`, html: visualToHtml(buildVisualDiagram(buildElectricalSystem(example), { projectName: names[id] })) }
  ));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(outputDir, { recursive: true });
  const previewDir = process.argv[2];
  if (previewDir) await mkdir(previewDir, { recursive: true });
  for (const { name, svg } of exampleFiles()) {
    await writeFile(path.join(outputDir, name), svg);
    if (previewDir) {
      const { default: sharp } = await import('sharp');
      await sharp(Buffer.from(svg), { density: 130 }).png().toFile(path.join(previewDir, name.replace('.svg', '.png')));
    }
    console.log(name);
  }
  for (const { name, html } of visualExampleFiles()) {
    await writeFile(path.join(outputDir, name), html);
    console.log(name);
  }
}
