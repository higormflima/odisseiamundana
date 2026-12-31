import { jsPDF } from 'jspdf';
import type { ReportEntry, SolarReportDocument } from './report-presentation.ts';
import { UNITS_PER_MM } from './single-line-diagram.ts';
import type { DiagramSheet } from './single-line-diagram.ts';
import { plannerLinks, solarTerm } from '../../i18n/solar.ts';

export interface SolarPdfFonts {
  regular: string;
  bold: string;
  display: string;
  /** Logo oficial em PNG (base64), exibido no canto da primeira página. Opcional. */
  logoPng?: string;
}

const STROKE_MM = { thin: 0.2, normal: 0.35, thick: 0.75 } as const;

/** Acrescenta a folha do diagrama como página própria, no formato dela. */
function addDiagramSheet(pdf: jsPDF, sheet: DiagramSheet) {
  const mm = (value: number) => value / UNITS_PER_MM;
  pdf.addPage([mm(sheet.width), mm(sheet.height)], 'landscape');
  pdf.setDrawColor('#111111');
  pdf.setFillColor('#111111');
  pdf.setTextColor('#111111');
  pdf.setLineJoin('round');
  for (const shape of sheet.shapes) {
    if (shape.type === 'text') {
      pdf.setFont('Manrope', shape.bold ? 'bold' : 'normal');
      pdf.setFontSize(mm(shape.size) / 0.352778);
      pdf.text(shape.text, mm(shape.x), mm(shape.y), { align: shape.align });
      continue;
    }
    pdf.setLineWidth(STROKE_MM[shape.weight]);
    pdf.setLineDashPattern(shape.dashed ? [0.75, 0.5] : [], 0);
    shape.points.forEach(([x, y], index) => (index ? pdf.lineTo(mm(x), mm(y)) : pdf.moveTo(mm(x), mm(y))));
    if (shape.filled) pdf.fillStroke();
    else pdf.stroke();
  }
  pdf.setLineDashPattern([], 0);
}

