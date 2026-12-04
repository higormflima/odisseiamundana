import { getDictionary } from '../i18n/ui.ts';

export const TRIP_RATING_SCALE_MAX = 10;

/** Critérios oficiais do Trip Card, na ordem de exibição. */
export const TRIP_RATING_CRITERIA = Object.entries(getDictionary('pt').tripScore.criteria)
  .map(([id, label]) => ({ id, label }));

/**
 * @param {number} value
 */
export function formatTripRating(value) {
  return `${value}/${TRIP_RATING_SCALE_MAX}`;
}

/**
 * Prepara a avaliação para exibição. A nota geral vem apenas de `overall_rating`:
 * nunca é derivada das categorias. Retorna `undefined` quando não há nenhuma nota.
 *
 * @param {{ overall_rating?: number, ratings?: Record<string, number> } | undefined} tripCard
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function buildTripScore(tripCard, lang = 'pt') {
  const labels = getDictionary(lang).tripScore.criteria;
  const overall = tripCard?.overall_rating;
  const ratings = TRIP_RATING_CRITERIA.flatMap(({ id }) => {
    const value = tripCard?.ratings?.[id];
    return value === undefined ? [] : [{ id, label: labels[id], value }];
  });

  if (overall === undefined && ratings.length === 0) return undefined;
  return { overall, ratings };
}
