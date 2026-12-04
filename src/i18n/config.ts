export const languages = ['pt', 'en'] as const;
export type Lang = (typeof languages)[number];

export const defaultLang: Lang = 'pt';

export const localeSettings = {
  pt: { htmlLang: 'pt-BR', ogLocale: 'pt_BR', intl: 'pt-BR', label: 'Português', short: 'PT' },
  en: { htmlLang: 'en', ogLocale: 'en_US', intl: 'en-US', label: 'English', short: 'EN' },
} as const satisfies Record<Lang, { htmlLang: string; ogLocale: string; intl: string; label: string; short: string }>;

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (languages as readonly string[]).includes(value);
}

/** Converte o atributo `lang` do HTML (ex.: `pt-BR`, `en`) no idioma do site. */
export function langFromHtml(htmlLang: string | null | undefined): Lang {
  const prefix = htmlLang?.toLowerCase().split('-')[0];
  return isLang(prefix) ? prefix : defaultLang;
}

/** Garante que a base do site termine com `/` (ex.: `/` ou `/repo/`). */
export function normalizeBase(base: string | undefined): string {
  if (!base) return '/';
  return base.endsWith('/') ? base : `${base}/`;
}

/**
 * Idioma da página no navegador. Lê `data-lang` do `<html>`, que a tradução automática não altera
 * (ela muda apenas o atributo `lang`).
 */
export function pageLang(root: { dataset: DOMStringMap; lang: string } = document.documentElement): Lang {
  return isLang(root.dataset.lang) ? root.dataset.lang : langFromHtml(root.lang);
}

/** Idioma a partir do caminho da URL (ex.: `/en/travel/` → `en`); fora de `/pt/` e `/en/`, português. */
export function langFromPath(pathname: string, base = '/'): Lang {
  const relative = pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\/+/, '');
  const prefix = relative.split('/')[0];
  return isLang(prefix) ? prefix : defaultLang;
}

/**
 * Escolhe o idioma da página inicial pelas preferências do navegador (`navigator.languages`):
 * o primeiro idioma disponível na ordem do visitante; sem correspondência, inglês quando publicado
 * (visitante internacional) ou português.
 */
export function chooseLanguage(preferences: readonly string[], available: readonly Lang[]): Lang {
  for (const preference of preferences) {
    const match = langFromHtml(preference);
    if (preference.toLowerCase().startsWith(match) && available.includes(match)) return match;
  }
  return available.includes('en') ? 'en' : defaultLang;
}
