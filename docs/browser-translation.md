# Tradução automática para inglês

Solução provisória, aprovada em 04/12/2026, enquanto não existe uma versão revisada em `/en/`. O site continua publicado só em português (`/pt/`) e não gera páginas em inglês.

## Como funciona

O seletor `PT | EN` do menu ([LanguageSwitcher.astro](../src/components/LanguageSwitcher.astro)) combina duas abordagens:

1. **Translator API do navegador (C2):** no Chrome 138+ e no Edge 148+ para computador, o botão **EN** traduz a página no próprio aparelho, sem enviar o texto a serviços externos. Na primeira vez, o navegador pode baixar o modelo de tradução. Textos inseridos depois por scripts, como resultados da galeria ou do Planejador Elétrico, também são traduzidos. A escolha fica salva em `localStorage` (`odisseia-mundana:language`) e é reaplicada nas páginas seguintes quando o modelo já está no aparelho. **PT** restaura o texto original.
2. **Tradução nativa do navegador (C1):** quando a API não existe ou não responde em 5 segundos (celulares, Safari, Firefox), o botão mostra instruções para usar a tradução do próprio navegador. As páginas declaram `lang="pt-BR"`, o que permite ao navegador oferecer a tradução.

A lógica fica em [pageTranslation.ts](../src/scripts/pageTranslation.ts) e as regras puras, testadas, em [pageTranslation.mjs](../src/lib/pageTranslation.mjs).

## Regras para novos componentes

- Marque com `translate="no"` o que não deve ser traduzido: a marca "Odisseia Mundana", valores monetários e códigos. As duas abordagens respeitam esse atributo. `CostTable` já protege a coluna de valores.
- Scripts não devem tomar decisões com base no texto visível (`textContent`, texto de `<option>`), porque ele pode estar traduzido. Use atributos `data-*` ou `value` explícito. Exemplos: `data-label-pt` nas opções de veículo do Planejador e `value` nas opções do formulário de colaborações.
- Conteúdo em `<script>`, `<code>`, `<pre>`, `<textarea>` e `<svg>` não é traduzido pela C2.

## Limitações

- A tradução é automática e não revisada; a qualidade e a voz editorial não são controladas.
- Não há páginas em inglês indexáveis pelo Google.
- A busca continua indexando apenas o português.
- Relatórios PDF e XLSX do Planejador Elétrico continuam em português.
