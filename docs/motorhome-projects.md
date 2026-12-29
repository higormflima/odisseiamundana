# Motorhome projects

**English** · [Português](motorhome-projects.pt-BR.md)

The independent [motorhome-project.schema.json](../schemas/motorhome-project.schema.json)
contract documents builds, conversions and improvements without treating the project as a journey.
It is a 0.7 draft. Files are stored in
`metadata/motorhome-projects/<project_id>.yaml`, with English identifiers and
Brazilian Portuguese values. Only `project_id` is required.

The [initial Iveco Daily record](../metadata/motorhome-projects/iveco-daily-3510.yaml)
consolidates the titles and descriptions of all 45 videos, 35 unique transcripts for the six
thematic pages, and the
owner's initial confirmations. The sequence was checked against the public playlist
on 15/11/2026. The [review and gaps](../transcripts/motorhome-projects/iveco-daily-3510/editorial-review.md)
are kept separate from the editorial content. After validating the draft, the owner
approved the main page for publication on 15/11/2026.

The [FIAT Ducato Camper](../metadata/motorhome-projects/fiat-ducato-1997.yaml)
is a separate project with a presentation page authorized for publication and
a separately recorded [caption review](../transcripts/motorhome-projects/fiat-ducato-1997/editorial-review.md).
The **Camper FIAT Ducato** submenu appears after
**Iveco Daily 35.10**. The individual video uses the original metadata without inventing a playlist.
The systems and cost sections are displayed only when the corresponding data exists.
The three differing values were confirmed by the owner; the other
unconfirmed specification details are not displayed on the page.
The 11 selected photos (four exterior views from 2026-11-23 and seven photos from
2026-12-28, choosing the best among similar shots) use quality-85 WebP derivatives
without EXIF and with blurred license plates; the originals are not stored in the
repository, only their name and SHA-256 in `detail`. The gallery uses the
`masonry` variant, showing each photo whole in its original proportions, without
side bands. The photos are not included in the general gallery.

## Page, navigation and map

The editorial content is stored in
`content/motorhome-projects/iveco-daily-3510/overview.mdx`, with `status: published`.
The `motorhomeProjectPages` and `motorhomeProjectMetadata` collections keep MDX and
YAML separate. The `src/views/MotorhomeProjectPage.astro` view, used by the
`src/pages/pt/motorhomes/[projectId].astro` route, loads video
titles directly from the original `.info.json` files, in `playlist_order` order
when there is a playlist, or from the references when there is none. For
videos without a playlist, the presentation uses the YouTube player.

With `pnpm dev`, visit `/pt/motorhomes/iveco-daily-3510/`. Drafts are
generated only in development, with a preview notice and `noindex`; in
production, the route accepts only pages with `status: published`.

The **Motorhome** item, after **Travel**, contains **Iveco Daily 35.10** and
**Electrical Planner**. The first opens a submenu with **Iveco Daily Build**,
the available stages, and **Project Costs** always in the final position;
the second goes directly to the solar tool. This hierarchy is the same
on desktop and mobile without changing page addresses.
The final link opens the overview at the `#construction-costs` anchor, including
“Our accounts” and “Complete cost spreadsheet”, even when used from another page.
Desktop and mobile use the same publication filter for stages. The map also includes the project,
in São José dos Campos, São Paulo. The optional `representative_point` field
stores a name and coordinates in the YAML without coupling the data to Astro.
The point represents the city, not the garage address. The coordinate source
is kept in the provenance and review record.

`buildMotorhomeMapEntries` includes only projects with a point and a published page,
without creating journeys or changing their contracts. The map's internal identifier
is prefixed with `motorhome-` to avoid collisions with journey IDs. The card
reuses the existing presentation, with the **Explore the motorhome** link; journey
cards keep **Explore journey**.

