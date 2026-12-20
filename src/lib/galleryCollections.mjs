import { compareJourneysByRecency, findJourneySummaryPage, formatJourneyListDate, formatJourneyPeriod, JOURNEY_SUMMARY_EPISODE_ID } from './journeyMapData.mjs';
import { readImageSizeFromSrc } from './imageSize.mjs';
import { localize } from '../i18n/content.ts';
import { sectionPath } from '../i18n/routes.ts';

/**
 * @param {{ title?: string, gallery?: { collection_title?: string }, dates?: { year?: number, month?: number } }} journey
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function formatGalleryJourneyContext(journey, lang = 'pt') {
  const data = localize(journey, lang);
  const gallery = localize(journey.gallery, lang);
  const title = gallery?.collection_title ?? data.title;
  const period = formatJourneyListDate(journey.dates, lang);
  const fullPeriod = formatJourneyPeriod(journey.dates, lang);
  const normalizedTitle = title?.toLocaleLowerCase();
  const periodAlreadyInTitle = period && fullPeriod
    && [period, fullPeriod].some((value) => normalizedTitle?.includes(value.toLocaleLowerCase()));
  return [title, periodAlreadyInTitle ? undefined : period]
    .filter(Boolean).join(' · ');
}

/**
 * Adapta as galerias editoriais existentes para a galeria.
 * @param {{journeys: Array<{id: string, data: any}>, pages: Array<{data: any}>, base: string, lang?: import('../i18n/config.ts').Lang, includeDrafts?: boolean}} input
 */
export function buildGalleryCollections({ journeys, pages, base, lang = 'pt', includeDrafts = false }) {
  const path = (src) => `${base}${encodeURI(src.replace(/^\/+/, ''))}`;
  return journeys.flatMap(({ id, data: source }) => {
    const page = findJourneySummaryPage(pages, id, lang, includeDrafts);
    const sourcePhotos = source.gallery?.photos ?? [];
    if (!page || !sourcePhotos.length) return [];
    const data = localize(source, lang);
    const gallery = localize(source.gallery, lang);
    const sourceGeography = localize(source.geography, lang);
    const geography = {
      continents: sourceGeography?.continents ?? [],
      countries: sourceGeography?.countries ?? [],
      regions: sourceGeography?.regions ?? [],
      destinations: sourceGeography?.destinations ?? [],
    };
    const title = gallery?.collection_title ?? data.title ?? page.data.title;
    const dates = data.dates;
    const journeyContext = formatGalleryJourneyContext(source, lang);
    const photos = sourcePhotos.map((sourcePhoto) => {
      const photo = localize(sourcePhoto, lang);
      return {
        src: path(photo.src),
        thumbnail: path(photo.thumbnail),
        alt: photo.alt,
        featured: photo.featured === true,
        cover: photo.cover === true,
        focalPoint: photo.focal_point,
        collectionId: id,
        collectionTitle: title,
        journeyContext,
        geography,
        journeyDate: dates?.start_date ?? (dates?.year ? `${dates.year}${dates.month ? `-${String(dates.month).padStart(2, '0')}` : ''}` : ''),
        ...readImageSizeFromSrc(photo.src),
        thumbnailSize: readImageSizeFromSrc(photo.thumbnail),
      };
    });
    const storyLang = page.data.language === lang ? lang : 'pt';
    return [{
      id,
      title,
      summary: data.summary?.trim(),
      dates: data.dates,
      period: formatJourneyPeriod(data.dates, lang),
      photos,
      cover: photos.find((photo) => photo.cover) ?? photos.find((photo) => photo.featured) ?? photos[0],
      href: sectionPath(lang, 'gallery', [id], base),
      storyHref: sectionPath(storyLang, 'journeys', [id, JOURNEY_SUMMARY_EPISODE_ID], base),
    }];
  }).sort((left, right) => compareJourneysByRecency(left.dates, right.dates) || left.id.localeCompare(right.id));
}
