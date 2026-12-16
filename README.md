# Odisseia Mundana

**English** · [Português](README.pt-BR.md)

**Digital travel magazine • Real stories • Travel on a Budget**

🌍 **Official website:** https://odisseiamundana.com
▶️ **YouTube:** https://youtube.com/@odisseiamundana  
📷 **Instagram:** https://www.instagram.com/odisseiamundana/

**Odisseia Mundana** is a travel and exploration project created by Higor (Brazilian) and Maja (Polish). We share our journeys, adventures, cultural discoveries, and life experiences across Brazil, Poland, Europe, and other destinations.

Our style is **travel on a budget**: we believe that great experiences do not require big budgets. In addition to showcasing places and telling stories, we publish tips to save money, plan trips more effectively, and make the most of every destination. We also share practical projects, such as the handcrafted construction of a motorhome, tutorials, spreadsheets, and other materials related to our experiences.

This repository is the digital foundation of the project. It brings together editorial content, structured travel data, transcripts, optimized images, validation tools, and the website's code. The goal is to preserve and organize travel knowledge so it can be reused, and to present it in a visual digital magazine with photographs, videos, and editorial content.

## What you can find on the website

- **Travel across Europe:** destinations, itineraries, experiences, and discoveries.
- **Motorhome construction:** our planning and handcrafted construction experience.
- **Life in Poland:** culture, everyday life, and information for Brazilians interested in the country.
- **More about us:** our story and other project content.