The page includes editorial context, a carousel of all 45 videos, expandable systems,
a table of 380 entries, a cost pie chart and a spreadsheet download.
The table uses `CostTable` inside `CostTableFrame`, also reused by the stages.
The initial HTML contains ten items. The **Show more** button fetches `costs.json` only
on the first click, keeps the data in memory and adds ten rows per click,
without increasing the frame's height. Failures leave the already loaded items available,
display a message and allow another attempt. Without JavaScript, the complete download
remains available. The JSON is generated statically from the same YAML and follows
the main page's publication filter and `BASE_URL`.
The chart uses CSS without
dependencies or JavaScript, with the three subtotals from `main_costs`, proportions
calculated in cents, a text legend with values/percentages and the historical total.
It preserves the 2018/2019 context and does not present the total as the conversion cost alone.
The stage tables continue to use `CostTable`. The carousel keeps a single row
of 16:9 thumbnails in their original order, with native horizontal scrolling, arrows on
desktop and keyboard navigation. The 320 × 180 pixel images are loaded
on demand from YouTube, without players or autoplay. The titles remain
in the accessible names and hover tooltips, without visible captions.
The shared `VideoCarousel.astro` component serves the overview and the stages.
The arrows respect the reduced-motion preference and are disabled
at the limits; without JavaScript, native scrolling remains available. The system links
continue to point to the corresponding thumbnail.
Notes and provenance remain outside the presentation. Approval enables the
page in the build; the remote site changes only after a commit, push and deployment.

### Thematic pages and system grouping

The separate `motorhomeSystemPages` collection loads
`content/motorhome-systems/<project_id>/<page_id>.mdx`. Do not place these files
in the overview collection: it generates one route per project and feeds the map.
The frontmatter contains `project_id` as a reference, `page_id` for the stable URL,
`system_ids` with one or more distinct stages, `title`, `language`, `status`
and `sort_order` for submenu ordering. Systems remain in YAML, separate
from the editorial text; the frontmatter only selects which ones enter each page.

At the end of the overview and thematic pages, `MotorhomeStepNavigation` displays
**Previous stage** and **Next stage**. The sequence starts with the overview and follows
`sort_order`, like the submenu, limited to the same project and pages available
in the current environment. The overview leads to the first stage; that page allows returning to the
overview. The first and final items omit the nonexistent destination.
The links work without JavaScript and do not include the costs anchor.

The `/pt/motorhomes/<project_id>/<page_id>/` route checks the existence of the stages
and all of their videos in the playlist. It displays the editorial summary first, followed by
YAML attributes, costs and thumbnails in the original playlist order.
The optional `featured_video_id` frontmatter highlights one video from the page's stages
in the first position, without repeating it or changing the relative order of the others or the
original playlist. In Water and Bathroom, `BC2eZ3QBvTU` is the main video.
It and `-_VZvjJXmwc` use the same thumbnail but are different videos:
the complete build and a later tour of the installation, respectively.
`buildMotorhomeSystemPage` combines identical text attributes and video references,
without repeating items. `buildSystemCostRows` selects each purchase once if any
stage on the page appears in `system_ids`; distinct purchases with identical descriptions
remain separate. Do not add stage subtotals or infer missing associations.
Stage tables are sorted by `amount` in descending order. Purchases with
`allocation_uncertain: true` appear at the end, also by value, with the detail
“Use not itemized in the spreadsheet”. This does not change the original order of the
380 entries in the complete spreadsheet or their values.
The system links in the overview point to the page that groups them.
Within the stages, the table is in a frame whose height is calculated for ten items,
adjusted to line wrapping on each screen. Vertical scrolling provides access
to the other purchases, including by keyboard; the download remains outside the frame.
Long descriptions may break words inside the frame to avoid
horizontal scrolling or reducing the ten-row area on narrow screens.
The `/pt/motorhomes/iveco-daily-3510/solar-power/` pilot was approved for publication
on 15/11/2026 and is `published`, including submenus and a link in the overview.
Approval of the main page does not automatically publish other stages.
The URL and content of the electrical pilot were preserved.

On 17/11/2026, grouping the original 13 stages into six pages was approved:

| Page | `page_id` | Stages in `system_ids` |
| --- | --- | --- |
| Planning and Design | `planning` | `planning` |
| Structure and Thermal Comfort | `structure-thermal-comfort` | `thermal-insulation`, `flooring`, `windows`, `climate-control` |
| Photovoltaic Electrical System | `solar-power` | `solar-power` |
| Water and Bathroom | `water-bathroom` | `plumbing`, `bathroom` |
| Furniture and Interior Comfort | `furniture-interior-comfort` | `furniture-interiors`, `bed`, `cabin` |
| Kitchen and Gas | `kitchen-gas` | `kitchen`, `gas` |

