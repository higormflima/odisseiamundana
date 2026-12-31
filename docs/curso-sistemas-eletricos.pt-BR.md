[English](curso-sistemas-eletricos.md) | [Português (Brasil)](curso-sistemas-eletricos.pt-BR.md)

# Curso de sistemas elétricos

O curso fica em `/pt/motorhomes/curso-sistemas-eletricos/`: uma página inicial, cinco aulas e sete PDFs. O endereço antigo da introdução redireciona para a página inicial.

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
