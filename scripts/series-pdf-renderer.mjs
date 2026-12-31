// Desenha os materiais do curso em PDF a partir dos blocos descritos nos YAML editoriais.
// Cada tipo de bloco tem uma função que desenha e devolve a altura usada; com `dry`, ela só mede.

import { createHash } from 'node:crypto';
import { jsPDF, AcroForm } from 'jspdf';
import { localeSettings } from '../src/i18n/config.ts';
import { courseSlugs } from '../src/i18n/course.ts';
import { AMBIENT_FACTORS, CABLE_AMPACITY, awgFor, maxCableLength } from '../src/lib/series/calculators.ts';
import { diagramPrimitives, diagramProtections, localizedDiagram } from '../src/lib/series/diagrams.ts';

// Textos fixos dos PDFs; o conteúdo de cada material vem do YAML.
const TEXT = {
  pt: {
    course: 'Curso de elétrica para motorhome',
    footer: 'Material de estudo. Não substitui o projeto de um profissional habilitado.',
    current: 'Corrente', ambient: 'Ambiente', upTo: 'até', protections: 'Proteções',
    legend: { pv: 'Painéis', dc: '12 V, corrente contínua', ac: '127 V ou 220 V, corrente alternada' },
    diagramNote: 'Diagrama simplificado: cada linha é o par positivo e negativo. Bitolas e valores dependem do seu projeto. A parte de 127 V ou 220 V exige eletricista habilitado.',
    blankLabel: 'Etiqueta em branco', circuit: 'Circuito', fuse: 'Fusível (A)', circuitFuse: 'Fusível do circuito', row: 'Linha',
  },
  en: {
    course: 'Motorhome electrical course',
    footer: 'Study material. It does not replace a design by a qualified professional.',
    current: 'Current', ambient: 'Ambient', upTo: 'up to', protections: 'Protection',
    legend: { pv: 'Panels', dc: '12 V, direct current', ac: '120 V or 230 V, alternating current' },
    diagramNote: 'Simplified diagram: each line is the positive and negative pair. Cable sizes and ratings depend on your design. The 120 V or 230 V side requires a qualified electrician.',
    blankLabel: 'Blank label', circuit: 'Circuit', fuse: 'Fuse (A)', circuitFuse: 'Fuse for circuit', row: 'Row',
  },
};
const MARGIN = 14;
const HEADER_HEIGHT = 40;
const FOOTER_HEIGHT = 14;
const POINT = 0.3528; // mm por ponto tipográfico

const COLORS = {
  ink: '#1f2226', soft: '#5a5f64', night: '#1c2024', energy: '#ffc91f', line: '#cfcac0', zebra: '#f7f5ef', white: '#ffffff', field: '#fffbea',
};
const KIND = {
  pv: { stroke: '#d19c00', fill: '#fff3c4' },
  dc: { stroke: '#c9620a', fill: '#ffe6cf' },
  ac: { stroke: '#007aa5', fill: '#d5effa' },
};
const TONE = {
  tip: { stroke: '#d19c00', fill: '#fff8de' },
  danger: { stroke: '#c9620a', fill: '#fff0e2' },
};

/** Lê a tabela cmap (formato 4) de uma fonte TTF e devolve os caracteres que ela desenha. */
export function fontCharacters(buffer) {
  const tables = buffer.readUInt16BE(4);
  let cmap = 0;
  for (let index = 0; index < tables; index += 1) {
    const record = 12 + index * 16;
    if (buffer.toString('latin1', record, record + 4) === 'cmap') cmap = buffer.readUInt32BE(record + 8);
  }
  const characters = new Set();
  for (let index = 0; index < buffer.readUInt16BE(cmap + 2); index += 1) {
    const table = cmap + buffer.readUInt32BE(cmap + 8 + index * 8);
    if (buffer.readUInt16BE(table) !== 4) continue;
    const segments = buffer.readUInt16BE(table + 6) / 2;
    for (let segment = 0; segment < segments; segment += 1) {
      const end = buffer.readUInt16BE(table + 14 + segment * 2);
      const start = buffer.readUInt16BE(table + 16 + segments * 2 + segment * 2);
      if (start === 0xffff) continue;
      for (let code = start; code <= end; code += 1) characters.add(String.fromCodePoint(code));
    }
  }
  return characters;
}

