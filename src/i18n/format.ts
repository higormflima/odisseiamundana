import { localeSettings, type Lang } from './config.ts';

export function intlLocale(lang: Lang): string {
  return localeSettings[lang].intl;
}

export function formatNumber(lang: Lang, value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(intlLocale(lang), options).format(value);
}

/** Valor monetário sem espaços internos (ex.: `R$1.234,56`), como nas tabelas de custos. */
export function formatMoney(lang: Lang, amount: number, currency: string): string {
  return formatNumber(lang, amount, { style: 'currency', currency }).replace(/\s/g, '');
}

export function compareText(lang: Lang, left: string, right: string): number {
  return left.localeCompare(right, intlLocale(lang));
}
