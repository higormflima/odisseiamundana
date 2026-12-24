import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseLanguage, langFromPath } from '../src/i18n/config.ts';
import { localize, pickByLanguage, pickVersionsByLanguage } from '../src/i18n/content.ts';
import { englishSections, languageAlternates, localizedPath, sectionPath } from '../src/i18n/routes.ts';
import { buildPageTitle, mdxExcerpt, truncateText } from '../src/i18n/seo.ts';
import { getDictionary } from '../src/i18n/ui.ts';

const english = new Set(['journeys']);

test('monta endereços traduzidos por idioma, com a base do site', () => {
  assert.equal(localizedPath('pt', 'home'), '/pt/');
  assert.equal(localizedPath('en', 'about', [], '/site/'), '/site/en/about-us/');
  assert.equal(localizedPath('pt', 'journeys', ['oman', 'journey-summary']), '/pt/viagens/oman/journey-summary/');
  assert.equal(localizedPath('en', 'journeys', ['oman', 'journey-summary']), '/en/travel/oman/journey-summary/');
  assert.equal(localizedPath('en', 'electricalPlanner'), '/en/electrical-planner/');
});

test('publica todas as seções do site em inglês', () => {
  assert.deepEqual([...englishSections], [
    'home',
    'journeys',
    'gallery',
    'motorhomes',
    'collaborations',
    'about',
    'electricalPlanner',
  ]);
});

test('usa o português enquanto a seção não tiver versão em inglês publicada', () => {
  assert.equal(sectionPath('en', 'gallery', ['oman'], '/', english), '/pt/galeria/oman/');
  assert.equal(sectionPath('en', 'journeys', [], '/', english), '/en/travel/');
  assert.deepEqual(languageAlternates('gallery', [], '/', {}, english), { pt: '/pt/galeria/' });
  assert.deepEqual(languageAlternates('journeys', ['oman'], '/', {}, english), { pt: '/pt/viagens/oman/', en: '/en/travel/oman/' });
  assert.deepEqual(languageAlternates('journeys', ['oman'], '/', { en: false }, english), { pt: '/pt/viagens/oman/' });
});

test('identifica o idioma pelo caminho e escolhe o idioma da raiz pelo navegador', () => {
  assert.equal(langFromPath('/en/travel/'), 'en');
  assert.equal(langFromPath('/site/en/', '/site/'), 'en');
  assert.equal(langFromPath('/pagina-antiga/'), 'pt');
  assert.equal(chooseLanguage(['pt-BR', 'en'], ['pt', 'en']), 'pt');
  assert.equal(chooseLanguage(['de-DE', 'en-GB', 'pt'], ['pt', 'en']), 'en');
  assert.equal(chooseLanguage(['de-DE'], ['pt', 'en']), 'en');
  assert.equal(chooseLanguage(['en-US'], ['pt']), 'pt');
});

test('aplica o objeto en dos metadados somente em inglês', () => {
  const photo = { src: 'a.jpg', alt: 'Praia ao entardecer', en: { alt: 'Beach at sunset' } };
  assert.equal(localize(photo, 'pt').alt, 'Praia ao entardecer');
  assert.equal(localize(photo, 'en').alt, 'Beach at sunset');
  assert.equal(localize({ alt: 'Sem tradução' }, 'en').alt, 'Sem tradução');
});

test('escolhe a versão da página no idioma pedido, ou a portuguesa', () => {
  const page = (id, language) => ({ id, data: { language, key: id.split('.')[0] } });
  const pages = [page('oman.pt', 'pt'), page('oman.en', 'en'), page('kenya.pt', undefined)];
  assert.equal(pickByLanguage(pages.slice(0, 2), 'en').id, 'oman.en');
  assert.equal(pickByLanguage(pages.slice(2), 'en').id, 'kenya.pt');
  assert.deepEqual(pickVersionsByLanguage(pages, (entry) => entry.data.key, 'en').map((entry) => entry.id), ['oman.en', 'kenya.pt']);
});

test('dicionário em inglês contém os textos de navegação traduzidos', () => {
  assert.equal(getDictionary('en').notFound.title, 'Page not found');
  assert.equal(getDictionary('en').layout.nav.home, 'Home');
  assert.equal(getDictionary('pt').home.archiveCta, 'Ver todas as viagens');
  assert.equal(getDictionary('en').home.archiveCta, 'See all journeys');
  assert.equal(getDictionary('pt').common.photoCount(1), '1 foto');
  assert.equal(getDictionary('en').common.photoCount(2), '2 photos');
});

test('títulos longos ficam sem o nome do site e descrições são resumidas sem cortar palavras', () => {
  assert.equal(buildPageTitle('Viagens'), 'Viagens | Odisseia Mundana');
  assert.equal(buildPageTitle('Duas semanas em Palawan: nosso roteiro pelas Filipinas'), 'Duas semanas em Palawan: nosso roteiro pelas Filipinas');
  const summary = truncateText('palavra '.repeat(40), 60);
  assert.ok(summary.length <= 60 && summary.endsWith('palavra…'), summary);
});

test('extrai o primeiro parágrafo do MDX como descrição', () => {
  const body = [
    "import PhotoGallery from '../../src/components/PhotoGallery.astro';",
    '',
    '## Planejamento',
    '',
    '<PhotoGallery photos={[]} />',
    '',
    'Planejamos a **construção** com [nossa planilha](/pt/). Depois, compramos os materiais.',
    '',
    'Segundo parágrafo.',
  ].join('\n');
  assert.equal(mdxExcerpt(body), 'Planejamos a construção com nossa planilha. Depois, compramos os materiais.');
  assert.equal(mdxExcerpt('## Só título'), undefined);
});
