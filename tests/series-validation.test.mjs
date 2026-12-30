import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateMetadataText } from '../scripts/metadata-validation.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const validSeries = `series_id: sample-series
title: Série de exemplo
playlist_id: PLsampleplaylist
playlist_checked_at: 2026-12-30
playlist_order:
  - aaaaaaaaaaa
  - bbbbbbbbbbb
videos:
  - video_id: aaaaaaaaaaa
    youtube_url: https://www.youtube.com/watch?v=aaaaaaaaaaa
    title: "#0 Introdução"
    duration_seconds: 45
    video_published_at: 2026-04-18T10:38:39Z
  - video_id: bbbbbbbbbbb
    youtube_url: https://www.youtube.com/watch?v=bbbbbbbbbbb
    title: "#1 Conceitos"
    duration_seconds: 643
    video_published_at: 2026-04-18T10:39:25Z
`;

test('aceita uma série válida conforme o JSON Schema', () => {
  const result = validateMetadataText(validSeries, 'series');

  assert.equal(result.valid, true, JSON.stringify(result.errors));
});

test('aceita o registro real da série sistemas-eletricos-motorhomes', async () => {
  const source = await readFile(path.join(projectRoot, 'metadata', 'series', 'sistemas-eletricos-motorhomes.yaml'), 'utf8');
  const result = validateMetadataText(source, 'series');

  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.data.playlist_order.length, 6);
});

test('rejeita URL cujo parâmetro v diverge do video_id', () => {
  const source = validSeries.replace('watch?v=bbbbbbbbbbb', 'watch?v=ccccccccccc');
  const result = validateMetadataText(source, 'series');

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.keyword === 'videoUrl' && error.instancePath === '/videos/1/youtube_url'));
});

test('rejeita referência de playlist_order a vídeo inexistente', () => {
  const source = validSeries.replace('  - bbbbbbbbbbb\nvideos', '  - ccccccccccc\nvideos');
  const result = validateMetadataText(source, 'series');

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.keyword === 'reference' && error.instancePath === '/playlist_order/1'));
});

test('rejeita video_id duplicado na série', () => {
  const source = validSeries.replace('video_id: bbbbbbbbbbb\n    youtube_url: https://www.youtube.com/watch?v=bbbbbbbbbbb', 'video_id: aaaaaaaaaaa\n    youtube_url: https://www.youtube.com/watch?v=aaaaaaaaaaa');
  const result = validateMetadataText(source, 'series');

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.keyword === 'uniqueId' && error.instancePath === '/videos/1/video_id'));
});

test('rejeita data de consulta inexistente', () => {
  const result = validateMetadataText(validSeries.replace('2026-12-30', '2026-02-30'), 'series');

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.keyword === 'calendarDate' && error.instancePath === '/playlist_checked_at'));
});

test('rejeita propriedade não permitida no vídeo da série', () => {
  const source = validSeries.replace('duration_seconds: 45', 'duration_seconds: 45\n    journey_id: sample-trip');
  const result = validateMetadataText(source, 'series');

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.keyword === 'additionalProperties'));
});
