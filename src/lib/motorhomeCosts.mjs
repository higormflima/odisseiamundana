import { localize } from '../i18n/content.ts';
import { formatMoney, formatNumber } from '../i18n/format.ts';
import { getDictionary } from '../i18n/ui.ts';

/**
 * @param {number} amount
 * @param {string} currency
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function formatMotorhomeMoney(amount, currency, lang = 'pt') {
  return formatMoney(lang, amount, currency);
}

/**
 * @typedef {{
 *   description: string, detail?: string, category?: string, quantity: number, unit?: string,
 *   unit_price?: number, shipping?: number, amount: number, currency: string,
 *   system_ids?: string[], allocation_uncertain?: boolean,
 *   en?: { description?: string, detail?: string, category?: string, unit?: string }
 * }} CostItem
 */

/**
 * @param {CostItem} source
 * @param {import('../i18n/config.ts').Lang} lang
 */
function formatCostRow(source, lang) {
  const item = localize(source, lang);
  const t = getDictionary(lang).motorhome;
  return {
    item: item.description,
    detail: [
      item.detail,
      `${formatNumber(lang, item.quantity)}${item.unit ? ` ${item.unit}` : ''}${item.unit_price !== undefined ? ` × ${formatMotorhomeMoney(item.unit_price, item.currency, lang)}` : ''}`,
      item.shipping !== undefined ? `${t.shipping}: ${formatMotorhomeMoney(item.shipping, item.currency, lang)}` : undefined,
    ].filter(Boolean).join(' · '),
    amount: formatMotorhomeMoney(item.amount, item.currency, lang),
  };
}

/**
 * @param {CostItem[]} items
 * @param {string | string[]} systemIds
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function buildSystemCostRows(items, systemIds, lang = 'pt') {
  const ids = new Set(typeof systemIds === 'string' ? [systemIds] : systemIds);
  const uncertain = getDictionary(lang).motorhome.uncertainAllocation;
  return items
    .filter((item) => item.system_ids?.some((id) => ids.has(id)))
    .sort((left, right) => Number(Boolean(left.allocation_uncertain)) - Number(Boolean(right.allocation_uncertain)) || right.amount - left.amount)
    .map((item) => {
      const row = formatCostRow(item, lang);
      if (item.allocation_uncertain) row.detail += ` · ${uncertain}`;
      return row;
    });
}

/**
 * @param {CostItem[]} items
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function buildProjectCostRows(items, lang = 'pt') {
  return items.map((item) => {
    const row = formatCostRow(item, lang);
    return { ...row, detail: [localize(item, lang).category, row.detail].filter(Boolean).join(' · ') };
  });
}
