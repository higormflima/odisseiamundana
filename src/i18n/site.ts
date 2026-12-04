import { langFromPath, normalizeBase, type Lang } from './config.ts';
import { languageAlternates, sectionPath, type Section } from './routes.ts';

/** Base do site terminada em `/` (ex.: `/`). */
export const base = normalizeBase(import.meta.env.BASE_URL);

/** Idioma de uma página pelo endereço; usado por componentes que também aparecem dentro do MDX. */
export function langFromUrl(url: URL): Lang {
  return langFromPath(url.pathname, base);
}

/** Rascunhos aparecem apenas no servidor de desenvolvimento. */
export function isVisible(status: string | undefined): boolean {
  return status === 'published' || import.meta.env.DEV;
}

/** Caminho localizado de uma seção; usa o português se a seção ainda não existir no idioma. */
export function pathTo(lang: Lang, section: Section, ...segments: string[]): string {
  return sectionPath(lang, section, segments, base);
}

export function alternatesFor(section: Section, segments: string[] = [], available: Partial<Record<Lang, boolean>> = {}) {
  return languageAlternates(section, segments, base, available);
}

/** Caminho público de um arquivo de mídia relativo à raiz do site. */
export function assetPath(path: string): string {
  return `${base}${path.replace(/^\/+/, '')}`;
}
