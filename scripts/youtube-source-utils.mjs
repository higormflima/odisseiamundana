const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

function parseUrl(value, label) {
  try {
    return new URL(value);
  } catch {
    throw new Error(`${label} deve ser um ID válido ou uma URL do YouTube.`);
  }
}

export function normalizeYouTubeVideoId(value) {
  if (VIDEO_ID_PATTERN.test(value)) return value;
  const url = parseUrl(value, 'Vídeo');
  let id;
  if (url.hostname === 'youtu.be' || url.hostname.endsWith('.youtu.be')) {
    id = url.pathname.split('/').filter(Boolean)[0];
  } else if (url.hostname === 'youtube.com' || url.hostname.endsWith('.youtube.com')) {
    id = url.searchParams.get('v')
      ?? (['shorts', 'live', 'embed'].includes(url.pathname.split('/').filter(Boolean)[0])
        ? url.pathname.split('/').filter(Boolean)[1]
        : undefined);
  }
  if (!id || !VIDEO_ID_PATTERN.test(id)) {
    throw new Error(`Não foi possível identificar o vídeo do YouTube em: ${value}`);
  }
  return id;
}

export function normalizeYouTubePlaylistId(value) {
  if (PLAYLIST_ID_PATTERN.test(value)) return value;
  const url = parseUrl(value, 'Playlist');
  const id = (url.hostname === 'youtube.com' || url.hostname.endsWith('.youtube.com'))
    ? url.searchParams.get('list')
    : undefined;
  if (!id || !PLAYLIST_ID_PATTERN.test(id)) {
    throw new Error(`Não foi possível identificar a playlist do YouTube em: ${value}`);
  }
  return id;
}
