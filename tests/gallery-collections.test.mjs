import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import YAML from 'yaml';
import { buildGalleryCollections, formatGalleryJourneyContext } from '../src/lib/galleryCollections.mjs';

const photo = { src: 'media/journeys/finland-2026/photos/finland-001.jpg', thumbnail: 'media/journeys/finland-2026/thumbnails/finland-001.jpg', alt: 'Fotografia da viagem' };
const published = (id) => ({ data: { journey_id: { id }, episode_id: 'journey-summary', status: 'published', title: id } });

test('inclui apenas coleções com resumo publicado e fotos, ordenadas por data', () => {
  const journeys = [
    { id: 'old', data: { title: 'Viagem antiga', dates: { year: 2020 }, gallery: { photos: [photo] } } },
    { id: 'new', data: { title: 'Viagem recente', dates: { year: 2025, month: 2 }, gallery: { photos: [{ ...photo, featured: true }] } } },
    { id: 'empty', data: { gallery: { photos: [] } } },
    { id: 'draft', data: { gallery: { photos: [photo] } } },
  ];
  const collections = buildGalleryCollections({ journeys, pages: [published('old'), published('new'), published('empty')], base: '/site/' });
  assert.deepEqual(collections.map((item) => item.id), ['new', 'old']);
  assert.equal(collections[0].cover.featured, true);
  assert.equal(collections[0].period, 'Fevereiro de 2025');
  assert.equal(collections[0].photos[0].journeyContext, 'Viagem recente · Fev 2025');
  assert.equal(collections[0].href, '/site/pt/galeria/new/');
  assert.equal(collections[1].cover, collections[1].photos[0]);
  assert.equal(collections[1].storyHref, '/site/pt/viagens/old/journey-summary/');
  assert.ok(collections[0].cover.src.startsWith('/site/'));
  assert.ok(collections[0].cover.thumbnailSize.width > 0);
  assert.ok(collections[0].cover.thumbnailSize.width < collections[0].cover.width);
});

test('inclui coleções em revisão apenas quando a prévia solicita rascunhos', () => {
  const journeys = [{ id: 'reviewed', data: { gallery: { photos: [photo] } } }];
  const pages = [published('reviewed')];
  pages[0].data.status = 'reviewed';

  assert.deepEqual(buildGalleryCollections({ journeys, pages, base: '/' }), []);
  assert.deepEqual(
    buildGalleryCollections({ journeys, pages, base: '/', includeDrafts: true }).map((collection) => collection.id),
    ['reviewed'],
  );
});

test('identifica o contexto da viagem pelo título da coleção e mês inicial sem inventar dados por foto', () => {
  assert.equal(formatGalleryJourneyContext({
    title: 'Relato da viagem',
    gallery: { collection_title: 'Omã' },
    dates: { year: 2024, month: 4, start_date: '2024-04-28', end_date: '2024-05-07' },
  }), 'Omã · Abr 2024');
  assert.equal(formatGalleryJourneyContext({
    title: 'Portugal de norte a sul',
    gallery: { collection_title: 'Portugal, julho de 2023' },
    dates: { year: 2023, month: 7 },
  }), 'Portugal, julho de 2023');
  assert.equal(formatGalleryJourneyContext({
    title: 'Portugal from north to south',
    gallery: {
      collection_title: 'Portugal, July 2023',
      en: { collection_title: 'Portugal, July 2023' },
    },
    dates: { year: 2023, month: 7 },
  }, 'en'), 'Portugal, July 2023');
  assert.equal(formatGalleryJourneyContext({ title: 'Viagem sem mês', dates: { year: 2024 } }), 'Viagem sem mês');
  assert.equal(formatGalleryJourneyContext({}), '');
});

test('separa título e capa da coleção do destaque fotográfico', () => {
  const cover = { ...photo, cover: true, focal_point: { x: 32, y: 40 } };
  const featured = { ...photo, src: 'media/journeys/finland-2026/photos/finland-002.jpg', featured: true };
  const journeys = [{ id: 'trip', data: { title: 'Título da viagem', gallery: { collection_title: 'Título da coleção', photos: [cover, featured] } } }];
  const [collection] = buildGalleryCollections({ journeys, pages: [published('trip')], base: '/' });
  assert.equal(collection.title, 'Título da coleção');
  assert.equal(collection.cover.src, `/${cover.src}`);
  assert.deepEqual(collection.cover.focalPoint, { x: 32, y: 40 });
  assert.equal(collection.photos[1].focalPoint, undefined);
  assert.equal(collection.photos.filter((item) => item.featured)[0].src, `/${featured.src}`);
  assert.equal(journeys[0].data.title, 'Título da viagem');
});

test('codifica espaços nas URLs públicas sem alterar os caminhos de origem', () => {
  const source = {
    src: '/media/journeys/a trip/photos/beach photo.jpg',
    thumbnail: 'media/journeys/a trip/thumbnails/beach photo.jpg',
    alt: 'Fotografia da praia',
    cover: true,
  };
  const journeys = [{ id: 'trip', data: { gallery: { photos: [source] } } }];
  const [collection] = buildGalleryCollections({ journeys, pages: [published('trip')], base: '/site/' });

  assert.equal(collection.cover.src, '/site/media/journeys/a%20trip/photos/beach%20photo.jpg');
  assert.equal(collection.cover.thumbnail, '/site/media/journeys/a%20trip/thumbnails/beach%20photo.jpg');
  assert.equal(source.src, '/media/journeys/a trip/photos/beach photo.jpg');
});

test('mantém no máximo seis destaques fotográficos e nenhuma substituição automática', async () => {
  const directory = new URL('../metadata/journeys/', import.meta.url);
  const files = (await readdir(directory)).filter((name) => name.endsWith('.yaml'));
  const journeys = await Promise.all(files.map(async (name) => [
    name,
    YAML.parse(await readFile(new URL(name, directory), 'utf8')),
  ]));
  const featured = journeys.flatMap(([name, journey]) =>
    (journey.gallery?.photos ?? [])
      .filter((photo) => photo.featured)
      .map((photo) => `${name}:${photo.src}`));

  assert.equal(featured.length, 6, featured.join('\n'));
  assert.equal(
    featured.some((photo) => photo.startsWith('istanbul-2023.yaml:')),
    false,
    'Istambul mantém a galeria completa sem ocupar um dos seis destaques.',
  );
});