function allStrings(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === 'object' && !(value instanceof Date)) return Object.values(value).flatMap(allStrings);
  return [];
}

/** Interrompe a geração se o YAML tiver campo faltando, bloco desconhecido ou caractere que a fonte não desenha. */
export function validateSpec(spec, source, characters) {
  if (!spec || typeof spec !== 'object') throw new Error(`${source}: YAML vazio ou inválido.`);
  for (const key of ['title', 'summary', 'file_name', 'revised']) {
    if (typeof spec[key] !== 'string' || spec[key].trim() === '') throw new Error(`${source}: campo "${key}" obrigatório.`);
  }
  if (!/^[a-z0-9-]+\.pdf$/.test(spec.file_name)) throw new Error(`${source}: file_name deve ser um nome simples em minúsculas terminado em .pdf.`);
  if (!Array.isArray(spec.sections) || spec.sections.length === 0) throw new Error(`${source}: informe ao menos uma seção.`);
  const check = (block) => {
    if (!Object.hasOwn(blocks, block?.type)) throw new Error(`${source}: bloco desconhecido "${block?.type}".`);
    if (block.type === 'columns') [...block.left, ...block.right].forEach(check);
  };
  for (const section of spec.sections) {
    if (typeof section.heading !== 'string' || !Array.isArray(section.blocks)) throw new Error(`${source}: cada seção precisa de heading e blocks.`);
    section.blocks.forEach(check);
  }
  const missing = new Set(allStrings(spec).flatMap((text) => [...text]).filter((char) => char !== '\n' && !characters.has(char)));
  if (missing.size > 0) throw new Error(`${source}: a fonte Manrope não tem estes caracteres: ${[...missing].join(' ')}`);
}

const FORM_BLOCKS = new Set(['form_table', 'fields', 'notes', 'checklist', 'flags', 'panel_labels']);

/** A compressão do jsPDF corrompe campos de formulário; por isso ela só entra em PDFs sem campos. */
const hasFormFields = (list) => list.some((block) =>
  FORM_BLOCKS.has(block.type) || (block.type === 'columns' && hasFormFields([...block.left, ...block.right])));

const lineHeight = (size) => size * POINT * 1.4;

function setFont(ctx, bold, size, color) {
  ctx.doc.setFont('Manrope', bold ? 'bold' : 'normal');
  ctx.doc.setFontSize(size);
  if (color) ctx.doc.setTextColor(color);
}

/** Texto com quebra de linha e **negrito**. Devolve a altura ocupada. */
function richText(ctx, text, x, y, width, { size = 9.5, color = COLORS.ink, bold = false, align = 'left' } = {}) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = [];
    let used = 0;
    paragraph.split('**').forEach((part, index) => {
      const strong = bold || index % 2 === 1;
      for (const word of part.split(/(\s+)/).filter(Boolean)) {
        setFont(ctx, strong, size);
        const wordWidth = ctx.doc.getTextWidth(word);
        if (used + wordWidth > width && word.trim() && line.length > 0) {
          lines.push(line);
          line = [];
          used = 0;
        }
        if (!word.trim() && line.length === 0) continue;
        line.push({ word, strong, wordWidth });
        used += wordWidth;
      }
    });
    lines.push(line);
  }
  if (!ctx.dry) {
    lines.forEach((line, index) => {
      const total = line.reduce((sum, { wordWidth }) => sum + wordWidth, 0);
      let cursor = align === 'center' ? x + (width - total) / 2 : x;
      const baseline = y + index * lineHeight(size) + size * POINT * 1.05;
      for (const { word, strong, wordWidth } of line) {
        setFont(ctx, strong, size, color);
        ctx.doc.text(word, cursor, baseline);
        cursor += wordWidth;
      }
    });
  }
  return lines.length * lineHeight(size);
}

