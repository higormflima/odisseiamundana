import { defaultLang, type Lang } from './config.ts';

/** Segmento de URL de cada seção, por idioma. Identificadores de conteúdo (ex.: `oman`) não são traduzidos. */
export const sectionSlugs = {
  home: { pt: '', en: '' },
  journeys: { pt: 'viagens', en: 'travel' },
  gallery: { pt: 'galeria', en: 'gallery' },
  motorhomes: { pt: 'motorhomes', en: 'motorhomes' },
  collaborations: { pt: 'colaboracoes', en: 'collaborations' },
  about: { pt: 'sobre-nos', en: 'about-us' },
  electricalPlanner: { pt: 'planejador-eletrico', en: 'electrical-planner' },
} as const satisfies Record<string, Record<Lang, string>>;

export type Section = keyof typeof sectionSlugs;

/**
 * Seções com versão em inglês publicada. Ao traduzir uma seção, crie as rotas em `src/pages/en/`
 * e inclua a seção aqui: os links, o seletor de idioma, o hreflang e o sitemap passam a usá-la.
 */
export const englishSections: ReadonlySet<Section> = new Set<Section>([
  'home',
  'journeys',
  'gallery',
  'motorhomes',
  'collaborations',
  'about',
  'electricalPlanner',
]);

export function hasSection(lang: Lang, section: Section, published: ReadonlySet<Section> = englishSections): boolean {
  return lang === defaultLang || published.has(section);
}

/** Caminho da seção no idioma pedido, terminado em `/`. Ex.: `localizedPath('en', 'journeys', ['oman'])`. */
export function localizedPath(lang: Lang, section: Section, segments: readonly string[] = [], base = '/'): string {
  const parts = [lang, sectionSlugs[section][lang], ...segments].filter(Boolean);
  return `${base}${parts.join('/')}/`;
}

/** Como `localizedPath`, mas usa o português quando a seção ainda não existe no idioma pedido. */
export function sectionPath(
  lang: Lang,
  section: Section,
  segments: readonly string[] = [],
  base = '/',
  published: ReadonlySet<Section> = englishSections,
): string {
  return localizedPath(hasSection(lang, section, published) ? lang : defaultLang, section, segments, base);
}

export type LanguageAlternates = Partial<Record<Lang, string>>;

/**
 * Versões de uma página por idioma. O inglês entra quando a seção está publicada e o conteúdo
 * específico existe (`available.en !== false`).
 */
export function languageAlternates(
  section: Section,
  segments: readonly string[] = [],
  base = '/',
  available: Partial<Record<Lang, boolean>> = {},
  published: ReadonlySet<Section> = englishSections,
): LanguageAlternates {
  const alternates: LanguageAlternates = { pt: localizedPath('pt', section, segments, base) };
  if (published.has(section) && available.en !== false) alternates.en = localizedPath('en', section, segments, base);
  return alternates;
}
