import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { buildSitemap, isIndexable, readPageMetadata } from '../scripts/generate-sitemap.mjs';

test('sitemap lista páginas publicadas e ignora a raiz de redirecionamento e arquivos avulsos', () => {
  const xml = buildSitemap([
    'index.html',
    path.join('pt', 'index.html'),
    path.join('pt', 'planejador-eletrico', 'index.html'),
    'google86753ef2b7570414.html',
    path.join('404', 'index.html'),
  ], 'https://odisseiamundana.com');

  assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]), [
    'https://odisseiamundana.com/pt/',
    'https://odisseiamundana.com/pt/planejador-eletrico/',
  ]);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
});

test('páginas com noindex, como redirecionamentos, não são indexáveis', () => {
  assert.equal(isIndexable('<head><meta name="robots" content="noindex, follow"></head>'), false);
  assert.equal(isIndexable('<head><meta name="description" content="x"></head>'), true);
});

test('inclui versões em outros idiomas e a data de alteração lidas do HTML', () => {
  const html = [
    '<link rel="alternate" hreflang="pt-BR" href="https://odisseiamundana.com/pt/viagens/">',
    '<link rel="alternate" hreflang="en" href="https://odisseiamundana.com/en/travel/">',
    '<meta property="article:modified_time" content="2026-11-27T13:39:43+01:00">',
  ].join('');
  const metadata = readPageMetadata(html);
  assert.equal(metadata.lastmod, '2026-11-27T13:39:43+01:00');
  const xml = buildSitemap([
    { file: path.join('pt', 'viagens', 'index.html'), ...metadata },
    path.join('pt', 'index.html'),
  ], 'https://odisseiamundana.com');
  assert.match(xml, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
  assert.match(xml, /<loc>https:\/\/odisseiamundana\.com\/pt\/viagens\/<\/loc><lastmod>2026-11-27T13:39:43\+01:00<\/lastmod><xhtml:link rel="alternate" hreflang="pt-BR"/);
  assert.match(xml, /hreflang="en" href="https:\/\/odisseiamundana\.com\/en\/travel\/"/);
  assert.match(xml, /<url><loc>https:\/\/odisseiamundana\.com\/pt\/<\/loc><\/url>/);
});