function box(ctx, x, y, w, h, { fill, stroke, radius = 0, line = 0.3, dash } = {}) {
  if (ctx.dry) return;
  const { doc } = ctx;
  if (fill) doc.setFillColor(fill);
  if (stroke) doc.setDrawColor(stroke);
  doc.setLineWidth(line);
  doc.setLineDashPattern(dash ?? [], 0);
  const mode = fill && stroke ? 'FD' : fill ? 'F' : 'S';
  if (radius) doc.roundedRect(x, y, w, h, radius, radius, mode);
  else doc.rect(x, y, w, h, mode);
  doc.setLineDashPattern([], 0);
}

/** Nome acessível do campo; o jsPDF não oferece essa opção, então a chave TU entra direto no objeto. */
function describeField(field, label) {
  const text = label.replaceAll('**', '').replace(/[^\x20-\xff]/g, '').replace(/[\\()]/g, '\\$&');
  Object.defineProperty(field, 'TU', { value: `(${text})`, enumerable: true, configurable: false });
}

function textField(ctx, label, x, y, w, h, value = '') {
  if (ctx.dry) return;
  const field = new AcroForm.TextField();
  ctx.fields.count += 1;
  field.fieldName = `campo_${ctx.fields.count}`;
  describeField(field, label);
  field.Rect = [x, y, w, h];
  field.fontSize = 9;
  field.maxFontSize = 9;
  if (value) field.value = value;
  ctx.doc.addField(field);
}

function checkbox(ctx, label, x, y, size) {
  if (ctx.dry) return;
  box(ctx, x, y, size, size, { fill: COLORS.white, stroke: COLORS.ink, radius: 0.6, line: 0.35 });
  const field = new AcroForm.CheckBox();
  ctx.fields.count += 1;
  field.fieldName = `item_${ctx.fields.count}`;
  describeField(field, label);
  field.Rect = [x, y, size, size];
  field.appearanceState = 'Off';
  field.value = 'Off';
  ctx.doc.addField(field);
}

/** Tabela simples; `cell` permite trocar o texto por um campo de formulário. */
function drawTable(ctx, x, y, width, { columns, widths, rows, cell, rowHeight = 0, size = 8.8, center = false }) {
  const total = widths.reduce((sum, value) => sum + value, 0);
  const cols = widths.map((value) => (value / total) * width);
  const starts = cols.map((_, index) => x + cols.slice(0, index).reduce((sum, value) => sum + value, 0));
  const pad = 1.8;
  const measure = (values, bold) => Math.max(rowHeight, ...values.map((value, index) =>
    richText({ ...ctx, dry: true }, value ?? '', 0, 0, cols[index] - pad * 2, { size, bold }) + pad * 2));
  const drawHeader = (top) => {
    const height = measure(columns, true);
    box(ctx, x, top, width, height, { fill: COLORS.night });
    columns.forEach((column, index) => richText(ctx, column, starts[index] + pad, top + pad, cols[index] - pad * 2, {
      size, bold: true, color: COLORS.energy, align: center && index > 0 ? 'center' : 'left',
    }));
    return height;
  };
  let cursor = y + drawHeader(y);
  rows.forEach((row, rowIndex) => {
    const height = measure(row, false);
    if (ctx.breakIfNeeded && cursor + height > ctx.bottom) {
      cursor = ctx.breakIfNeeded();
      cursor += drawHeader(cursor);
    }
    if (rowIndex % 2 === 0) box(ctx, x, cursor, width, height, { fill: COLORS.zebra });
    box(ctx, x, cursor + height, width, 0, { stroke: COLORS.line, line: 0.15 });
    row.forEach((value, index) => {
      if (cell?.(value, rowIndex, index, starts[index], cursor, cols[index], height)) return;
      const textHeight = measure([value], false) - pad * 2;
      const offset = rowHeight ? Math.max(pad, (height - Math.min(textHeight, height)) / 2) : pad;
      richText(ctx, value ?? '', starts[index] + pad, cursor + offset, cols[index] - pad * 2, { size, align: center && index > 0 ? 'center' : 'left' });
    });
    cursor += height;
  });
  return cursor - y;
}