Menu labels use initial capitals for the principal words, keeping
articles, prepositions and conjunctions lowercase.

On 17/11/2026, the owner reviewed and approved the five remaining pages,
authorizing the change to `published`, the commit and the push. All six topics now
enter the production build, submenus and overview links.

`planning` has six videos. By the owner's
decision, it has no table of its own: it includes a link to the complete costs section,
without presenting vehicle acquisition/documentation as planning expenses.
The other four published pages group:

| Page | Unique videos | Purchases | Purchases with unitemized use |
| --- | ---: | ---: | ---: |
| Structure and Thermal Comfort | 8 | 36 | 15 |
| Water and Bathroom | 10 | 74 | 9 |
| Furniture and Interior Comfort | 7 | 43 | 10 |
| Kitchen and Gas | 5 | 38 | 6 |

These counts must not be added as project totals: videos and purchases
may appear on more than one page. The pages share the route, carousel
and table from the pilot; the original 13 systems remain in YAML. Corrections,
transcript boundaries and cost-association criteria remain in the
editorial record, not in the MDX body. New drafts still require approval
before publication.

## Fields and types

| Field | Type and structure |
| --- | --- |
| `project_id` | Stable kebab-case identifier; matches the filename. |
| `title` | Text containing the project name. |
| `summary` | Short introductory summary, separate from the future MDX body. |
| `vehicle_model` | Text containing the base vehicle's manufacturer/model. |
| `chassis` | Text containing the relevant configuration, version or characteristics. |
| `build_location` | Text containing the verified location of the build or intervention. |
| `map_image` | Image approved for the map card, with `src` in `media/` and `alt`. Its publication is independent of `photo_gallery.status`. |
| `representative_point` | Optional object with `name` and `coordinates`, containing `lat` from -90 to 90 and `lng` from -180 to 180. A public representative point, not a private address. |
| `build_period` | Object with `start` and/or `end`: `AAAA`, `AAAA-MM` or `AAAA-MM-DD` strings. |
| `main_costs` | List of objects with `description`, non-negative numeric `amount`, three-letter ISO `currency` and `unit` describing the value basis; optional `approximate`, `system_id` and `video_ids`. |
| `cost_items` | Line entries from the spreadsheet: unique `source_row`, `description`, positive `quantity`, `amount` and `currency`; optional `category`, `detail`, `unit`, `unit_price`, `shipping`, `system_ids` and `allocation_uncertain`. Preserves negative values from the original; when there is a unit price, the total matches quantity × unit price + itemized shipping. |
| `photos` | List with `photo_id`, `src`, `alt`; optional `thumbnail`, `caption`, `stage`, `detail`, `system_id`. Repository-relative paths for optimized images in `media/`. |
| `photo_gallery` | Optional object with `status` (`draft` or `published`) and `pages`: ordered selections of `photo_id` by `page_id`; `overview` identifies the main page. A photo may appear in multiple selections without duplicating the file. Missing or repeated references in the same selection are rejected. |
| `layout_model` | Optional 3D model object with `status`, `exterior`, `openings`, `fixtures` and `layouts`. See [3D layout model](#3d-layout-model). |
| `videos` | List of references with the original `video_id` and canonical `youtube_url`, in the formats already used by the video contract. |
| `playlist_id` | Original YouTube playlist identifier. |
| `playlist_order` | List of IDs present in `videos`, without repetition, in playlist order; the first ID occupies position 1. |
| `systems` | List with `system_id`, `title`; optional `summary`, `video_ids` and text lists `materials`, `equipment`, `tools`, `technologies`, `processes`, `precautions`. |
| `decisions` | List with `solution`; optional `reason`, `system_id`, `video_ids`. Omit the justification when it was not provided. |
| `tips` | List with `description`; optional `system_id`, `video_ids`. Only recommendations actually shared. |
| `duration` | List with contextual `description`, positive numeric `value`, `unit` (`minutes`, `hours`, `days`, `weeks`, `months`, `years`); optional `approximate`, `system_id`, `video_ids`. Do not confuse installation duration with video duration. |
| `before_after` | List with `title`, `before`, `after`; each state contains `description` and/or `photo_ids`. Optional `system_id`, `video_ids`. Photos are referenced, not duplicated. |
| `notes` | Text used sparingly for observations that do not fit the other fields. |
| `downloads` | Optional list with `title` and `path` for authorized `.xlsx` spreadsheets; a path relative to `public/`, in `downloads/motorhome-projects/<project_id>/`. It does not automatically create a public link on a page. |
| `provenance` | List with `source_type`, `verification_status`, `source_id`, `fields`, following the existing provenance vocabulary. |

`system_id` links costs, photographs, decisions, tips, durations and comparisons to an
item in `systems`. `video_ids` links each subject to the unique references in `videos`.
One video may participate in several systems without duplicating its record. A system's
processes follow the logic of the topic; they do not alter the playlist.

### Build photographs

The batch received in `imports/photos/construction-motorhome-iveco/batch-20261117/`
was analyzed, and its distribution and quality standard were approved by the
owner before full processing. Of the 66 files, 47 photos were
selected; five visually repeated versions, two graphics and 12 reserve photos
were left out of the integration. No original was renamed or deleted.
The inventory, contact sheets and correspondence between received files
and IDs were retained in the session's review materials. Each photo also records
the received path and original SHA-256 in `detail`; this technical record is not
displayed in the gallery.

The derivatives are stored in `media/journeys/2018-construction-motorhome-iveco/`,
with `optimized/` (up to 2400 px on the longest side) and `thumbnails/` (up to 480 px).
They are WebP at quality 85, with corrected orientation, preserved proportions and no
upscaling. The derivatives do not contain EXIF, XMP or IPTC; the color profile is preserved
when available. The `construction-NNN.webp` names correspond to the inventory numbering,
not to a verified date or chronological sequence.

`MotorhomePhotoGallery` reuses `PhotoGallery` and respects the selection order.
Photos receive no inferred build location/month and are restricted to the
build pages and the map card. By the owner's decision, they must not
be added to the general journey gallery or receive a separate photo collection.
Alternative text describes only what is
visible; it does not identify hidden equipment specifications.

The selections were approved for publication on the build's seven pages,
with `photo_gallery.status: published`. The build includes the 94 derivatives of the 47
selected photos. Photo 055 also illustrates the map card through `map_image`.
This does not create a collection or add photos to the general gallery.

For future reviews, `photo_gallery.status: draft` limits selections to the
development preview. `pnpm dev` synchronizes these derivatives for local review;
`pnpm build` removes public draft copies, except for the image approved in
`map_image`. Publication of the existing pages remains independent.

Each `cost_items` entry represents a purchase, not an additional `main_costs` subtotal.
`system_ids` allows a purchase to be reused across several stages without duplicating the record.
Omit `system_ids` when there is no evidence of application. In the
17/11/2026 interview, the owner authorized an exception for purchases classifiable
from category context but without an itemized application: record
`allocation_uncertain: true`, always together with `system_ids`, and place them at the
end of the table with an explicit indication. The authorization is editorial and does not
confirm installation. Usage detail takes precedence over category.
General-purpose tools and sets without documented application remain
only in the complete spreadsheet.
`source_row` points to the line in the tab/spreadsheet identified in the provenance.
In stage tables, quantity, unit price and shipping go in `detail`, preserving the
two `CostTable` columns. Missing shipping does not mean free shipping.
Missing unit and unit price are also not filled in automatically.
Negative values in the Shipping column are preserved under the original label, without
interpreting them as unconfirmed discounts or reversals.
Batches entered as one unit preserve that quantity, even when the
detail reports several meters or pieces. By the owner's decision, these tables have no
total, and they include a link to the complete spreadsheet.

Future projects may record improvements only: a complete period,
costs, comparison or every system are not required. An intervention may be
contextualized in `systems[].processes`, `photos[].stage` and the
cost and duration descriptions, without creating another entity hierarchy now.

### Filled structure example — entirely fictitious data

This block only demonstrates types and relationships. **It does not describe the Iveco
or recommend materials, procedures or costs.** IDs, paths and values are
demonstrative; they must not be copied as facts.

```yaml
project_id: demonstration-project
title: Demonstration project
summary: Structural example with no correspondence to a real build.
vehicle_model: Demonstration vehicle
chassis: Demonstration configuration
build_location: Demonstration location
build_period:
  start: "2000"
  end: "2001-02"
main_costs:
  - description: Fictitious item
    amount: 100
    currency: BRL
    unit: total for one unit, excluding shipping
    approximate: true
    system_id: example-system
    video_ids: [AAAAAAAAAAA]
photos:
  - photo_id: example-before
    src: media/motorhome-projects/demonstration-project/before.webp
    alt: Demonstration image before the intervention
    stage: Before the fictitious intervention
    detail: Demonstration detail
    system_id: example-system
videos:
  - video_id: AAAAAAAAAAA
    youtube_url: https://www.youtube.com/watch?v=AAAAAAAAAAA
playlist_id: PL_DEMONSTRATION
playlist_order: [AAAAAAAAAAA]
systems:
  - system_id: example-system
    title: Demonstration system
    summary: Fictitious system description.
    video_ids: [AAAAAAAAAAA]
    materials: [Demonstration material]
    equipment: [Demonstration equipment]
    tools: [Demonstration tool]
    technologies: [Demonstration technology]
    processes: [Demonstration stage]
    precautions: [Demonstration limitation]
decisions:
  - solution: Fictitious solution
    reason: Fictitious justification
    system_id: example-system
    video_ids: [AAAAAAAAAAA]
tips:
  - description: Fictitious recommendation, not applicable to a real installation.
    system_id: example-system
    video_ids: [AAAAAAAAAAA]
duration:
  - description: Fictitious intervention duration
    value: 2
    unit: hours
    approximate: true
    system_id: example-system
    video_ids: [AAAAAAAAAAA]
before_after:
  - title: Fictitious comparison
    before:
      photo_ids: [example-before]
    after:
      description: Demonstration later state, without an image.
    system_id: example-system
    video_ids: [AAAAAAAAAAA]
notes: Demonstration data; do not use it as build information.
provenance:
  - source_type: manual
    verification_status: unverified
    source_id: demonstration-only
    fields: [main_costs, systems, decisions, tips, duration, before_after]
```

## Downloadable spreadsheet

The owner authorized a complete copy of the original spreadsheet at
`public/downloads/motorhome-projects/iveco-daily-3510/custos-motorhome-odisseia-mundana.xlsx`.
The technical name was simplified, but the file bytes were preserved.
The file received outside the repository was not altered.

The `downloads` field records the label and file path without coupling the
metadata to Astro. The preview uses an HTML link with the
`download` attribute and prefixes `path` with `import.meta.env.BASE_URL`, following the
site's URL standard. Approved text: **Download the original cost spreadsheet (.xlsx)**.

The spreadsheet contains historical prices and includes the vehicle purchase/expenses,
maintenance and other categories. Do not present its total as the isolated cost of the
conversion or as a current budget. There are inconsistent dates and expenses after
the build period, documented in the review. The download preserves these
original records without silent corrections.

## Sources, omissions and order

- Omit unknown information, without `null`, empty strings or fabricated dates.
  An empty list does not prove that no items existed; prefer omitting the field.
- Do not use video publication dates as the build period.
- Record costs only with currency, context, unit and source. Do not convert
  currencies, calculate totals or extrapolate values without sufficient information.
- `source_type`: `manual`, `transcript`, `youtube_metadata`, `external_source` or
  `ai_inference`. `verification_status`: `unverified`, `reviewed` or `confirmed`.
  An inference is not a confirmed fact merely because it passed technical validation.
- `source_id` identifies the owner's confirmation or the source file/video;
  for transcripts, include the time range. `fields` identifies the
  covered fields, for example `systems[0].equipment`.
- Information that was not found remains absent; record the gap in the
  review record. Preserve transcripts and imported metadata exactly as received.
  Raw captions for the pilot have line normalization disabled in
  `.gitattributes`, preserving their hashes on other operating systems as well.
- `videos` does not store copies of titles or descriptions. The current video contract,
  which requires `journey_id`, remains intact. Shared integration will be decided
  later, without inventing a journey or duplicating the original record.
- `playlist_order` must reproduce the complete playlist on the date checked.
  While the sequence is unverified, omit the field. Supplemental videos
  may exist in `videos` outside that sequence. Do not sort by title, publication
  date or system; record the source and checking date in `provenance`.

## Validation

```powershell
pnpm validate:metadata
node --test tests\metadata-validation.test.mjs tests\motorhome-project-validation.test.mjs
node --test tests\motorhome-playlist.test.mjs tests\motorhome-costs.test.mjs tests\motorhome-system-pages.test.mjs
node --test tests\motorhome-map-data.test.mjs tests\journey-map-data.test.mjs
```

The existing mechanism parses YAML with `yaml` and uses Ajv / JSON Schema Draft
2020-12, with no new dependencies and no journey rules applied to projects.
It also checks duplicate IDs, internal references among systems, videos and photos,
matching between video IDs and URLs, and complete dates existing in the calendar.
A nonempty order requires `playlist_id`. Validation does not query YouTube, does not
attest facts, does not verify media files and does not confirm the current remote order.

The build already runs `validate:metadata`; registering only a YAML file does not create a
page. The marker also requires a published MDX file and representative point. Video reference validation is internal
to the project at this stage, not a requirement to register in `metadata/videos/`.

## 3D layout model

Approved on 28/12/2026 for the FIAT Ducato Camper: a parametric model generated
in code with [three.js](https://threejs.org/) (MIT license), with no
photogrammetry, paid services or installation requiring administrator rights. The
measurements live in `layout_model` in the project YAML. The model has its own
**3D Model** page (`/en/motorhomes/fiat-ducato-1997/layout-model/`), separate from
the overview: the MDX in `content/motorhome-systems/<project_id>/layout-model.mdx`
uses `view: layout-model`, which does not require `system_ids` and makes the route
use `MotorhomeLayoutModelPage.astro` with the `MotorhomeLayoutModel.astro`
component and the full module list. Being part of the thematic page collection,
the page joins the submenu and step navigation through `sort_order`. Publishing
requires `status: published` in the MDX and in `layout_model.status` (`draft` or
`published`); as a draft, it only appears with `pnpm dev`, with a preview notice.

All measurements are in meters, in two coordinate systems:

- **Exterior** (`exterior`, `openings`, `fixtures`): `x` from the front of the
  vehicle, `y` from the left (driver) side and heights from the ground. In
  `openings`, `along` is the distance from the front on the sides and from the
  left side on the rear.
- **Interior** (`layouts[].modules`): `x` from the cell's inner front wall
  (negative values extend into the alcove or the cab), `y` from the inner left
  wall and `z` from the inner floor (negative on the lower cab floor).

Interior measurements are derived: length `cell_length − 2 × wall_thickness`,
width `width − 2 × wall_thickness` and height `interior_height`. Each module is a
box with a `kind` (`bed`, `seat`, `table`, `kitchen`, `cabinet`, `bathroom`,
`appliance`, `toilet`, `washbasin`, `shower_tray`, `cab_seat`, `mirror`, `partition`) and a
translatable label. Optional: `backrest` for seats, `facing` (`front` or `rear`)
for cab seats, to simulate swivel seats, `corner` (`front-left`, `front-right`,
`rear-left`, `rear-right`), which draws the module as a triangle with the right
angle in the given corner, like the bathroom corner washbasin, and `door` (`side`,
`offset`, `width`) for rooms. `bathroom` is a room: the viewer draws thin walls on the faces that
do not touch the cell, with the door opening, and its fixtures sit entirely
inside it. Details such as cabinet doors, the fridge front, cushions, hob and
basins are drawn in code from the kind.
`src/lib/motorhomeLayout.mjs` validates, during the build and in
`pnpm validate:metadata`:

- cab plus cell equal to the overall length;
- modules inside the cell, without overlaps (touching is allowed), except
  fixtures entirely contained in a room;
- modules with a negative `x` on the alcove floor, below its ceiling, or in the
  cab space: behind `dashboard`, above `cab_floor`, below the ceiling and within
  the cab width;
- doors within the room face, openings within the walls and unique IDs.

The cab and the front of the body are also configurable in the YAML, to model
other vehicles: `cab_profile` describes the cab side profile (front, windshield,
windows, door lines, bumper, headlights, handles and steps), `alcove_style:
raked` draws the body front straight at the top and sloping backward, and
`colors` sets the cab, body and trim colors. The side stripe (`stripe`) accepts
its own `color` and a `pinstripe` (`color` and `height`), which draws thin lines
along its top and bottom edges. Without these fields, the 1994–2002
Ducato applies. The draft study `dac-iveco-hammer-4x4` uses them for a crew-cab
Iveco Daily 4x4 with a DAC body, with measurements estimated from the
manufacturer's public images, which are neither copied nor published. The
`reference_gallery` field lists those images by their source URL, with
dimensions, alternative text and credit; the model page shows them in a masonry
gallery at the end, only in the local preview (`pnpm dev`), with a link to the
source. With `publication_authorized: true`, recorded with the authorization in
provenance, the gallery is also published.

Projects with `unlisted: true` are published without links: their pages get
`noindex` and stay out of the map, sitemap and internal search, and the menu does
not include them. This does not make the content private, because the repository
is public and anyone who knows the URL can open it. The `dac-iveco-hammer-4x4`
study uses this mode.

To try a modification, add an item to `layouts` with another `layout_id` and
title. With `based_on`, the variant inherits the modules of an earlier layout:
`remove` lists the IDs that no longer exist and `modules` replaces (same
`module_id`) or adds modules. The **Beds made up** variant uses this mechanism to
swap the dinette for the 1.92 × 1.24 m double bed and the rear sofa for the single
bed. With more than one layout, a selector switches between them, and the module
list follows the choice. The viewer loads three.js only when the section enters
the viewport, with named imports in a separate chunk, and offers the
**Exterior**, **Roof off** (horizontal cuts above the low furniture and the cab
seats) and **See-through wall** (the wall facing the camera becomes translucent)
modes. "Roof off" and "See-through wall" are on/off toggles that can be combined;
"Exterior" turns both off. Clicking a piece of furniture, in the model or in the list, highlights it
and shows its name and measurements; cut or translucent surfaces do not block
selection.

To look more realistic without changing the technology,
`src/scripts/motorhomeModelLook.ts` generates light textures in code (wood,
parquet floor, fabric, floral curtain, ground and sky) and material finishes
(clear-coated paint, glass, rubber, metal), assigned by each module's `kind`;
furniture and upholstery boxes have rounded corners. The scene uses environment
lighting (`RoomEnvironment`), soft shadows and, since three.js r188 has no
WebGL ambient occlusion, contact shadows simulated with translucent planes under
the vehicle, under the furniture and where floor meets walls. In the YAML,
`curtains: true` on an opening adds gathered curtains inside, `openings` also
accepts small wall-mounted accessories (`lock`, round lock; `cap`, filler cap;
`socket`, external socket; `marker_light`, clearance light), which sit on the
panel when placed over a door or hatch. Windows have rounded corners (0.06 m by
default), and `corner_radius` sets the radius of any opening, such as doors and
hatches. `fixtures` also
accepts `curtain`, `ceiling_light`, `roof_bar` (solar panel support bar),
`chimney` (round flue), `antenna_base` (antenna mount) and `deflector` (air
deflector in front of a roof vent), and `decals` places logos and names on the
body (`sides` with `left`, `right`, `front` or `rear`; `along` from the front on
the sides and from the left side on the alcove front and the rear; `bottom` from
the ground; `width`, `height`, `color` and optional `text`, which fills the full
width; without text, the striped logo is drawn). On the front, the decal follows
the alcove slope.

Provenance separates the measurements provided by the owner
(`manual`/`confirmed`) from those estimated from photos
(`ai_inference`/`unverified`). The reference photos are not published or copied
into the repository because of the model.

```powershell
node --test tests\motorhome-layout.test.mjs
```

## Next steps — dependent on confirmation

1. Recheck the playlist order when the series is updated; the sequence of 45
   videos was checked on 15/11/2026 but may change.
2. Complete the interview about equipment and source interpretation.
   The period, location and configuration were confirmed; the original
   spreadsheet was supplied and its totals checked. Consult the review record.
3. Define any shared integration of video records; the preview
   already loads the original titles in Astro without modifying the journey contract.

Complete audiovisual analysis of the series and media synchronization remain outside
scope. Page approval does not authorize a commit or push.
