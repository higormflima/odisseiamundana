[English](cost-tables.md) | [Português (Brasil)](cost-tables.pt-BR.md)

# Cost tables

Every travel price or cost table on MDX pages uses the `src/components/CostTable.astro` component. Do not use Markdown tables for costs: the component ensures the same layout across all journeys on desktop and mobile.

## Usage

```mdx
import CostTable from '../../../src/components/CostTable.astro';

<CostTable
  caption="What we paid on this journey in February 2026 — these are not current prices."
  amountLabel="Total for the couple"
  rows={[
    { item: 'Airfare', detail: '330€ per person + 65€ for extra baggage', amount: '725€' },
    { item: 'Cabin', detail: '4 nights', amount: '710€' },
  ]}
  total={{ label: 'Approximate total', amount: '~2.537€' }}
/>
```

## Content rules

- **Two columns.** The first contains the item; the second contains the amount. Do not add columns.
- **Amount for the entire group, unless an exception is approved.** The column normally shows what the group paid, and `amountLabel` identifies that group ("Total for the couple", "Total for the family"). For the Tour du Mont Blanc, the owner approved per-person amounts; in that case, clearly identify the basis in `amountLabel` and use it on every row and in the total.
- **Unit price in the detail.** When the column shows the group amount, the per-person, per-night, or per-day price can appear in `detail`, along with duration, quantity, and anything not purchased, in a short sentence.
- **Short items.** `item` is a two- or three-word label. Quantities such as "5 days" or "4 nights" go in the detail.
- **Approximate amounts with `~`.** Use `~` when the amount is estimated ("about 50€ in fuel") and in the total when it is approximate.
- **Total row when amounts add up.** It closes the table and must match the sum of the rows. If it does not, verify it before publishing. Omit `total` for averages, daily rates, or standalone prices that cannot be added.
- **Motorhome stages.** By the owner's decision, tables may repeat purchases shared between stages and do not show a total. They include directly related materials, equipment, and services, with quantity, unit cost, and shipping in `detail`, plus the link to the full spreadsheet after the table. This does not change the historical total in the overview.
- **Motorhome stage order.** Sort by amount paid, highest to lowest. Purchases with `allocation_uncertain: true` appear at the end, also in descending order, with “Use not itemized in the spreadsheet” in the detail, as authorized by the owner. General-purpose tools without a verified application appear only in the full spreadsheet. The full spreadsheet retains the original order.
- **Caption with context.** `caption` states when the amounts were paid and that they are not current prices. It replaces the warning paragraph before the table.
- **Number format.** Brazilian standard: decimal comma and thousands period (`26,50€`, `2.537€`), with the currency symbol attached to the number.

## Sources

Amounts follow the project's general rules: they come from transcripts and confirmations recorded in review files, without inventing data. When a video does not clarify whether a price is per person or per group, confirm it with the owner and record the confirmation in the transcript review file and the journey's YAML metadata (`cost_eur` or `cost_eur_per_person`).
