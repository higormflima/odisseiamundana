# Brand Identity Guidelines — Odisseia Mundana

**English** · [Português](BRAND_GUIDELINES.pt-BR.md)

## Brand concept

Odisseia Mundana brings together travel, adventure and exploration of the world. Its visual expression combines nautical, cartographic and classical references with a contemporary editorial presentation. The website should resemble a digital travel magazine, with real stories and photographs at the center of the experience.

## Official elements

- **Ship's wheel:** navigation and journey.
- **Globe:** world exploration.
- **Waves:** movement and adventure.
- **Ribbon and lettering:** personality and brand recognition.
- **Full logo:** primary institutional signature.

The supplied original files are preserved in `media/branding/`: compositions in `logos/`, elements in `components/`, originals in `source/`, historical materials in `youtube/` and `social/`, and photographs in `profile/`. Derived files for digital use are stored in `public/media/branding/optimized/`.

## Color palette

| Color | HEX | Preferred use |
|---|---|---|
| Nautical brown | `#784330` | Brand details |
| Copper | `#D18E59` | Subtle accents |
| Gold | `#C39F51` | Occasional editorial highlights |
| Graphite | `#282829` | Text and contrast |
| Cyan blue | `#00AFEF` | Links, focus and emphasis |
| Ocean blue | `#314B7B` | Complementary elements |
| Green | `#00A859` | Occasional use related to the globe |
| White | `#FEFEFE` | Surface and contrast |

Prioritize neutral backgrounds, graphite text and cyan as the highlight color. Brown, copper and gold are accents; green should be used sparingly. Do not use the entire palette at once. Ensure readable contrast, especially for small text and interactive states.

## Approved typography

- **DM Serif Display:** main headings, journey titles, editorial sections and calls to action.
- **Manrope:** body text, menus, navigation, buttons, captions, metadata and technical information.

Preserve this pairing. The font families are loaded through Google Fonts with `display=swap`, preconnect and local fallback alternatives.

## Visual direction

- Real photography in the foreground, without artificial filters.
- Editorial rhythm, white space and comfortable reading.
- Clean, responsive and easy-to-navigate interface.
- Consistent cards without heavy borders or shadows.
- Subtle nautical elements, without repeating the ship's wheel, waves or globe in every section.
- Avoid the appearance of a dashboard, documentation site, generic blog or promotional banner.

## Logo usage

Use the official composition without redesigning, recoloring, distorting or changing its proportions. The primary logo is the institutional signature and may appear in the header and brand presentations. In small spaces, use only an existing, legible official compact version; do not invent a symbol or abbreviation. Maintain sufficient clear space and contrast with the background.

## Photography guidelines

Prioritize landscapes, experiences and original moments. Use large images with careful responsive cropping without hiding the main subject. Keep source files unchanged; create separate optimized copies when needed. Old banners are historical references, not ready-made page layouts.

## Component application

The homepage, header, navigation, footer, journey archive, articles, buttons, links, galleries and players must share the global CSS tokens. Focus states must be visible and high-contrast. On mobile, preserve legibility, logo proportions and photographic framing.

## Exception: electrical systems course

Approved by the owner on 2026-12-31, only for the pages under `/pt/motorhomes/curso-sistemas-eletricos/`, the course share images and the course PDFs.

- **Dark theme with yellow:** background `#131619`, panels `#1C2024`, text `#F2EFE8` and highlight `#FFC91F`. Orange `#FF9F43` marks direct current and warnings; blue `#35C4F5` marks alternating current. Colors carry meaning: the same color means the same thing in diagrams, charts and notices.
- **A dashboard look and custom illustrations** of vans, energy and circuits are allowed. Animations stop under `prefers-reduced-motion`.
- **What does not change:** the official logo, DM Serif Display and Manrope, the site header and footer, visible focus and readable contrast.
- **Where it lives:** every rule is in `src/styles/course.css`, scoped to the `.course` class. Do not reuse this theme on other pages without new approval.
- **Construction photos:** the course uses four already published photos of the electrical work (`construction-009`, `010`, `017` and `047`), chosen by the owner. Editing is limited to cropping, light, contrast and sharpness. Other photos require a new choice.

## Rules for Codex

1. Consult this document before any visual change.
2. Preserve original files and use copies for optimization.
3. Do not redesign or alter the official logo.
4. Do not introduce other font families or visual dependencies without authorization.
5. Do not invent travel content or expand functional scope during brand identity tasks.
6. Keep components consistent with the CSS tokens and verify responsiveness, accessibility and asset paths on GitHub Pages.
