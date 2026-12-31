// Gera o PDF de docs/regras-diagrama-eletrico.pt-BR.md para enviar ao revisor técnico, com os desenhos em anexo.
// Uso: node --experimental-strip-types scripts/build-diagram-review-pdf.mjs
// Usa o Edge ou o Chrome instalado; em outro local, informe o caminho em BROWSER_PATH.

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { exampleFiles } from './build-diagram-examples.mjs';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'docs', 'regras-diagrama-eletrico.pt-BR.md');
const output = path.join(root, 'docs', 'regras-diagrama-eletrico.pt-BR.pdf');

const browser = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((candidate) => candidate && existsSync(candidate));
if (!browser) throw new Error('Edge ou Chrome não encontrado; informe o caminho em BROWSER_PATH.');

const drawings = exampleFiles();
const appendixPage = (file) => {
  const index = drawings.findIndex(({ name }) => file.endsWith(name));
  if (index < 0) throw new Error(`Desenho não encontrado: ${file}`);
  return index + 1;
};

const inline = (text) => text
  .replace(/[&<>]/g, (char) => `&#${char.charCodeAt(0)};`)
  .replace(/!?\[([^\]]+)\]\(([^)]+)\)/g, (_, label, target) => (
    target.endsWith('.svg') ? `<a href="#desenho-${appendixPage(target)}">${label}: anexo, desenho ${appendixPage(target)}</a>` : label
  ))
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\*([^*]+)\*/g, '<em>$1</em>')
  .replace(/`([^`]+)`/g, '<code>$1</code>');

/** Converte só o que o documento usa: títulos, parágrafos, listas e tabelas. */
function toHtml(markdown) {
  return markdown.split(/\n{2,}/).map((block) => {
    const lines = block.trim().split('\n');
    const heading = /^(#{1,3}) (.+)$/.exec(lines[0]);
    if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
    if (lines[0].startsWith('|')) {
      const [head, , ...rows] = lines.map((line) => line.slice(1, -1).split('|').map((cell) => inline(cell.trim())));
      const isRecord = head[0] === 'Campo';
      return `<table${isRecord ? ' class="record"' : ''}><thead><tr>${head.map((cell) => `<th>${cell}</th>`).join('')}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    if (lines[0].startsWith('- ')) return `<ul>${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join('')}</ul>`;
    if (/^!?\[/.test(lines[0])) return `<p class="reference">${inline(lines.join(' '))}</p>`;
    if (/^\d+\. /.test(lines[0])) {
      return `<ol>${lines.map((line) => `<li>${inline(line.replace(/^\d+\. /, ''))}<div class="answer">Resposta:</div></li>`).join('')}</ol>`;
    }
    return `<p>${inline(lines.join(' '))}</p>`;
  }).join('\n');
}

const markdown = (await readFile(source, 'utf8')).replaceAll('\r\n', '\n')
  .replace(/^\[English\].*\n+/, '')
  .replace(/\n## Manutenção[\s\S]*$/, '')
  // As referências de cada exemplo ficam em uma linha, junto da tabela.
  .replace(/(\.svg\))\n\n(?=!?\[)/g, '$1 · ')
  .trim();
const font = (name) => pathToFileURL(path.join(root, 'public/media/branding/fonts', name)).href;

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Regras do diagrama elétrico</title><style>
@font-face { font-family: Manrope; src: url("${font('Manrope-Regular.ttf')}"); font-weight: 400; }
@font-face { font-family: Manrope; src: url("${font('Manrope-Bold.ttf')}"); font-weight: 700; }
@page { size: A4; margin: 18mm 18mm 20mm; @bottom-left { content: "Odisseia Mundana — regras do diagrama elétrico"; font: 8pt Manrope; color: #555; } @bottom-right { content: counter(page) "/" counter(pages); font: 8pt Manrope; color: #555; } }
@page drawing { size: A4 landscape; margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }
body { margin: 0; font: 9.5pt/1.5 Manrope, Arial, sans-serif; color: #111; }
h1 { font-size: 19pt; line-height: 1.2; margin: 0 0 5mm; }
h2 { font-size: 13.5pt; margin: 8mm 0 2.5mm; padding-bottom: 1mm; border-bottom: 1px solid #999; }
h3 { font-size: 11pt; margin: 6mm 0 2mm; }
h1, h2, h3 { break-after: avoid; }
p, ul, ol { margin: 0 0 3mm; } ul, ol { padding-left: 5.5mm; } li { margin-bottom: 1mm; }
.reference { break-before: avoid; font-size: 8.5pt; } a { color: inherit; } code { font-size: 8.5pt; }
table { width: 100%; border-collapse: collapse; margin: 0 0 3mm; font-size: 8.5pt; line-height: 1.35; }
th, td { border: 1px solid #999; padding: 1.2mm 2mm; text-align: left; vertical-align: top; }
th { background: #eee; } thead { display: table-header-group; } tr { break-inside: avoid; }
ol li { break-inside: avoid; margin-bottom: 3mm; }
.answer { height: 15mm; margin-top: 1.5mm; padding: 1mm 2mm; border: 1px solid #999; font-size: 8pt; color: #555; }
.record td { height: 11mm; } .record tr:last-child td { height: 34mm; } .record th:first-child { width: 45mm; }
.drawing { page: drawing; break-before: page; width: 297mm; height: 209.5mm; overflow: hidden; }
.drawing svg { display: block; width: 297mm; height: 209.5mm; }
</style></head><body>
${toHtml(markdown)}
${drawings.map(({ svg }, index) => `<div class="drawing" id="desenho-${index + 1}">${svg.replace('</svg>', `<text x="80" y="826" font-size="10" fill="#111">Anexo, desenho ${index + 1}</text></svg>`)}</div>`).join('\n')}
</body></html>`;

const workDir = await mkdtemp(path.join(os.tmpdir(), 'odisseia-revisao-'));
try {
  const page = path.join(workDir, 'review.html');
  const pdf = path.join(workDir, 'review.pdf');
  await writeFile(page, html);
  execFileSync(browser, [
    '--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${path.join(workDir, 'profile')}`,
    '--allow-file-access-from-files', '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, pathToFileURL(page).href,
  ], { stdio: 'ignore', timeout: 60_000 });
  await writeFile(output, await readFile(pdf));
  console.log(path.relative(root, output));
} finally {
  await rm(workDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {});
}
