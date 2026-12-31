[English](curso-sistemas-eletricos.md) | [Português (Brasil)](curso-sistemas-eletricos.pt-BR.md)

# Electrical systems course

The course lives at `/pt/motorhomes/curso-sistemas-eletricos/`: a home page, five lessons and seven PDFs. The old introduction address redirects to the home page. The English version lives at `/en/motorhomes/electrical-systems-course/`, with the same pages and the same PDFs, translated.

## Portuguese and English

- Each English text sits next to the original: `hub.en.mdx`, `lessons/*.en.mdx` and `downloads/*.en.yaml`, with `language: en`.
- `lesson_id` and `material_id` are the same in both languages. The English lesson address comes from the `slug` field, so learner progress carries over between versions.
- Component text lives in `src/i18n/course.ts`; diagram text, in `src/lib/series/diagrams.en.ts`.
- **English adaptations:** 120 V and 230 V instead of 127 V and 220 V; cable sizes in mm² with the nearest AWG that is **not thinner**; PVGIS and Global Solar Atlas for sun hours; United States and IEC standards mentioned next to the Brazilian NBR.
- The videos remain in Portuguese, and the English pages say so.
- When a calculation or recommendation changes in one language, change it in the other. The tests compare the structure of both versions, not the text.

## Where each part lives

| Part | Location |
|---|---|
| Text | `content/series/sistemas-eletricos-motorhomes/hub.mdx` and `lessons/*.mdx` |
| PDF content | `content/series/sistemas-eletricos-motorhomes/downloads/*.yaml` |
| Field contract | `src/content.config.ts` (`seriesPages` and `seriesMaterials`) |
| Page and components | `src/views/SeriesPage.astro` and `src/components/course/` |
| Dark theme | `src/styles/course.css`, only inside `.course` |
| Calculator math | `src/lib/series/calculators.ts` |
| Diagrams (site and PDF) | `src/lib/series/diagrams.ts` |

The MDX files import no components: `SeriesPage.astro` already provides `Callout`, `Calculator`, `SystemDiagram`, `BarChart` and the others.

## Technical review

`technical_review: pending` marks content that needs approval from a qualified electrician **before going live**. Lessons 3 and 5 and the diagram and cable-and-fuse PDFs were approved on 2026-12-31, as reported by the owner. If their calculations, diagrams or recommendations change, set the field back to `pending`.

The English versions of lessons 3 and 5 and of the same PDFs add AWG sizes, 120 V and 230 V outlets, and standards from other countries, so they need their own approval. The owner reported it on 2026-12-31 as well.

**Correction of 2026-12-31:** in lesson 3 and the cable-and-fuse PDF, in both languages, the 500 W inverter example replaced the 16 mm² cable and 60 A fuse with "as per the manual". The owner reported on the same day that the reviewer had checked and approved the change.

**Difference kept from the electrical diagram:** the [diagram rules](./regras-diagrama-eletrico.md) require at least 2.5 mm² in direct current. The course keeps 1.5 mm² for the 7 LED spotlights and in the comment on the 24 V fridge, by the owner's decision on 2026-12-31.

The field does not hide the page: the build prints a warning for pending lessons and continues. Pending PDFs print no warning. Whoever publishes must check. After approval, change it to `approved` and record the reviewer and date in the files under `transcripts/series/sistemas-eletricos-motorhomes/`.

## Calculation assumptions

| Assumption | Value | Origin |
|---|---|---|
| Inverter loss | 15% (divide by 0.85) | course videos |
| Panel loss | 30% (multiply by 0.7) | course videos; CRESESB uses 0.75 × 0.90 |
| Lead-acid discharge | 30% | owner decision, 2026-12-31 |
| LiFePO4 discharge | 80% to 90% | owner decision, 2026-12-30 |
| Copper resistivity | 0.0206 Ω·mm²/m at 70 °C | calculated from copper at 20 °C |
| Voltage drop | up to 2.5% | Victron, *Wiring Unlimited* |
| Cable current | table 36, corrected by table 40 | ABNT NBR 5410:2004 |

The Electrical Planner uses 20% for lead-acid, a more conservative value. The course explains the difference; do not align them without an owner decision.

Each lesson lists its sources in its own "Fontes" section. Do not publish prices: the battery comparison asks for the reader's own quotes.

## Generating the PDFs and images

```powershell
node --experimental-strip-types scripts/build-series-pdfs.mjs
node scripts/build-series-share-images.mjs
node scripts/build-series-photos.mjs
```

- PDFs go to `public/downloads/series/sistemas-eletricos-motorhomes/`. The command fails if the page count differs from the YAML `pages` field or if the text has a character the font cannot draw.
- Share images (1200 × 630) go to `public/media/series/sistemas-eletricos-motorhomes/` and use each MDX title. Regenerate them when a title changes.
- The course photos are crops of four already published construction photos chosen by the owner. The script only crops and corrects light, contrast and sharpness.
- PDFs with form fields are not compressed, because compression in jsPDF 4.2.1 corrupts the fields.
- Keep the names of files already published, so external links keep working.

## Pix contributions

The end of the home page shows the same block as the Planner (`SolarSupport.astro`), with its own text. The data comes from `src/lib/support.ts`; see [Voluntary contributions](support.md).

## Learner progress

Completed lessons are stored only in the browser, under the `odisseia-course-electrical-progress` key in `localStorage`. Nothing is sent.