Visit the [official website](https://odisseiamundana.com) to explore the published content. Videos and supplementary materials are also available on the [YouTube channel](https://youtube.com/@odisseiamundana).

## Development environment

Requirements: Node.js 22.12 or newer and pnpm 11.25 or newer.

```powershell
pnpm install
pnpm dev
```

The dependency script policy is stored in `pnpm-workspace.yaml`. The
`core-js` post-install script is explicitly blocked: it only displays a
support message and is not needed to generate the PDF. When adding dependencies,
review pending scripts and record the decision in that file before pushing.

Open the local address displayed by Astro. To validate and generate the static website:

```powershell
pnpm test
pnpm build
pnpm preview
```

The tests check valid and invalid JSON Schema contract cases and references between editorial pages and journeys. The build validates the YAML metadata against the JSON Schema contracts before generating the pages.

## Analytics

Google Analytics remains controlled by cookie consent. Cloudflare Web Analytics
uses a cookie-free beacon and is included only when
`PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN` is defined.

To test locally, set the token in PowerShell before starting Astro:

```powershell
$env:PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN = 'CLOUDFLARE-TOKEN'
pnpm dev
```

In production, add a GitHub repository variable named
`PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN`. The publishing workflow passes it to
Astro during the build. The token is sent to visitors' browsers, so it is public
and should not be stored as a secret.

## Content organization

- `metadata/`: structured YAML data, separated from the presentation.
- `schemas/`: JSON Schema validation contracts.
- `content/`: editorial Markdown/MDX pages. Each journey may have an overview and pages for its videos by route, city, or topic.
- `transcripts/`: preserved original transcripts and review records in separate files.
- `imports/`: raw exports from external sources (for example, Google Maps), preserved before conversion into metadata.
- `media/`: optimized images used by the website.
- `src/`: Astro pages, layouts, and components.

An MDX page's publication status must be `draft` until the content, sources, and review are ready. The website lists and generates only pages with the `published` status.

## Metadata

Files in `metadata/journeys/` are processed by `yaml` and validated with Ajv against `schemas/journey.schema.json`. The JSON Schema contract is the single source of truth for the data rules.

To register partnership projects, images, and videos in the collaborations section, see [Collaborations](docs/collaborations.pt-BR.md).

To document vehicle builds, conversions, and upgrades, see
[Motorhome Projects](docs/motorhome-projects.md). The model is independent of
journeys, and registering a project does not create website pages.

## Photograph preparation

To transfer photos from another computer without processing them, use the [GitHub intake process](imports/photos/README.md), under `imports/photos/<journey-id>/<batch-id>/`. This is an authorized intake flow, separate from the preparation process below: batches await an explicit request from the owner and are not published automatically. Because the files are versioned, they remain in the history even after deletion.

The first stage of the new workflow prepares and validates images but **does not yet add them to the public gallery**. Existing galleries remain independent.

1. Create a local folder such as `.gallery-input/finland-2026/` and place copies of the edited photos in it. This folder is ignored by Git; keep the originals in your personal storage.
2. To register a new photo, run:

   ```powershell
   pnpm gallery:process --collection finland-2026 --file ".gallery-input/finland-2026/foto.jpg" --new
   ```

3. The command reports the permanent ID and generates JPEG and WebP variants in `media/gallery/` and a YAML record in `metadata/gallery/`. Do not submit the `.gallery-input/` folder or original photos to Git, except in the authorized transfer batches under `imports/photos/`.
4. An identical photo is recognized even after being renamed. If a registered photo has been edited or converted, use the ID reported in the record to preserve its identity:

   ```powershell
   pnpm gallery:process --collection finland-2026 --file ".gallery-input/finland-2026/foto-editada.jpg" --id ID-DA-FOTO
   ```

   Use `--new` only for a genuinely new photo. Associating a changed image with the ID is a manual decision; the system does not automatically identify similar content.
5. If necessary, edit the photo's optional `overrides` field in the YAML with `date` (`AAAA-MM-DD`), `country`, `region`, `city`, `alt`, or `featured`. The EXIF date extracted into `captured_at` has no time zone and must be checked; missing data is not invented.
6. Run `pnpm gallery:validate`. The command checks records, IDs, variants, dimensions, and private metadata and reports the size of the registered variants by collection and in total. Optionally, set `$env:GALLERY_MAX_MIB = '100'` before the command to receive a warning when the total exceeds that value.

Processing applies EXIF orientation, preserves the color profile when available, and removes EXIF, XMP, and IPTC from generated copies; it does not send coordinates to external services. Older versions of an updated photo are not deleted automatically: the report counts only referenced variants and does not measure old files or the entire repository. Migration of the 63 existing photos, publication of the derivatives, and selection of a geolocation service will be handled in the next stages.

### Photo gallery

Run `pnpm dev` and access `/pt/galeria/` at the local address displayed by Astro. The gallery brings together the photos currently available from published journeys and includes a page for each collection. Collection order uses the journey date, not the individual photo date.

The gallery and its menu link are also generated in the production build. The global gallery and collections use a mosaic with progressive loading of 24 thumbnails, search, filters by the journey's continent and country, sorting, and a dedicated viewer; galleries within stories remain independent. Search and geographic filters use journey metadata, not an assumed individual location for each image. Chronological sorting uses the journey date because individual dates are not yet available. Individual URLs, sharing, thematic collections, and integration with permanent IDs will be implemented later. The existing photos have not yet been migrated to the new registry.

Only on enlarged photos, the gallery, collections, highlights, and stories display a discreet identification in the lower-right corner of the visible image area, following its size and zoom. The text uses `gallery.collection_title` (or `title`) and the starting month/year in `dates`, for example, `México · Fev 2024`. These details describe the journey's context, not the photograph's exact location or date; for journeys spanning multiple months, the starting month is retained. No per-photo metadata is created, and the images are not modified. If the month and year are unknown, the period is omitted; if no context is available, the identification is hidden. Thumbnails remain without overlays, and the stories' descriptive captions are preserved.

On the homepage, the gallery feature uses an editorial selection of up to six thumbnails from published journeys, defined in `src/pages/pt/index.astro`. Unavailable images or images from unpublished journeys are omitted; the selection can be updated without changing the main gallery.

The gallery's “Featured photographs” section also keeps a maximum of exactly six photos. Adding a new photo to that selection requires replacing one of the six existing images; new journeys must not automatically add a seventh highlight. Their photos remain available in the journey gallery and the main gallery.

On the main gallery page, the “Journey collections” section initially shows eight collections on desktop and six on mobile. The “Load more” button reveals subsequent groups without removing the remaining collections.

The homepage uses understated animations: a single-entry fade and center-out expansion of the portrait, a 60-second orbit of the arc and dots, the gentle breathing of a circle, a single-entry animation for map markers, a soft halo repeated every five seconds on each point, and two additional highlight cycles on the selected marker. The continuous halo animates only scale and opacity, keeping the center of the marker still. In the single-column layout, the space before the text also accommodates the portrait's outer circle. The effects use native CSS and JavaScript, respect `prefers-reduced-motion`, and pause when outside the visible area or when the tab is hidden. The map receives no additional automatic zoom or movement; these animations are enabled only on the homepage.

Main covers choose between the available thumbnail and optimized image according to the screen size; the mosaic uses only thumbnails and lazy-loads images outside the visible area. The optional `focal_point: { x: 32, y: 40 }` field on a photo in `gallery.photos` adjusts its crop in collection cards, with percentages from 0 to 100; without this field, the crop remains centered. This field does not crop full collection and viewer images. When a photo is enlarged in the viewer, use the keyboard arrow keys to browse; previous and next buttons remain available.

To add photos to the current gallery, keep only optimized copies in `media/journeys/` and provide the `src` and `thumbnail` paths and factual alternative text in the journey YAML's `gallery.photos`. Mark a photo with `featured: true` to include it in highlights and another with `cover: true` to use it as the collection cover. If no cover is marked, the first highlighted photo is used or, if there are no highlights, the first photo. The optional `gallery.collection_title` field defines the collection title without changing the journey title. The general gallery landing view uses a photo selected in `src/pages/pt/galeria/[...path].astro` from the published collections; if it is unavailable, it uses the first highlighted photo. A collection appears in the gallery only if it has photos and a published journey summary. The `geography.continents`, `countries`, `regions`, and `destinations` fields power the filters and the search by journey data.

For the Amazon, Oman, Kenya, and Tour du Mont Blanc journeys, the received files are preserved in `media/journeys/<journey_id>/photos/`, while the copies for the website are in `optimized/photos/` and `optimized/thumbnails/`. Only the `optimized/` directories for these journeys are synchronized to the public media. HEIC files were converted into JPEG copies without modifying the originals. The derivatives use corrected orientation and include no EXIF, XMP, or IPTC metadata. The general gallery landing view uses a photo selected in `src/pages/pt/galeria/[...path].astro` from the published collections; if it is unavailable, it uses the first highlighted photo. A collection appears in the gallery only if it has photos and a published journey summary. The `geography.continents`, `countries`, `regions`, and `destinations` fields power the filters and the search by journey data.

For the Mexico journey, all media files are in `media/journeys/20240208-mexico/`: `photos/` preserves all 22 originals, `optimized/photos/` contains the optimized photos, `optimized/thumbnails/` contains the gallery thumbnails, and `thumbnails/` contains the nine video thumbnails. The paths in `gallery.photos` point to the derivatives in `optimized/`. Only `optimized/` and `thumbnails/` are synchronized by `scripts/sync-public-media.mjs`; the originals are not published. The actual dates are those recorded in the YAML, not those suggested by the technical ID. The public gallery and the Cancún marker are included automatically when the editorial summary changes to `published`.

This current workflow is independent of the `gallery:process` command: creating a record in `metadata/gallery/` **does not add the photo to the website**. The technical record's `overrides` corrections are also not yet displayed in the gallery. Before publishing new photos, manually verify their authorization, content, optimization, and absence of private metadata; run `pnpm test` and `pnpm build`, and review the local preview. The `gallery:validate` report covers only variants in the technical registry, not older photos or the repository's total size.

## Publishing

The website is generated with Astro and published through GitHub Actions to GitHub Pages using the custom domain https://odisseiamundana.com. Deployment occurs after a push to `main`; the workflow configuration alone does not publish local changes.

## Language and contribution

The current editorial language of the website and documentation is Brazilian Portuguese. Technical identifiers, filenames, and properties follow English conventions. The structure for the English version (`/en/`) is described in [Portuguese and English site](docs/i18n.md); until a page has a published translation, visitors can use [automatic browser translation](docs/browser-translation.pt-BR.md).

This is a personal project under development. Changes to the architecture, metadata contracts, or visual identity must comply with the repository's documented guidelines, especially `AGENTS.md`, `PROJECT_BRIEF.md`, and `media/branding/BRAND_GUIDELINES.md`.
