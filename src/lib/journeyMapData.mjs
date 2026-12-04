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
 * Página de resumo publicada da viagem no idioma pedido; sem tradução, usa a versão em português.
 * @template {{ data: { journey_id: { id: string }, episode_id: string, status: string, language?: string } }} T
 * @param {T[]} pages
 * @param {string} journeyId
 * @param {import('../i18n/config.ts').Lang} [lang]
 * @returns {T | undefined}
 */
export function findJourneySummaryPage(pages, journeyId, lang = 'pt') {
  return pickByLanguage(pages.filter((entry) =>
    entry.data.journey_id.id === journeyId
    && entry.data.episode_id === JOURNEY_SUMMARY_EPISODE_ID
    && entry.data.status === 'published'), lang);
}

/**
 * Monta os marcadores do mapa a partir dos metadados e das páginas publicadas.
 * Viagens sem `geography.representative_point` ou sem página de resumo publicada ficam de fora.
 *
 * @param {object} input
 * @param {Array<{ id: string, data: any }>} input.journeys
 * @param {Array<{ data: { journey_id: { id: string }, episode_id: string, status: string, language?: string, youtube_video_id?: { id: string } } }>} input.pages
 * @param {Array<{ id: string, data: any }>} [input.videos]
 * @param {string} input.base URL base do site, terminada em `/`.
 * @param {import('../i18n/config.ts').Lang} [input.lang]
 */
export function buildJourneyMapEntries({ journeys, pages, videos = [], base, lang = 'pt' }) {
  const videosById = new Map(videos.map((video) => [video.id, video.data]));
  const t = getDictionary(lang);

  return journeys.flatMap(({ id, data: source }) => {
    const data = localize(source, lang);
    const geography = localize(source.geography, lang);
    const point = localize(geography?.representative_point, lang);
    const page = findJourneySummaryPage(pages, id, lang);
    if (!point || !page) return [];

    const pageLang = page.data.language === lang ? lang : 'pt';
    const video = page.data.youtube_video_id ? videosById.get(page.data.youtube_video_id.id) : undefined;
    const regions = geography?.regions ?? [];
    const countries = geography?.countries ?? [];

    return [{
      journeyId: id,
      title: data.title ?? id,
      pointName: point.name,
      lat: point.coordinates.lat,
      lng: point.coordinates.lng,
      location: [...regions, ...countries].join(', ') || undefined,
      period: formatJourneyPeriod(data.dates, lang),
      duration: formatJourneyDuration(data.duration_days, lang),
      summary: data.summary?.trim(),
      overallRating: data.trip_card?.overall_rating,
      image: video?.thumbnail_url
        ? { src: video.thumbnail_url, alt: t.journeyCard.videoThumbnail(video.title ?? data.title ?? id) }
        : undefined,
      href: sectionPath(pageLang, 'journeys', [id, JOURNEY_SUMMARY_EPISODE_ID], base),
    }];
  });
}
