[English](browser-translation.md) | [Português (Brasil)](browser-translation.pt-BR.md)

# Tradução automática para inglês

Aprovada em 04/12/2026 como solução provisória. Com a versão completa em inglês ([i18n.pt-BR.md](i18n.pt-BR.md)), ela continua apenas nas páginas que ainda não têm versão em `/en/`: quando a página tem tradução publicada, o seletor `PT | EN` vira um link para ela.

## Como funciona

Nas páginas sem versão em inglês, o seletor `PT | EN` do menu ([LanguageSwitcher.astro](../src/components/LanguageSwitcher.astro)) combina duas abordagens:

1. **Translator API do navegador (C2):** no Chrome 138+ e no Edge 148+ para computador, o botão **EN** traduz a página no próprio aparelho, sem enviar o texto a serviços externos. Na primeira vez, o navegador pode baixar o modelo de tradução. Textos inseridos depois por scripts, como resultados da galeria ou do Planejador Elétrico, também são traduzidos. A escolha fica salva em `localStorage` (`odisseia-mundana:language`) e é reaplicada nas páginas seguintes sem versão em inglês, quando o modelo já está no aparelho. **PT** restaura o texto original.
2. **Tradução nativa do navegador (C1):** quando a API não existe ou não responde em 5 segundos (celulares, Safari, Firefox), o botão mostra instruções para usar a tradução do próprio navegador. As páginas declaram `lang="pt-BR"`, o que permite ao navegador oferecer a tradução.

A lógica fica em [pageTranslation.ts](../src/scripts/pageTranslation.ts) e as regras puras, testadas, em [pageTranslation.mjs](../src/lib/pageTranslation.mjs).

## Regras para novos componentes

- Marque com `translate="no"` o que não deve ser traduzido: a marca "Odisseia Mundana", valores monetários e códigos. As duas abordagens respeitam esse atributo. `CostTable` já protege a coluna de valores.
- Scripts não devem tomar decisões com base no texto visível (`textContent`, texto de `<option>`), porque ele pode estar traduzido. Use atributos `data-*` ou `value` explícito. Exemplos: `data-label-pt` nas opções de veículo do Planejador e `value` nas opções do formulário de colaborações.
- Conteúdo em `<script>`, `<code>`, `<pre>`, `<textarea>` e `<svg>` não é traduzido pela C2.

## Limitações

- A tradução é automática e não revisada; a qualidade e a voz editorial não são controladas.
- Páginas traduzidas automaticamente não são indexadas em inglês pelo Google.
- A busca dessas páginas usa o índice em português.
- Enquanto o Planejador Elétrico não for traduzido, os relatórios PDF e XLSX continuam em português.