const formatNumber = (ctx, value) => value.toLocaleString(localeSettings[ctx.lang].intl, { maximumFractionDigits: 1 });
/** Bitola no topo da coluna; em inglês, com o AWG embaixo. */
const cableSize = (ctx, section) => `${formatNumber(ctx, section)} mm²${ctx.lang === 'en' ? `\n${awgFor(section)} AWG` : ''}`;

const blocks = {
  text: (ctx, block, x, y, w) => richText(ctx, block.text, x, y, w, block.small ? { size: 8, color: COLORS.soft } : {}),

  bullets(ctx, block, x, y, w) {
    let cursor = y;
    for (const item of block.items) {
      if (!ctx.dry) {
        ctx.doc.setFillColor(COLORS.energy);
        ctx.doc.circle(x + 1.3, cursor + 2.1, 1, 'F');
      }
      cursor += richText(ctx, item, x + 5, cursor, w - 5) + 1.4;
    }
    return cursor - y;
  },

  steps(ctx, block, x, y, w) {
    let cursor = y;
    block.items.forEach((item, index) => {
      if (!ctx.dry) {
        ctx.doc.setFillColor(COLORS.night);
        ctx.doc.circle(x + 2.6, cursor + 2.5, 2.6, 'F');
        setFont(ctx, true, 8.5, COLORS.energy);
        ctx.doc.text(String(index + 1), x + 2.6, cursor + 3.55, { align: 'center' });
      }
      cursor += Math.max(5.2, richText(ctx, item, x + 8, cursor + 0.4, w - 8)) + 1.6;
    });
    return cursor - y;
  },

  formula(ctx, block, x, y, w) {
    const pad = 3.5;
    const titleHeight = lineHeight(8.5);
    const inner = w - pad * 2;
    const measure = { ...ctx, dry: true };
    const formulaHeight = richText(measure, block.formula, 0, 0, inner, { size: 11.5, bold: true });
    const noteHeight = richText(measure, block.note, 0, 0, inner, { size: 8.5 });
    const height = pad * 2 + titleHeight + formulaHeight + noteHeight + 2;
    box(ctx, x, y, w, height, { fill: COLORS.night, radius: 2 });
    richText(ctx, block.title, x + pad, y + pad, inner, { size: 8.5, bold: true, color: COLORS.energy });
    richText(ctx, block.formula, x + pad, y + pad + titleHeight + 0.6, inner, { size: 11.5, bold: true, color: COLORS.white });
    richText(ctx, block.note, x + pad, y + pad + titleHeight + formulaHeight + 1.6, inner, { size: 8.5, color: '#d8d4ca' });
    return height;
  },

  callout(ctx, block, x, y, w) {
    const tone = TONE[block.tone];
    const inner = w - 10;
    const textHeight = richText({ ...ctx, dry: true }, block.text, 0, 0, inner, { size: 9 });
    const height = textHeight + lineHeight(9.5) + 6.5;
    box(ctx, x, y, w, height, { fill: tone.fill, stroke: tone.stroke, radius: 1.6 });
    richText(ctx, block.title, x + 5, y + 3, inner, { size: 9.5, bold: true, color: block.tone === 'danger' ? '#8f4300' : '#6b5000' });
    richText(ctx, block.text, x + 5, y + 3 + lineHeight(9.5) + 0.5, inner, { size: 9 });
    return height;
  },

  table: (ctx, block, x, y, w) => drawTable(ctx, x, y, w, block),

  form_table(ctx, block, x, y, w) {
    const count = block.columns.length;
    const labels = block.first_column;
    const exampleColumns = block.example_columns ?? 0;
    const rows = Array.from({ length: labels?.length ?? block.rows }, (_, row) => Array.from({ length: count }, (_, column) => {
      if (labels && column === 0) return `**${labels[row]}**`;
      if (column <= exampleColumns && column > 0) return block.examples[column - 1][row];
      return '';
    }));
    return drawTable(ctx, x, y, w, {
      ...block,
      rows,
      rowHeight: 8.4,
      size: 8.5,
      cell(value, row, column, left, top, width, height) {
        if (value) return false;
        if (!ctx.dry) {
          box(ctx, left, top, width, height, { fill: COLORS.field, stroke: COLORS.line, line: 0.15 });
          textField(ctx, `${labels?.[row] ?? `${ctx.t.row} ${row + 1}`}: ${block.columns[column]}`, left + 0.6, top + 1, width - 1.2, height - 2);
        }
        return true;
      },
    });
  },

  fields(ctx, block, x, y, w) {
    const gap = 5;
    const width = (w - gap * (block.columns - 1)) / block.columns;
    block.items.forEach((label, index) => {
      const left = x + (index % block.columns) * (width + gap);
      const top = y + Math.floor(index / block.columns) * 14.5;
      richText(ctx, label, left, top, width, { size: 8.3, bold: true, color: COLORS.soft });
      box(ctx, left, top + 4.6, width, 7.6, { fill: COLORS.field, stroke: COLORS.line, radius: 0.8, line: 0.25 });
      textField(ctx, label, left + 1, top + 5.2, width - 2, 6.4);
    });
    return Math.ceil(block.items.length / block.columns) * 14.5 - 1;
  },

  notes(ctx, block, x, y, w) {
    richText(ctx, block.title, x, y, w, { size: 8.3, bold: true, color: COLORS.soft });
    box(ctx, x, y + 5, w, block.height, { fill: COLORS.field, stroke: COLORS.line, radius: 0.8, line: 0.25 });
    if (!ctx.dry) {
      const field = new AcroForm.TextField();
      ctx.fields.count += 1;
      field.fieldName = `notas_${ctx.fields.count}`;
      describeField(field, block.title);
      field.multiline = true;
      field.fontSize = 9;
      field.Rect = [x + 1, y + 6, w - 2, block.height - 2];
      ctx.doc.addField(field);
    }
    return block.height + 5;
  },

  checklist(ctx, block, x, y, w) {
    let cursor = y;
    if (block.title) cursor += richText(ctx, block.title, x, cursor, w, { size: 10.5, bold: true }) + 1.4;
    for (const item of block.items) {
      checkbox(ctx, item, x, cursor + 0.2, 4);
      cursor += Math.max(4.6, richText(ctx, item, x + 6.6, cursor, w - 6.6)) + 2;
    }
    return cursor - y;
  },

  columns(ctx, block, x, y, w) {
    const gap = 7;
    const width = (w - gap) / 2;
    const inner = { ...ctx, breakIfNeeded: undefined };
    return Math.max(stack(inner, block.left, x, y, width), stack(inner, block.right, x + width + gap, y, width));
  },

  length_table(ctx, block, x, y, w) {
    return drawTable(ctx, x, y, w, {
      columns: [ctx.t.current, ...block.sections.map((section) => cableSize(ctx, section))],
      widths: [14, ...block.sections.map(() => 10)],
      rows: block.currents.map((current) => [`**${current} A**`, ...block.sections.map((section) => {
        const length = maxCableLength({ current, section, voltage: block.voltage });
        return length === undefined ? '–' : `${formatNumber(ctx, Math.floor(length * 10) / 10)} m`;
      })]),
      center: true,
      size: 9,
    });
  },

  ampacity_table(ctx, block, x, y, w) {
    const cables = CABLE_AMPACITY.filter(({ section }) => block.sections.includes(section));
    return drawTable(ctx, x, y, w, {
      columns: [ctx.t.ambient, ...cables.map(({ section }) => cableSize(ctx, section))],
      widths: [17, ...cables.map(() => 10)],
      rows: Object.entries(AMBIENT_FACTORS).map(([ambient, factor]) => [
        `**${ctx.t.upTo} ${ambient} °C**`, ...cables.map(({ amps }) => `${Math.floor(amps * factor)} A`),
      ]),
      center: true,
      size: 7.8,
    });
  },

  diagram(ctx, block, x, y, w) {
    const diagram = localizedDiagram(block.id, ctx.lang);
    const height = ctx.bottom - y;
    const list = diagramProtections(diagram, ctx.lang);
    const listWidth = 68;
    const area = w - listWidth - 8;
    const scale = Math.min(area / diagram.width, (height - 24) / diagram.height);
    if (ctx.dry) return height - 1;
    const { doc } = ctx;
    const textHeight = richText(ctx, diagram.description, x, y, area, { size: 9 });
    const top = y + textHeight + 3;
    const px = (value) => x + value * scale;
    const py = (value) => top + value * scale;
    for (const shape of diagramPrimitives(diagram)) {
      if (shape.type === 'path') {
        doc.setDrawColor(KIND[shape.role].stroke);
        doc.setLineWidth(0.75);
        shape.points.slice(1).forEach(([px2, py2], index) => {
          const [px1, py1] = shape.points[index];
          doc.line(px(px1), py(py1), px(px2), py(py2));
        });
      } else if (shape.type === 'rect') {
        const { stroke, fill } = KIND[shape.kind];
        box(ctx, px(shape.x), py(shape.y), shape.w * scale, shape.h * scale, {
          fill: { bus: stroke, protection: COLORS.white, node: fill }[shape.role], stroke, radius: shape.r * scale, line: 0.45,
        });
      } else {
        const color = { title: COLORS.ink, detail: COLORS.soft, code: KIND[shape.kind].stroke }[shape.role];
        setFont(ctx, shape.bold, (shape.size * scale) / POINT, color);
        doc.text(shape.text, px(shape.x), py(shape.y), { align: shape.align });
      }
    }
    const left = x + w - listWidth;
    let cursor = y + richText(ctx, ctx.t.protections, left, y, listWidth, { size: 11, bold: true }) + 1;
    for (const { code, text } of list) {
      richText(ctx, code, left, cursor, 10, { size: 9, bold: true, color: '#8f4300' });
      cursor += richText(ctx, text, left + 9, cursor, listWidth - 9, { size: 8.6 }) + 1.6;
    }
    cursor += 2;
    for (const [kind, label] of Object.entries(ctx.t.legend)) {
      box(ctx, left, cursor + 1.3, 7, 1.2, { fill: KIND[kind].stroke });
      cursor += richText(ctx, label, left + 9, cursor, listWidth - 9, { size: 8.6 }) + 0.6;
    }
    cursor += 2;
    richText(ctx, ctx.t.diagramNote, left, cursor, listWidth, { size: 8, color: COLORS.soft });
    return height - 1;
  },

  flags(ctx, block, x, y, w) {
    const gap = 5;
    const width = (w - gap) / 2;
    const height = 12.6;
    block.items.forEach(({ text, kind }, index) => {
      const left = x + (index % 2) * (width + gap);
      const top = y + Math.floor(index / 2) * (height + 2.2);
      const half = width / 2;
      const { stroke, fill } = KIND[kind];
      box(ctx, left, top, width, height, { fill, stroke: COLORS.soft, line: 0.2, dash: [1.2, 1] });
      box(ctx, left, top, 2.4, height, { fill: stroke });
      box(ctx, left + width - 2.4, top, 2.4, height, { fill: stroke });
      box(ctx, left + half, top, 0, height, { stroke, line: 0.2, dash: [0.6, 0.8] });
      for (const start of [left + 3.6, left + half + 1.6]) {
        const textWidth = half - 5.2;
        if (text) {
          const size = richText({ ...ctx, dry: true }, text, 0, 0, textWidth, { size: 9.5, bold: true }) > lineHeight(9.5) * 2 ? 7.5 : 9.5;
          const textHeight = richText({ ...ctx, dry: true }, text, 0, 0, textWidth, { size, bold: true });
          richText(ctx, text, start, top + (height - textHeight) / 2, textWidth, { size, bold: true, align: 'center' });
        } else textField(ctx, `${ctx.t.blankLabel} ${index + 1}`, start, top + 3, textWidth, height - 6);
      }
    });
    return Math.ceil(block.items.length / 2) * (height + 2.2);
  },

  panel_labels(ctx, block, x, y, w) {
    const count = 4;
    const gap = 3;
    const width = (w - gap * (count - 1)) / count;
    const height = 23;
    block.items.forEach((name, index) => {
      const left = x + (index % count) * (width + gap);
      const top = y + Math.floor(index / count) * (height + gap);
      box(ctx, left, top, width, height, { stroke: COLORS.soft, line: 0.2, dash: [1.2, 1] });
      box(ctx, left + 1, top + 1, 8.5, height - 2, { fill: COLORS.night });
      if (!ctx.dry) {
        setFont(ctx, true, 13, COLORS.energy);
        ctx.doc.text(String(index + 1), left + 5.25, top + height / 2 + 1.7, { align: 'center' });
      }
      if (name) richText(ctx, name, left + 11.5, top + 3, width - 13, { size: 9.5, bold: true });
      else textField(ctx, `${ctx.t.circuit} ${index + 1}`, left + 11.5, top + 2.4, width - 13.5, 6.5);
      richText(ctx, ctx.t.fuse, left + 11.5, top + 13, 17, { size: 7.5, color: COLORS.soft });
      box(ctx, left + width - 15, top + 12, 13, 7, { fill: COLORS.field, stroke: COLORS.line, line: 0.2 });
      textField(ctx, `${ctx.t.circuitFuse} ${index + 1}`, left + width - 14.5, top + 12.4, 12, 6.2);
    });
    return Math.ceil(block.items.length / count) * (height + gap);
  },

  warnings(ctx, block, x, y, w) {
    const gap = 5;
    const width = (w - gap) / 2;
    const height = 21;
    block.items.forEach(({ title, text, kind }, index) => {
      const left = x + (index % 2) * (width + gap);
      const top = y + Math.floor(index / 2) * (height + 4);
      const { stroke, fill } = KIND[kind];
      box(ctx, left, top, width, height, { fill, stroke: COLORS.soft, line: 0.2, dash: [1.2, 1] });
      box(ctx, left, top, width, 2.6, { fill: stroke });
      richText(ctx, title, left + 4, top + 5.4, width - 8, { size: 11.5, bold: true, align: 'center' });
      richText(ctx, text, left + 4, top + 12.6, width - 8, { size: 9.5, align: 'center' });
    });
    return Math.ceil(block.items.length / 2) * (height + 4);
  },
};

