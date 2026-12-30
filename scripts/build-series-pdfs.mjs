#!/usr/bin/env node
// Gera os PDFs de apoio (cheatsheet e checklist) das aulas do curso a partir dos YAML editoriais.
// Saída: public/downloads/series/sistemas-eletricos-motorhomes/ (arquivos publicados junto com o site).
// Uso: node scripts/build-series-pdfs.mjs

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { jsPDF } from 'jspdf';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(projectRoot, 'content', 'series', 'sistemas-eletricos-motorhomes', 'downloads');
const outputDir = path.join(projectRoot, 'public', 'downloads', 'series', 'sistemas-eletricos-motorhomes');

const MARGIN = 18;
const PAGE_BOTTOM = 280;
const TEXT_WIDTH = 210 - MARGIN * 2;

// jsPDF usa a fonte padrão Helvetica (Latin-1). Caracteres fora desse conjunto são rejeitados aqui.
export function assertLatin1(text, source) {
  const invalid = [...text].filter((char) => char.charCodeAt(0) > 255);
  if (invalid.length > 0) {
    throw new Error(`${source}: caracteres fora do Latin-1 (${[...new Set(invalid)].join(' ')}). Use "x" e "/".`);
  }
}

export function validateSpec(spec, source) {
  if (!spec || typeof spec !== 'object') throw new Error(`${source}: YAML vazio ou inválido.`);
  for (const key of ['title', 'file_name', 'footer']) {
    if (typeof spec[key] !== 'string' || spec[key].trim() === '') throw new Error(`${source}: campo "${key}" obrigatório.`);
  }
  if (!/^[a-z0-9-]+\.pdf$/.test(spec.file_name)) throw new Error(`${source}: file_name deve ser um nome simples em minúsculas terminado em .pdf.`);
  if (!Array.isArray(spec.sections) || spec.sections.length === 0) throw new Error(`${source}: informe ao menos uma seção.`);
  for (const section of spec.sections) {
    if (typeof section.heading !== 'string' || !Array.isArray(section.items)) throw new Error(`${source}: cada seção precisa de heading e items.`);
    for (const item of section.items) {
      if (typeof item !== 'string') throw new Error(`${source}: itens devem ser texto.`);
      assertLatin1(item, source);
    }
  }
  for (const key of ['title', 'footer']) assertLatin1(spec[key], source);
  for (const section of spec.sections) assertLatin1(section.heading, source);
}

export function renderPdf(spec) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = MARGIN;

  const ensureSpace = (needed) => {
    if (y + needed > PAGE_BOTTOM) {
      doc.addPage();
      y = MARGIN;
    }
  };

  const writeBlock = (text, { size, style, gap }) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, TEXT_WIDTH);
    const lineHeight = size * 0.45;
    ensureSpace(lines.length * lineHeight + gap);
    doc.text(lines, MARGIN, y);
    y += lines.length * lineHeight + gap;
  };

  writeBlock(spec.title, { size: 16, style: 'bold', gap: 4 });

  for (const section of spec.sections) {
    y += 2;
    writeBlock(section.heading, { size: 12, style: 'bold', gap: 2 });
    for (const item of section.items) {
      const bulletIndent = 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      const lines = doc.splitTextToSize(item, TEXT_WIDTH - bulletIndent);
      const lineHeight = 10.5 * 0.45;
      ensureSpace(lines.length * lineHeight + 1.5);
      doc.text('-', MARGIN, y);
      doc.text(lines, MARGIN + bulletIndent, y);
      y += lines.length * lineHeight + 1.5;
    }
  }

  // Rodapé em todas as páginas, sem marca de rascunho: o PDF já está pronto para ser publicado.
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(spec.footer, MARGIN, 290);
  }

  return Buffer.from(doc.output('arraybuffer'));
}

async function main() {
  const entries = (await readdir(sourceDir)).filter((name) => /\.ya?ml$/i.test(name)).sort();
  if (entries.length === 0) throw new Error(`Nenhum YAML em ${sourceDir}`);

  await mkdir(outputDir, { recursive: true });
  for (const name of entries) {
    const sourcePath = path.join(sourceDir, name);
    const spec = YAML.parse(await readFile(sourcePath, 'utf8'));
    validateSpec(spec, name);
    const pdf = renderPdf(spec);
    const target = path.join(outputDir, spec.file_name);
    await writeFile(target, pdf);
    console.log(`${path.relative(projectRoot, target)} (${pdf.length} bytes)`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
