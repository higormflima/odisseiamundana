import assert from 'node:assert/strict';
import test from 'node:test';
import { buildJourneyMapEntries, compareJourneysByRecency, formatJourneyDuration, formatJourneyListDate, formatJourneyPeriod } from '../src/lib/journeyMapData.mjs';

const point = { name: 'Base da viagem', coordinates: { lat: 60.1, lng: 24.9 } };

function journey(id, data = {}) {
  return { id, data: { journey_id: id, title: `Viagem ${id}`, ...data } };
}

function summaryPage(journeyId, status = 'published', videoId) {
  return {
    data: {
      journey_id: { id: journeyId },
      episode_id: 'journey-summary',
      status,
      ...(videoId ? { youtube_video_id: { id: videoId } } : {}),
    },
  };
}

test('cria marcador apenas para viagem com ponto representativo e resumo publicado', () => {
  const entries = buildJourneyMapEntries({
    journeys: [
      journey('with-point', { geography: { representative_point: point } }),
      journey('without-point'),
      journey('draft-page', { geography: { representative_point: point } }),
    ],
    pages: [summaryPage('with-point'), summaryPage('without-point'), summaryPage('draft-page', 'draft')],
    base: '/',
  });

  assert.deepEqual(entries.map((entry) => entry.journeyId), ['with-point']);
  assert.equal(entries[0].lat, 60.1);
  assert.equal(entries[0].lng, 24.9);
});

test('ignora páginas de episódio que não são o resumo da viagem', () => {
  const page = summaryPage('trip');
  page.data.episode_id = 'husky-sledding';

  const entries = buildJourneyMapEntries({
    journeys: [journey('trip', { geography: { representative_point: point } })],
    pages: [page],
    base: '/',
  });

  assert.equal(entries.length, 0);
});

test('monta o link a partir da base do site configurada', () => {
  const [entry] = buildJourneyMapEntries({
    journeys: [journey('trip', { geography: { representative_point: point } })],
    pages: [summaryPage('trip')],
    base: '/',
  });

  assert.equal(entry.href, '/pt/viagens/trip/journey-summary/');
});

test('usa somente dados disponíveis no card', () => {
  const [entry] = buildJourneyMapEntries({
    journeys: [journey('trip', {
      geography: { countries: ['Finlândia'], regions: ['Lapônia'], representative_point: point },
      dates: { year: 2026, month: 2 },
      duration_days: 5,
      summary: 'Resumo aprovado.\n',
    })],
    pages: [summaryPage('trip', 'published', 'video1')],
    videos: [{ id: 'video1', data: { title: 'Guia', thumbnail_url: 'https://example.com/thumb.jpg' } }],
    base: '/',
  });

  assert.equal(entry.location, 'Lapônia, Finlândia');
  assert.equal(entry.period, 'Fevereiro de 2026');
  assert.equal(entry.duration, '5 dias');
  assert.equal(entry.summary, 'Resumo aprovado.');
  assert.deepEqual(entry.image, { src: 'https://example.com/thumb.jpg', alt: 'Miniatura do vídeo Guia' });

  const [bare] = buildJourneyMapEntries({
    journeys: [journey('bare', { geography: { representative_point: point } })],
    pages: [summaryPage('bare')],
    base: '/',
  });
  assert.equal(bare.location, undefined);
  assert.equal(bare.period, undefined);
  assert.equal(bare.duration, undefined);
  assert.equal(bare.summary, undefined);
  assert.equal(bare.image, undefined);
});

test('usa a capa da galeria quando o resumo não tem vídeo principal', () => {
  const [entry] = buildJourneyMapEntries({
    journeys: [journey('gallery', {
      geography: { representative_point: point },
      gallery: {
        photos: [
          { thumbnail: 'media/journeys/gallery/first.jpg', alt: 'Primeira foto' },
          {
            thumbnail: 'media/journeys/gallery/cover.jpg',
            alt: 'Capa da viagem',
            cover: true,
            en: { alt: 'Journey cover' },
          },
        ],
      },
    })],
    pages: [summaryPage('gallery')],
    base: '/site/',
    lang: 'en',
  });

  assert.deepEqual(entry.image, {
    src: '/site/media/journeys/gallery/cover.jpg',
    alt: 'Journey cover',
  });
});

test('leva ao card apenas a nota geral, mantendo os marcadores de viagens avaliadas e não avaliadas', () => {
  const entries = buildJourneyMapEntries({
    journeys: [
      journey('rated', { geography: { representative_point: point }, trip_card: { overall_rating: 7, ratings: { nature: 9 } } }),
      journey('categories-only', { geography: { representative_point: point }, trip_card: { ratings: { nature: 9, food: 5 } } }),
      journey('unrated', { geography: { representative_point: point } }),
    ],
    pages: [summaryPage('rated'), summaryPage('categories-only'), summaryPage('unrated')],
    base: '/',
  });

  assert.deepEqual(entries.map((entry) => entry.journeyId), ['rated', 'categories-only', 'unrated']);
  assert.deepEqual(entries.map((entry) => entry.overallRating), [7, undefined, undefined]);
  assert.ok(entries.every((entry) => entry.lat === 60.1 && entry.lng === 24.9));
  assert.ok(entries.every((entry) => !('ratings' in entry) && !('trip_card' in entry)));
});

test('formata período e duração em português', () => {
  assert.equal(formatJourneyPeriod({ year: 2019 }), '2019');
  assert.equal(formatJourneyPeriod(undefined), undefined);
  assert.equal(formatJourneyDuration(1), '1 dia');
});

test('ordena viagens da mais recente para a mais antiga e rotula mês e ano', () => {
  assert.equal(formatJourneyListDate({ year: 2026, month: 2 }), 'Fev 2026');
  assert.equal(formatJourneyListDate({ year: 2026 }), undefined);
  assert.equal(formatJourneyListDate({ month: 11 }), undefined);
  const dates = [
    { year: 2025, month: 11 },
    { year: 2026, month: 2 },
    { month: 11 },
  ];
  assert.deepEqual(dates.sort(compareJourneysByRecency), [
    { year: 2026, month: 2 },
    { year: 2025, month: 11 },
    { month: 11 },
  ]);
});