const BLOCK_GAP = 4;

function stack(ctx, list, x, y, width) {
  let cursor = y;
  for (const block of list) cursor += blocks[block.type](ctx, block, x, cursor, width) + BLOCK_GAP;
  return cursor - y - BLOCK_GAP;
}

function drawHeader({ doc, fonts, t }, spec, width, logo) {
  doc.setFillColor(COLORS.night);
  doc.rect(0, 0, width, HEADER_HEIGHT - 7, 'F');
  doc.setFillColor(COLORS.energy);
  doc.rect(0, HEADER_HEIGHT - 7, width, 1.4, 'F');
  // Raio da abertura, ao lado do logotipo.
  const left = width - MARGIN - 12;
  doc.lines([[-6.5, 10.5], [4.6, 0], [-1.6, 8.5], [8.7, -12], [-4.800, 0], [2.2, -7]], left + 6, 7, [1, 1], 'F', true);
  doc.addImage(logo, 'PNG', left - 22, 7.5, 18, 18);
  doc.setFont('Manrope', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(COLORS.energy);
  doc.text(t.course, MARGIN, 10.5);
  doc.setFont('DMSerif', 'normal');
  doc.setTextColor(COLORS.white);
  const available = width - MARGIN * 2 - 42;
  let size = 23;
  doc.setFontSize(size);
  while (doc.getTextWidth(spec.title) > available) doc.setFontSize((size -= 0.5));
  doc.text(spec.title, MARGIN, 20);
  richText({ doc, fonts, dry: false }, spec.summary, MARGIN, 23, available, { size: 8.6, color: '#d8d4ca' });
}

/** Gera o PDF completo. O resultado é idêntico a cada execução para não criar diferenças falsas no Git. */
export function renderPdf(spec, { fonts, logo }) {
  const compress = !hasFormFields(spec.sections.flatMap((section) => section.blocks));
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: spec.orientation ?? 'portrait', compress });
  for (const [file, family, style] of [['Manrope-Regular', 'Manrope', 'normal'], ['Manrope-Bold', 'Manrope', 'bold'], ['DMSerifDisplay-Regular', 'DMSerif', 'normal']]) {
    doc.addFileToVFS(`${file}.ttf`, fonts[file].toString('base64'));
    doc.addFont(`${file}.ttf`, family, style);
  }
  doc.setCreationDate(new Date(`${spec.revised}T12:00:00Z`));
  doc.setFileId(createHash('md5').update(JSON.stringify(spec)).digest('hex').toUpperCase());
  doc.setProperties({ title: spec.title, subject: spec.summary, author: 'Odisseia Mundana', creator: 'odisseiamundana.com' });
  const lang = spec.language ?? 'pt';
  const t = TEXT[lang];
  const courseUrl = `https://odisseiamundana.com/${lang}/motorhomes/${courseSlugs[lang]}/`;
  doc.setLanguage(lang === 'pt' ? 'pt-BR' : 'en-US');

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const content = width - MARGIN * 2;
  const bottom = height - FOOTER_HEIGHT;
  const ctx = { doc, lang, t, bottom, dry: false, fields: { count: 0 } };
  const newPage = () => {
    doc.addPage();
    doc.setFillColor(COLORS.night);
    doc.rect(0, 0, width, 6, 'F');
    doc.setFillColor(COLORS.energy);
    doc.rect(0, 6, width, 1, 'F');
    return 14;
  };
  ctx.breakIfNeeded = newPage;

  drawHeader(ctx, spec, width, logo);
  let y = HEADER_HEIGHT;
  const measure = (block) => blocks[block.type]({ ...ctx, dry: true, breakIfNeeded: undefined }, block, MARGIN, y, content);

  spec.sections.forEach((section, index) => {
    if (section.page_break) y = newPage();
    else if (index > 0) y += 3;
    if (y + 12 + Math.min(measure(section.blocks[0]), 40) > bottom) y = newPage();
    doc.setFillColor(COLORS.energy);
    doc.rect(MARGIN, y + 0.6, 2.4, 6, 'F');
    doc.setFont('DMSerif', 'normal');
    doc.setFontSize(15.5);
    doc.setTextColor(COLORS.ink);
    doc.text(section.heading, MARGIN + 5, y + 5.5);
    y += 10.5;
    for (const block of section.blocks) {
      const splittable = block.type === 'table' || block.type === 'form_table';
      if (!splittable && y + measure(block) > bottom) y = newPage();
      // Se a tabela mudar de página, a altura devolvida já posiciona o cursor na página nova.
      y += blocks[block.type](ctx, block, MARGIN, y, content) + BLOCK_GAP;
    }
  });

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    setFont(ctx, false, 7.8, COLORS.soft);
    doc.textWithLink('odisseiamundana.com', MARGIN, height - 6.5, { url: courseUrl });
    doc.text(t.footer, width / 2, height - 6.5, { align: 'center' });
    doc.text(`${page}/${pages}`, width - MARGIN, height - 6.5, { align: 'right' });
  }
  return { buffer: Buffer.from(doc.output('arraybuffer')), pages };
}
