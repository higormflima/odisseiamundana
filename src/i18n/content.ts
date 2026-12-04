import type { Lang } from './config.ts';

type WithTranslations = { en?: Record<string, unknown> };

/**
 * Aplica as traduções do objeto `en` de um registro YAML. Cada objeto traduz apenas os próprios
 * campos de texto; objetos aninhados (fotos, geografia, itens de custo) têm o seu próprio `en`.
 * Em português, ou sem tradução, devolve o registro original.
 */
export function localize<T extends object>(record: T, lang: Lang): T;
export function localize<T extends object>(record: T | undefined, lang: Lang): T | undefined;
export function localize<T extends object>(record: T | undefined, lang: Lang): T | undefined {
  if (!record || lang === 'pt') return record;
  const translations = (record as WithTranslations).en;
  return translations ? { ...record, ...translations } : record;
}

/** Indica se o registro já tem tradução para o idioma (português sempre existe). */
export function hasTranslation(record: object | undefined, lang: Lang): boolean {
  return lang === 'pt' || Boolean((record as WithTranslations | undefined)?.en);
}

/**
 * Entre as versões de uma mesma página editorial, escolhe a do idioma pedido; sem ela, a portuguesa.
 * Páginas sem o campo `language` contam como português.
 */
export function pickByLanguage<T extends { data: { language?: string } }>(entries: readonly T[], lang: Lang): T | undefined {
  return entries.find((entry) => (entry.data.language ?? 'pt') === lang)
    ?? entries.find((entry) => (entry.data.language ?? 'pt') === 'pt');
}

/** Agrupa as versões de cada página (pela chave) e mantém uma por grupo, no idioma pedido quando existir. */
export function pickVersionsByLanguage<T extends { data: { language?: string } }>(
  entries: readonly T[],
  key: (entry: T) => string,
  lang: Lang,
): T[] {
  const groups = new Map<string, T[]>();
  for (const entry of entries) groups.set(key(entry), [...(groups.get(key(entry)) ?? []), entry]);
  return [...groups.values()].flatMap((group) => {
    const picked = pickByLanguage(group, lang);
    return picked ? [picked] : [];
  });
}

/** Entradas de um idioma específico (sem o campo `language`, contam como português). */
export function inLanguage<T extends { data: { language?: string } }>(entries: readonly T[], lang: Lang): T[] {
  return entries.filter((entry) => (entry.data.language ?? 'pt') === lang);
}
