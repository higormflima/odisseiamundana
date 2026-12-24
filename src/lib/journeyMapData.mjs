import { getDictionary } from '../i18n/ui.ts';
import { localize, pickByLanguage } from '../i18n/content.ts';
import { sectionPath } from '../i18n/routes.ts';

export const JOURNEY_SUMMARY_EPISODE_ID = 'journey-summary';

/**
 * @param {{ year?: number, month?: number } | undefined} dates
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function formatJourneyPeriod(dates, lang = 'pt') {
  if (!dates?.year) return undefined;
  const { months, period } = getDictionary(lang).dates;
  return dates.month ? period(months[dates.month - 1], dates.year) : String(dates.year);
}

/**
 * Rótulo curto para a lista de viagens. Exige mês e ano; sem os dois, não inventa um período.
 * @param {{ year?: number, month?: number } | undefined} dates
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function formatJourneyListDate(dates, lang = 'pt') {
  if (!dates?.year || !dates.month || dates.month < 1 || dates.month > 12) return undefined;
  return `${getDictionary(lang).dates.monthsShort[dates.month - 1]} ${dates.year}`;
}

/**
 * Mais recente primeiro. Viagem sem ano fica por último.
 * @param {{ year?: number, month?: number } | undefined} left
 * @param {{ year?: number, month?: number } | undefined} right
 */
export function compareJourneysByRecency(left, right) {
  return dateSortKey(right) - dateSortKey(left);
}

/**
 * @param {{ year?: number, month?: number } | undefined} dates
 */
function dateSortKey(dates) {
  if (!dates?.year) return 0;
  return dates.year * 100 + (dates.month || 0);
}

/**
 * @param {number | undefined} days
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function formatJourneyDuration(days, lang = 'pt') {
  if (!days) return undefined;
  return getDictionary(lang).dates.duration(days);
}

/**
 * Calcula a duração inclusiva somente quando as duas datas completas existem.
 * Datas inválidas ou ausentes não produzem uma duração presumida.
 * @param {{ start_date?: string | Date, end_date?: string | Date } | undefined} dates
 */
export function journeyDurationFromDates(dates) {
  if (!dates?.start_date || !dates.end_date) return undefined;
  const parse = (value) => {
    if (value instanceof Date && !Number.isNaN(value.valueOf())) {
      return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
    }
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return undefined;
    const [, year, month, day] = match;
    const timestamp = Date.UTC(Number(year), Number(month) - 1, Number(day));
    const parsed = new Date(timestamp);
    if (
      parsed.getUTCFullYear() !== Number(year)
      || parsed.getUTCMonth() !== Number(month) - 1
      || parsed.getUTCDate() !== Number(day)
    ) return undefined;
    return timestamp;
  };
  const start = parse(dates.start_date);
  const end = parse(dates.end_date);
  if (start === undefined || end === undefined || end < start) return undefined;
  return Math.round((end - start) / 86_400_000) + 1;
}

/**
 * Página de resumo publicada da viagem no idioma pedido; sem tradução, usa a versão em português.
 * @template {{ data: { journey_id: { id: string }, episode_id: string, status: string, language?: string } }} T
 * @param {T[]} pages
 * @param {string} journeyId
 * @param {import('../i18n/config.ts').Lang} [lang]
 * @param {boolean} [includeDrafts] Inclui páginas em rascunho na prévia local.
 * @returns {T | undefined}
 */
export function findJourneySummaryPage(pages, journeyId, lang = 'pt', includeDrafts = false) {
  const isSummary = (entry) =>
    entry.data.journey_id.id === journeyId
    && entry.data.episode_id === JOURNEY_SUMMARY_EPISODE_ID;
  const published = pickByLanguage(pages.filter((entry) => isSummary(entry) && entry.data.status === 'published'), lang);
  if (published || !includeDrafts) return published;
  return pickByLanguage(pages.filter((entry) => isSummary(entry) && entry.data.status !== 'published'), lang);
}

/**
 * Monta os dados dos cards a partir dos metadados e das páginas de resumo.
 * Por padrão, considera apenas páginas publicadas; `includeDrafts` habilita a prévia local.
 *
 * @param {object} input
 * @param {Array<{ id: string, data: any }>} input.journeys
 * @param {Array<{ data: { journey_id: { id: string }, episode_id: string, status: string, language?: string, youtube_video_id?: { id: string } } }>} input.pages
 * @param {Array<{ id: string, data: any }>} [input.videos]
 * @param {boolean} [input.includeDrafts] Inclui páginas em rascunho na prévia local.
 * @param {string} input.base URL base do site, terminada em `/`.
 * @param {import('../i18n/config.ts').Lang} [input.lang]
 */
export function buildJourneyCardEntries({ journeys, pages, videos = [], includeDrafts = false, base, lang = 'pt' }) {
  const videosById = new Map(videos.map((video) => [video.id, video.data]));
  const t = getDictionary(lang);

  return journeys.flatMap(({ id, data: source }) => {
    const data = localize(source, lang);
    const geography = localize(source.geography, lang);
    const page = findJourneySummaryPage(pages, id, lang, includeDrafts);
    if (!page) return [];

    const pageLang = page.data.language === lang ? lang : 'pt';
    const video = page.data.youtube_video_id ? videosById.get(page.data.youtube_video_id.id) : undefined;
    const galleryPhotos = source.gallery?.photos ?? [];
    const galleryPhoto = localize(
      galleryPhotos.find((photo) => photo.cover)
        ?? galleryPhotos.find((photo) => photo.featured)
        ?? galleryPhotos[0],
      lang,
    );
    const cardLocations = geography?.card_locations;
    const regions = geography?.regions ?? [];
    const countries = geography?.countries ?? [];

    return [{
      journeyId: id,
      title: data.title ?? id,
      location: (cardLocations ?? [...regions, ...countries]).join(', ') || undefined,
      period: formatJourneyPeriod(data.dates, lang),
      duration: formatJourneyDuration(data.duration_days ?? journeyDurationFromDates(data.dates), lang),
      summary: data.summary?.trim(),
      overallRating: data.trip_card?.overall_rating,
      image: video?.thumbnail_url
        ? { src: video.thumbnail_url, alt: t.journeyCard.videoThumbnail(video.title ?? data.title ?? id) }
        : galleryPhoto
          ? {
              src: `${base}${encodeURI(galleryPhoto.thumbnail.replace(/^\/+/, ''))}`,
              alt: galleryPhoto.alt,
            }
          : undefined,
      href: sectionPath(pageLang, 'journeys', [id, JOURNEY_SUMMARY_EPISODE_ID], base),
    }];
  });
}

/**
 * Mantém no mapa apenas os cards que também possuem ponto geográfico representativo.
 */
export function buildJourneyMapEntries(input) {
  const journeysById = new Map(input.journeys.map((journey) => [journey.id, journey.data]));
  const lang = input.lang ?? 'pt';

  return buildJourneyCardEntries(input).flatMap((entry) => {
    const source = journeysById.get(entry.journeyId);
    const geography = localize(source?.geography, lang);
    const point = localize(geography?.representative_point, lang);
    if (!point) return [];

    return [{
      ...entry,
      pointName: point.name,
      lat: point.coordinates.lat,
      lng: point.coordinates.lng,
    }];
  });
}
