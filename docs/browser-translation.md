[English](browser-translation.md) | [Português (Brasil)](browser-translation.pt-BR.md)

# Automatic English translation

Approved on 04/12/2026 as an interim solution. With the full English version ([i18n.md](i18n.md)), it remains available only on pages that do not yet have an `/en/` version: when a published translation is available, the `PT | EN` switcher becomes a link to it.

## How it works

On pages without an English version, the menu's `PT | EN` switcher ([LanguageSwitcher.astro](../src/components/LanguageSwitcher.astro)) combines two approaches:

1. **Browser Translator API (C2):** on desktop Chrome 138+ and Edge 148+, the **EN** button translates the page on the device itself without sending text to external services. On first use, the browser may download the translation model. Text later inserted by scripts, such as gallery results or Electrical Planner output, is also translated. The selection is stored in `localStorage` (`odisseia-mundana:language`) and reapplied on subsequent pages without an English version when the model is already on the device. **PT** restores the original text.
2. **Native browser translation (C1):** when the API is unavailable or does not respond within 5 seconds (mobile devices, Safari, Firefox), the button displays instructions for using the browser's own translation feature. Pages declare `lang="pt-BR"`, allowing the browser to offer translation.

The logic is in [pageTranslation.ts](../src/scripts/pageTranslation.ts), and the tested pure rules are in [pageTranslation.mjs](../src/lib/pageTranslation.mjs).

## Rules for new components

- Mark content that should not be translated with `translate="no"`: the "Odisseia Mundana" brand, monetary amounts, and codes. Both approaches respect this attribute. `CostTable` already protects the amount column.
- Scripts must not make decisions based on visible text (`textContent`, `<option>` text), because it may be translated. Use `data-*` attributes or an explicit `value`. Examples: `data-label-pt` on Electrical Planner vehicle options and `value` on collaboration-form options.
- Content inside `<script>`, `<code>`, `<pre>`, `<textarea>`, and `<svg>` is not translated by C2.

## Limitations

- Translation is automatic and unreviewed; quality and editorial voice are not controlled.
- Automatically translated pages are not indexed in English by Google.
- Search on these pages uses the Portuguese index.
- Until the Electrical Planner is translated, PDF and XLSX reports remain in Portuguese.
