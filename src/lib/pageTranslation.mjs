export const sourceLanguage = 'pt';
export const targetLanguage = 'en';
export const languagePreferenceKey = 'odisseia-mundana:language';

export const translatableAttributes = ['alt', 'title', 'aria-label', 'placeholder'];

export const skippedAncestorSelector = [
  '[translate="no"]',
  'script',
  'style',
  'noscript',
  'template',
  'code',
  'pre',
  'textarea',
  'svg',
  'math',
  '[contenteditable="true"]',
  '[contenteditable=""]',
].join(', ');

/** Separa os espaços das pontas para recolocá-los depois da tradução. */
export function splitSurroundingWhitespace(text) {
  const [, leading, core, trailing] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  return { leading, core, trailing };
}

export function isTranslatableText(text) {
  const core = text.trim();
  if (!/\p{L}/u.test(core)) return false;
  if (/^(?:https?:\/\/|www\.)\S+$/i.test(core)) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(core)) return false;
  return true;
}

export function formatProgress(done, total) {
  if (total <= 0) return 'Translating…';
  return `Translating… ${Math.min(100, Math.round((done / total) * 100))}%`;
}
