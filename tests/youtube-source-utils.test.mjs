import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeYouTubePlaylistId, normalizeYouTubeVideoId } from '../scripts/youtube-source-utils.mjs';
import { parseArgs } from '../scripts/youtube-captions.mjs';

test('normaliza IDs e URLs públicas do YouTube', () => {
  assert.equal(normalizeYouTubeVideoId('DO4JZp8ebD4'), 'DO4JZp8ebD4');
  assert.equal(normalizeYouTubeVideoId('https://www.youtube.com/watch?v=DO4JZp8ebD4&feature=share'), 'DO4JZp8ebD4');
  assert.equal(normalizeYouTubeVideoId('https://youtu.be/DO4JZp8ebD4?t=10'), 'DO4JZp8ebD4');
  assert.equal(normalizeYouTubePlaylistId('https://www.youtube.com/playlist?list=PLA8vGdq_0fiNuT6GRA_qWlZUofpj35z_F'), 'PLA8vGdq_0fiNuT6GRA_qWlZUofpj35z_F');
});

test('usa credencial OAuth do ambiente e ativa preparação completa', () => {
  const options = parseArgs([
    '--journey-id', 'sample-trip',
    '--video-id', 'https://youtu.be/DO4JZp8ebD4',
    '--prepare',
  ], {
    YOUTUBE_OAUTH_CLIENT_SECRETS: 'C:\\outside\\youtube-client.json',
  });

  assert.equal(options.clientSecretsPath, 'C:\\outside\\youtube-client.json');
  assert.equal(options.videoIds[0], 'DO4JZp8ebD4');
  assert.equal(options.writeVideoMetadata, true);
});

test('permite que o argumento substitua o caminho OAuth do ambiente', () => {
  const options = parseArgs([
    '--client-secrets', 'C:\\temporary\\client.json',
    '--journey-id', 'sample-trip',
    '--video-id', 'DO4JZp8ebD4',
  ], {
    YOUTUBE_OAUTH_CLIENT_SECRETS: 'C:\\outside\\youtube-client.json',
  });

  assert.equal(options.clientSecretsPath, 'C:\\temporary\\client.json');
});