export function createSolarReportPdf(report: SolarReportDocument, fonts: SolarPdfFonts, diagram: DiagramSheet[] = []): jsPDF {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  const lang = report.lang;
  const tr = (pt: string, en: string) => solarTerm(lang, pt, en);
  const planner = plannerLinks(lang, 'relatorio-pdf');
  pdf.addFileToVFS('Manrope-Regular.ttf', fonts.regular);
  pdf.addFont('Manrope-Regular.ttf', 'Manrope', 'normal');
  pdf.addFileToVFS('Manrope-Bold.ttf', fonts.bold);
  pdf.addFont('Manrope-Bold.ttf', 'Manrope', 'bold');
  pdf.addFileToVFS('DMSerifDisplay-Regular.ttf', fonts.display);
  pdf.addFont('DMSerifDisplay-Regular.ttf', 'DM Serif Display', 'normal');
  pdf.setProperties({ title: report.title, author: 'Odisseia Mundana', subject: tr('Guia básico do sistema elétrico', 'Basic electrical system guide') });
  pdf.setLanguage(lang === 'en' ? 'en-US' : 'pt-BR');

  const margin = 18;
  const width = pdf.internal.pageSize.getWidth() - 2 * margin;
  const bottom = pdf.internal.pageSize.getHeight() - 23;
  const ink = '#282829';
  const muted = '#64615D';
  const ocean = '#314B7B';
  const copper = '#784330';
  const surface = '#F5F2ED';
  let y = margin;

  function font(size = 10, bold = false, color = ink, family = 'Manrope') {
    pdf.setFont(family, bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  }

  function pageHeader() {
    font(8, true, ocean);
    pdf.text(tr('ODISSEIA MUNDANA  /  PLANEJADOR ELÉTRICO', 'ODISSEIA MUNDANA  /  ELECTRICAL PLANNER'), margin, 11);
    pdf.setDrawColor('#D18E59');
    pdf.setLineWidth(0.45);
    pdf.line(margin, 14, margin + width, 14);
    y = 22;
  }

  function ensureSpace(height: number): boolean {
    if (y + height <= bottom) return false;
    pdf.addPage();
    pageHeader();
    return true;
  }

  function paragraph(text: string, size = 10, bold = false, color = ink, family = 'Manrope', maxWidth = width) {
    font(size, bold, color, family);
    const lines: string[] = pdf.splitTextToSize(text, maxWidth);
    const lineHeight = size * 0.352778 * 1.5;
    for (const line of lines) {
      ensureSpace(lineHeight);
      font(size, bold, color, family);
      pdf.text(line, margin, y + size * 0.352778);
      y += lineHeight;
    }
    y += 2;
  }

  function heading(number: number, title: string) {
    ensureSpace(24);
    y += 5;
    pdf.setFillColor(ocean);
    pdf.rect(margin, y, 1, 8, 'F');
    pdf.setFont('DM Serif Display', 'normal');
    pdf.setFontSize(18);
    pdf.setTextColor(ocean);
    pdf.text(`${number}. ${title}`, margin + 4, y + 6);
    y += 13;
  }

  function entries(values: ReportEntry[]) {
    for (const [label, value] of values) {
      ensureSpace(18);
      paragraph(label, 8.5, true, copper);
      paragraph(value);
      y += 1;
    }
  }

  pageHeader();
  const logoSize = 22;
  const titleWidth = fonts.logoPng ? width - logoSize - 4 : width;
  if (fonts.logoPng) {
    pdf.addImage(`data:image/png;base64,${fonts.logoPng}`, 'PNG', margin + width - logoSize, y - 2, logoSize, logoSize);
    pdf.link(margin + width - logoSize, y - 2, logoSize, logoSize, { url: planner.url });
  }
  paragraph(tr('GUIA BÁSICO DO SISTEMA ELÉTRICO', 'BASIC ELECTRICAL SYSTEM GUIDE'), 9, true, copper, 'Manrope', titleWidth);
  paragraph(report.title, 22, false, ocean, 'DM Serif Display', titleWidth);
  paragraph(tr('Consumo, baterias, inversor e energia solar: um ponto de partida para planejar seu veículo.', 'Consumption, batteries, inverter and solar energy: a starting point for planning your vehicle.'), 10, false, muted, 'Manrope', titleWidth);
  entries(report.identification);

  heading(1, tr('Seu sistema em resumo', 'Your system at a glance'));
  for (const metric of report.summary) {
    const height = [[metric.label, 9], [metric.value, 16], [metric.detail, 9]].reduce((total, [text, size]) => {
      font(Number(size));
      return total + pdf.splitTextToSize(String(text), width).length * Number(size) * 0.352778 * 1.5 + 2;
    }, 2);
    ensureSpace(height);
    paragraph(metric.label, 9, true, copper);
    paragraph(metric.value, 16, true, ocean);
    paragraph(metric.detail, 9, false, muted);
    y += 2;
  }
  if (report.warnings.length) {
    ensureSpace(20);
    paragraph(tr('Atenção antes de usar os resultados', 'Important before using the results'), 11, true, copper);
    for (const warning of report.warnings) paragraph(`• ${warning}`, 10, true, copper);
  }

  heading(2, tr('Consumo dos equipamentos', 'Equipment consumption'));
  paragraph(tr('A energia de cada equipamento inclui a quantidade escolhida, mas ainda não as perdas do inversor.', 'The energy for each appliance includes the selected quantity, but not inverter losses yet.'), 9, false, muted);
  const columns = [73, 12, 51, width - 136];
  const lineHeight = 4.7;
  function tableHeader() {
    const headers = [tr('Equipamento / referência', 'Appliance / reference'), tr('Qtd.', 'Qty.'), tr('Uso por unidade', 'Use per unit'), tr('Energia por dia', 'Energy per day')];
    pdf.setFillColor(ocean);
    pdf.rect(margin, y, width, 10, 'F');
    font(8, true, '#FFFFFF');
    let x = margin;
    headers.forEach((header, index) => {
      pdf.text(header, x + 2, y + 6);
      x += columns[index];
    });
    y += 10;
  }
  ensureSpace(30);
  tableHeader();
  report.loads.forEach((load, index) => {
    font(9);
    const cells = [`${load.name}\n${load.detail}`, load.quantity, load.basis, load.energy];
    const lines = cells.map((cell, column): string[] => pdf.splitTextToSize(cell, columns[column] - 4));
    const count = Math.max(...lines.map((cell) => cell.length));
    const fullHeight = count * lineHeight + 6;
    if (fullHeight <= bottom - 32 && ensureSpace(fullHeight)) tableHeader();
    let offset = 0;
    while (offset < count) {
      if (ensureSpace(lineHeight + 8)) tableHeader();
      const availableLines = Math.max(1, Math.floor((bottom - y - 6) / lineHeight));
      const rows = Math.min(count - offset, availableLines);
      const height = rows * lineHeight + 6;
      pdf.setFillColor(index % 2 === 0 ? surface : '#FFFFFF');
      pdf.rect(margin, y, width, height, 'F');
      let x = margin;
      lines.forEach((cell, column) => {
        font(9, column === 3, column === 3 ? ocean : ink);
        const chunk = cell.slice(offset, offset + rows);
        if (chunk.length) pdf.text(chunk, x + 2, y + 5, { lineHeightFactor: lineHeight / (9 * 0.352778) });
        x += columns[column];
      });
      y += height;
      offset += rows;
    }
  });
  y += 5;
  paragraph(tr('Composição do consumo diário', 'Daily consumption breakdown'), 11, true, ocean);
  entries(report.consumption);
  if (report.excludedLoadsNote) paragraph(report.excludedLoadsNote, 10, true, copper);

  heading(3, tr('Banco de baterias estimado', 'Estimated battery bank'));
  entries(report.battery);
  heading(4, 'Inverter');
  entries(report.inverter);
  if (report.inverterNote) paragraph(report.inverterNote, 9, false, muted);
  let section = 5;
  if (report.solar.length) {
    heading(section++, tr('Energia solar e controlador', 'Solar energy and controller'));
    entries(report.solar);
    if (report.solarNote) paragraph(report.solarNote, 9, false, muted);
  }
  heading(section, tr('Premissas e limites', 'Assumptions and limits'));
  for (const note of report.notes) paragraph(`• ${note}`, 9, false, muted);
  y += 3;
  paragraph(report.disclaimer, 10, true);
  if (diagram.length) {
    paragraph(tr(`Diagrama elétrico preliminar: ver as ${diagram.length} folhas no fim deste arquivo.`, `Preliminary electrical diagram: see the ${diagram.length} sheets at the end of this file.`), 10, true, ocean);
  }
  ensureSpace(22);
  y += 4;
  pdf.setDrawColor('#D18E59');
  pdf.setLineWidth(0.3);
  pdf.line(margin, y, margin + width, y);
  y += 5;
  paragraph(tr('Ajuste seu planejamento ou compartilhe a ferramenta gratuita:', 'Adjust your plan or share the free tool:'), 10, true, ocean);
  font(11, true, copper);
  pdf.textWithLink(planner.display, margin, y + 3.9, { url: planner.url });
  y += 8;

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    font(8, false, muted);
    const footerLead = tr('Gerado no Planejador Elétrico · ', 'Generated in the Electrical Planner · ');
    pdf.text(footerLead, margin, 285);
    font(8, true, ocean);
    pdf.textWithLink(planner.display, margin + pdf.getTextWidth(footerLead), 285, { url: planner.url });
    font(8, false, muted);
    pdf.text(tr(`não substitui projeto executivo · ${page} / ${pages}`, `not an executive design · ${page} / ${pages}`), margin + width, 285, { align: 'right' });
  }
  for (const sheet of diagram) addDiagramSheet(pdf, sheet);
  return pdf;
}
