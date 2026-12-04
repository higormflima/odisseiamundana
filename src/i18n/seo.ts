export const siteName = 'Odisseia Mundana';

/** Acima deste comprimento, o nome do site sai do título para não cortar o título da página nos resultados de busca. */
export const MAX_TITLE_LENGTH = 70;
export const MAX_DESCRIPTION_LENGTH = 160;

/** Acrescenta o nome do site ao título quando couber; títulos longos ficam sem o sufixo. */
export function buildPageTitle(title: string, brand = siteName, max = MAX_TITLE_LENGTH): string {
  if (!title || title === brand) return brand;
  const full = `${title} | ${brand}`;
  return full.length <= max ? full : title;
}

/** Encurta o texto no limite de palavras, sem cortar no meio de uma palavra. */
export function truncateText(text: string, max = MAX_DESCRIPTION_LENGTH): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.–—-]+$/, '')}…`;
}

/**
 * Extrai o primeiro parágrafo de texto de um corpo MDX, sem imports, componentes, títulos,
 * listas nem marcação Markdown. Serve para gerar a descrição de páginas a partir do texto aprovado.
 */
export function mdxExcerpt(body: string, max = MAX_DESCRIPTION_LENGTH): string | undefined {
  const paragraphs = body
    .replace(/^---[\s\S]*?---/, '')
    .replace(/^\s*(import|export)\s.*$/gm, '')
    .replace(/<[A-Z][\s\S]*?\/>/g, '')
    .replace(/<([A-Za-z][\w.]*)[^>]*>[\s\S]*?<\/\1>/g, '')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block && !/^(#|[-*+]\s|\d+\.\s|>|\||<|\{)/.test(block));
  const first = paragraphs[0];
  if (!first) return undefined;
  const text = first
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]+/g, '');
  return truncateText(text, max) || undefined;
}
