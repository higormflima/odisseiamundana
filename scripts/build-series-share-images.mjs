#!/usr/bin/env node
// Gera a imagem de compartilhamento (1200 × 630) de cada página do curso, a partir do frontmatter dos MDX.
// Uso: node scripts/build-series-share-images.mjs

import { mkdir, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import YAML from 'yaml';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const courseDir = path.join(projectRoot, 'content', 'series', 'sistemas-eletricos-motorhomes');
const fontsDir = path.join(projectRoot, 'public', 'media', 'branding', 'fonts');
const logoPath = path.join(projectRoot, 'public', 'media', 'branding', 'optimized', 'logo-pdf.png');

const escapeMarkup = (text) => text.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);

/** Camada de texto desenhada com a fonte do projeto, sem depender das fontes instaladas no computador. */
async function textLayer(text, { font, file, size, color, width, left, top }) {
  const input = await sharp({
    text: {
      text: `<span foreground="${color}">${escapeMarkup(text)}</span>`,
      font: `${font} ${size}`, fontfile: path.join(fontsDir, file), width, rgba: true, dpi: 72, spacing: 4,
    },
  }).png().toBuffer({ resolveWithObject: true });
  return { layer: { input: input.data, left, top }, height: input.info.height };
}

const background = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs><radialGradient id="g" cx="0.92" cy="0.1" r="0.75"><stop offset="0" stop-color="#ffc91f" stop-opacity="0.38"/><stop offset="1" stop-color="#ffc91f" stop-opacity="0"/></radialGradient></defs>
  <rect width="1200" height="630" fill="#131619"/>
  <rect width="1200" height="630" fill="url(#g)"/>
  <circle cx="1080" cy="96" r="42" fill="#ffc91f"/>
  <path d="M0 560 130 470l90 60 120-110 150 120 90-50 140 76 120-60 160 84H1200v90H0z" fill="#1f2428"/>
  <path d="M0 566h1200" stroke="#ffc91f" stroke-width="6"/>
  <g transform="translate(630 268) scale(0.74)">
    <path d="M92 190a18 18 0 0 1 18-18h432a26 26 0 0 1 22 12l30 50h36a22 22 0 0 1 19 11l30 52 14 8a16 16 0 0 1 8 14v48a10 10 0 0 1-10 10H102a10 10 0 0 1-10-10z" fill="#2c3237" stroke="#aeb5bb" stroke-width="4"/>
    <path d="M592 250h34a10 10 0 0 1 9 5l21 41h-64z" fill="#131619" stroke="#aeb5bb" stroke-width="4"/>
    <path d="M150 148h132v16H150zM304 148h132v16H304z" fill="#123247" stroke="#ffc91f" stroke-width="4"/>
    <rect x="130" y="206" width="396" height="116" rx="12" fill="#131619" stroke="#59616a" stroke-width="3"/>
    <path d="m338 214-48 58h34l-14 44 56-64h-36z" fill="#ffc91f"/>
    <g fill="#131619" stroke="#aeb5bb" stroke-width="5"><circle cx="208" cy="376" r="36"/><circle cx="606" cy="376" r="36"/></g>
    <g fill="none" stroke="#ffc91f" stroke-width="4"><circle cx="208" cy="376" r="14"/><circle cx="606" cy="376" r="14"/></g>
  </g>
</svg>`;

async function frontmatter(file) {
  const source = await readFile(file, 'utf8');
  return YAML.parse(source.match(/^---\r?\n([\s\S]*?)\r?\n---/)[1]);
}

const lessonFiles = (await readdir(path.join(courseDir, 'lessons'))).filter((name) => name.endsWith('.mdx')).map((name) => path.join(courseDir, 'lessons', name));
const logo = await sharp(logoPath).resize({ height: 92 }).toBuffer();

const eyebrows = {
  pt: (page) => (page.lesson_id ? `Aula ${page.sort_order} · Curso de elétrica para motorhome` : '5 aulas · Calculadoras · Materiais em PDF'),
  en: (page) => (page.lesson_id ? `Lesson ${page.sort_order} · Motorhome electrical course` : '5 lessons · Calculators · PDF downloads'),
};

for (const file of [path.join(courseDir, 'hub.mdx'), path.join(courseDir, 'hub.en.mdx'), ...lessonFiles]) {
  const page = await frontmatter(file);
  const eyebrow = await textLayer(eyebrows[page.language](page), {
    font: 'Manrope Bold', file: 'Manrope-Bold.ttf', size: 29, color: '#ffc91f', width: 900, left: 70, top: 74,
  });
  const title = await textLayer(page.title, {
    font: 'DM Serif Display', file: 'DMSerifDisplay-Regular.ttf', size: 72, color: '#f2efe8', width: 780, left: 70, top: 132,
  });
  const site = await textLayer('odisseiamundana.com', {
    font: 'Manrope Bold', file: 'Manrope-Bold.ttf', size: 25, color: '#f2efe8', width: 500, left: 176, top: 488,
  });
  const target = path.join(projectRoot, 'public', page.share_image);
  await mkdir(path.dirname(target), { recursive: true });
  await sharp(Buffer.from(background))
    .composite([eyebrow.layer, title.layer, site.layer, { input: logo, left: 70, top: 454 }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(target);
  console.log(page.share_image);
}
