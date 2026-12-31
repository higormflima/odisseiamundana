#!/usr/bin/env node
// Gera as versões do curso para as fotos da construção escolhidas pelo proprietário.
// Só recorta e corrige luz, contraste e nitidez; as fotos de origem não mudam.
// Uso: node scripts/build-series-photos.mjs

import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(projectRoot, 'media', 'journeys', '2018-construction-motorhome-iveco', 'optimized');
const outputDir = path.join(projectRoot, 'public', 'media', 'series', 'sistemas-eletricos-motorhomes', 'photos');

/** Recortes em pixels da foto de origem (2400 px de largura). */
const photos = [
  { source: 'construction-009', name: 'iveco-paineis-lateral', crop: [140, 222, 2204, 1240], brightness: 1.12, saturation: 1.1, contrast: 1.06 },
  { source: 'construction-010', name: 'iveco-teto-visto-de-cima', crop: [211, 270, 2110, 1187], brightness: 1.12, saturation: 1.08, contrast: 1.06 },
  // O recorte mostra a bateria e os cabos e deixa a placa do veículo de fora.
  { source: 'construction-017', name: 'iveco-bateria-no-bagageiro', crop: [1031, 293, 1369, 1027], brightness: 1.12, saturation: 1.08, contrast: 1.05 },
  { source: 'construction-047', name: 'iveco-paineis-instalados', crop: [0, 94, 2180, 1453], brightness: 1, saturation: 1.08, contrast: 1.05 },
];
const widths = [1360, 720];

await mkdir(outputDir, { recursive: true });
for (const { source, name, crop: [left, top, width, height], brightness, saturation, contrast } of photos) {
  const edited = await sharp(path.join(sourceDir, `${source}.webp`))
    .extract({ left, top, width, height })
    .modulate({ brightness, saturation })
    .linear(contrast, -128 * (contrast - 1))
    .toBuffer();
  for (const target of widths) {
    const file = `${name}-${target}.webp`;
    const info = await sharp(edited).resize({ width: target }).sharpen({ sigma: 0.6 }).webp({ quality: 80 }).toFile(path.join(outputDir, file));
    console.log(`${file}: ${info.width} × ${info.height}, ${Math.round(info.size / 1024)} KB`);
  }
}
