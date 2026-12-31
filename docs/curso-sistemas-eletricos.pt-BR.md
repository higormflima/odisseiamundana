[English](curso-sistemas-eletricos.md) | [Português (Brasil)](curso-sistemas-eletricos.pt-BR.md)

# Curso de sistemas elétricos

O curso fica em `/pt/motorhomes/curso-sistemas-eletricos/`: uma página inicial, cinco aulas e sete PDFs. O endereço antigo da introdução redireciona para a página inicial. A versão em inglês fica em `/en/motorhomes/electrical-systems-course/`, com as mesmas páginas e os mesmos PDFs traduzidos.

## Português e inglês

- Cada texto em inglês fica ao lado do original: `hub.en.mdx`, `lessons/*.en.mdx` e `downloads/*.en.yaml`, com `language: en`.
- `lesson_id` e `material_id` são iguais nos dois idiomas. O endereço em inglês da aula vem do campo `slug`. Com isso, o progresso do aluno vale nas duas versões.
- Os textos dos componentes ficam em `src/i18n/course.ts`; os dos diagramas, em `src/lib/series/diagrams.en.ts`.
- **Adaptações do inglês:** 120 V e 230 V no lugar de 127 V e 220 V; bitola em mm² com o AWG mais próximo que **não seja mais fino**; PVGIS e Global Solar Atlas para as horas de sol; normas dos Estados Unidos e da IEC citadas ao lado da NBR.
- Os vídeos continuam em português, e as páginas em inglês avisam isso.
- Ao mudar uma conta ou recomendação em um idioma, mude também no outro. Os testes comparam a estrutura das duas versões, não o texto.

## Onde fica cada parte

| Parte | Local |
|---|---|
| Textos | `content/series/sistemas-eletricos-motorhomes/hub.mdx` e `lessons/*.mdx` |
| Conteúdo dos PDFs | `content/series/sistemas-eletricos-motorhomes/downloads/*.yaml` |
| Contrato dos campos | `src/content.config.ts` (`seriesPages` e `seriesMaterials`) |
| Página e componentes | `src/views/SeriesPage.astro` e `src/components/course/` |
| Tema escuro | `src/styles/course.css`, só dentro de `.course` |
| Contas das calculadoras | `src/lib/series/calculators.ts` |
| Diagramas (site e PDF) | `src/lib/series/diagrams.ts` |

Os MDX não importam componentes: `SeriesPage.astro` já entrega `Callout`, `Calculator`, `SystemDiagram`, `BarChart` e os demais.

## Revisão técnica

`technical_review: pending` marca o conteúdo que precisa do aval de um eletricista habilitado **antes de ir ao ar**. As aulas 3 e 5 e os PDFs de diagramas e de cabos e fusíveis foram aprovados em 31/12/2026, conforme informado pelo proprietário. Se as contas, os diagramas ou as recomendações deles mudarem, volte o campo para `pending`.

As versões em inglês das aulas 3 e 5 e dos mesmos PDFs acrescentam bitolas AWG, tensões de 120 V e 230 V e normas de outros países, por isso precisam de aprovação própria. O proprietário também a informou em 31/12/2026.

**Correção de 31/12/2026:** na aula 3 e no PDF de cabos e fusíveis, nos dois idiomas, o exemplo do inversor de 500 W trocou o cabo de 16 mm² e o fusível de 60 A por "conforme o manual". O proprietário informou no mesmo dia que o revisor conferiu e aprovou a mudança.

**Diferença mantida em relação ao diagrama elétrico:** as [regras do diagrama](./regras-diagrama-eletrico.pt-BR.md) pedem pelo menos 2,5 mm² em corrente contínua. O curso continua com 1,5 mm² nos 7 spots de LED e no comentário da geladeira em 24 V, por decisão do proprietário em 31/12/2026.

O campo não esconde a página: o build mostra um aviso para as aulas pendentes e continua. Os PDFs pendentes não geram aviso. Quem publica precisa conferir. Depois do aval, troque para `approved` e registre quem revisou e a data nos arquivos de `transcripts/series/sistemas-eletricos-motorhomes/`.

## Premissas das contas

| Premissa | Valor | Origem |
|---|---|---|
| Perda do inversor | 15% (dividir por 0,85) | vídeos do curso |
| Perda dos painéis | 30% (multiplicar por 0,7) | vídeos do curso; o CRESESB usa 0,75 × 0,90 |
| Descarga do chumbo-ácido | 30% | decisão do proprietário, 31/12/2026 |
| Descarga do LiFePO4 | 80% a 90% | decisão do proprietário, 30/12/2026 |
| Resistividade do cobre | 0,0206 Ω·mm²/m, a 70 °C | cálculo a partir do cobre a 20 °C |
| Queda de tensão | até 2,5% | Victron, *Wiring Unlimited* |
| Corrente nos cabos | tabela 36, com correção da tabela 40 | ABNT NBR 5410:2004 |

O Planejador Elétrico usa 20% para chumbo-ácido, um valor mais conservador. O curso explica a diferença; não iguale os dois sem decisão do proprietário.

As fontes de cada aula ficam na seção "Fontes" da própria aula. Não publique preços: o comparador de baterias pede a cotação do leitor.

## Gerar os PDFs e as imagens

```powershell
node --experimental-strip-types scripts/build-series-pdfs.mjs
node scripts/build-series-share-images.mjs
node scripts/build-series-photos.mjs
```

- Os PDFs vão para `public/downloads/series/sistemas-eletricos-motorhomes/`. O comando falha se o número de páginas for diferente do campo `pages` do YAML ou se o texto tiver um caractere que a fonte não desenha.
- As imagens de compartilhamento (1200 × 630) vão para `public/media/series/sistemas-eletricos-motorhomes/` e usam o título de cada MDX. Gere de novo ao mudar um título.
- As fotos do curso são recortes de quatro fotos da construção já publicadas, escolhidas pelo proprietário. O script só recorta e corrige luz, contraste e nitidez.
- PDFs com campos para preencher saem sem compressão, porque a compressão do jsPDF 4.2.1 corrompe os campos.
- Mantenha o nome dos arquivos já publicados, para não quebrar links externos.

## Contribuição por Pix

O fim da página inicial mostra o mesmo bloco do Planejador (`SolarSupport.astro`), com textos próprios. Os dados vêm de `src/lib/support.ts`; veja [Contribuições voluntárias](support.pt-BR.md).

## Progresso do aluno

As aulas concluídas ficam só no navegador, na chave `odisseia-course-electrical-progress` do `localStorage`. Nada é enviado.
