import { localize } from '../i18n/content.ts';
import { sectionPath } from '../i18n/routes.ts';
import { getDictionary } from '../i18n/ui.ts';

/**
 * Adapta projetos publicados ao mapa existente sem criar registros de viagem.
 *
 * @param {object} input
 * @param {Array<{ id: string, data: {
 *   build_location?: string,
 *   summary?: string,
 *   map_image?: { src: string, alt: string },
 *   representative_point?: { name: string, coordinates: { lat: number, lng: number } }
 * } }>} input.projects
 * @param {Array<{ data: { project_id: { id: string }, title: string, status: string, language?: string } }>} input.pages
 * @param {string} input.base URL base do site, terminada em `/`.
 * @param {import('../i18n/config.ts').Lang} [input.lang]
 */
export function buildMotorhomeMapEntries({ projects, pages, base, lang = 'pt' }) {
  return projects.flatMap(({ id, data: source }) => {
    const data = localize(source, lang);
    const point = localize(source.representative_point, lang);
    const published = pages.filter((entry) => entry.data.project_id.id === id && entry.data.status === 'published');
    const page = published.find((entry) => (entry.data.language ?? 'pt') === lang)
      ?? published.find((entry) => (entry.data.language ?? 'pt') === 'pt');
    if (!point || !page || source.unlisted) return [];
    const pageLang = (page.data.language ?? 'pt') === lang ? lang : 'pt';
    const mapImage = localize(source.map_image, lang);

    return [{
      journeyId: `motorhome-${id}`,
      title: page.data.title,
      pointName: point.name,
      lat: point.coordinates.lat,
      lng: point.coordinates.lng,
      location: data.build_location,
      summary: data.summary?.trim(),
      image: mapImage
        ? { src: `${base}${mapImage.src}`, alt: mapImage.alt }
        : undefined,
      href: sectionPath(pageLang, 'motorhomes', [id], base),
      linkLabel: getDictionary(lang).journeyCard.motorhome,
    }];
  });
}
