[English](collaborations.md) | [Português (Brasil)](collaborations.pt-BR.md)

# Collaborations

Each project has data in `metadata/collaborations/` and editorial text in `content/collaborations/`, separate from its presentation. The data contract is in `schemas/collaboration.schema.json`; the build validates the files before generating the site.

## Registering a project

1. Copy the example files into new `.yaml` and `.mdx` files, using the same simple English identifier, for example `winter-project`. In YAML, the filename must match `collaboration_id`; in MDX, provide the same identifier in the frontmatter, along with `language: pt` and `status: draft`.
2. In YAML, change `kind` to `project` and `status` to `draft`. Fill in the title, description, destination, country, and cover photo with factual alternative text. Write the account in the first-person plural in MDX. Do not present unverified information as fact.
3. After confirmation and review, set `date` with confirmed `year` and `month`, and `day` when available. Provide `partner.name`, `type` (`exchange`, `sponsorship`, `paid`, or `special`), `received`, and `delivered`. These fields are required to publish a real project. Sorting is descending; when only the month is known, the project appears after other projects with a specified day in the same month.
4. Optionally, add the partner's introduction in `partner.description`, HTTPS links in `partner.website` and `partner.instagram`, email in `partner.email`, an international phone number in `partner.phone` (E.164 format, for example, `"+96871119983"`), an address in `partner.address`, an international WhatsApp number in `partner.whatsapp` (for example, `"+55 92 99351-3630"`), and a logo in `partner.logo` with `src` and `alt`. WhatsApp accepts 8 to 15 digits after `+`, with spaces, parentheses, and hyphens allowed. Use only authorized, trusted logos; do not substitute generic images. Partner links and contact details are displayed in the “Em parceria” block.
5. Add photos in `photos`, with `src`, `alt`, and, when applicable, `thumbnail`, `caption`, `width`, and `height`. Paths begin with `media/`. Place optimized copies in `media/collaborations/` or use images already available in `media/journeys/`; keep originals outside the repository. For videos, use `videos` with an 11-character `id` and a descriptive `title` for each YouTube video.
6. Run `node scripts/sync-public-media.mjs` before the local preview when adding media, then run `pnpm dev`. In development, drafts are shown with a preview indicator. Run `pnpm test` and `pnpm build`; the build synchronizes media, validates the data, and fails if referenced image files do not exist in the public media.
7. Only after the content has been approved, change `status` to `published` in both YAML and MDX. In production builds, drafts are neither listed nor used to generate pages. The illustrative example automatically stops appearing in the listing and generating its route once a real project is published; its source files remain in the repository.

For the English version, create a second MDX file with the same `collaboration_id`, `language: en`, and its own `status`, and add an `en` object to the YAML (see [i18n.md](i18n.md)). A draft translation does not replace the published Portuguese version.

The `exemplo-laponia` example is identified as illustrative and does not represent a partnership. Its date and partner details have not been invented. To replace it, register a real collaboration by following the steps above.

## Contact and SEO

The form opens a `mailto:` message addressed to `contato@odisseiamundana.com` with encoded fields. It does not send or store data and depends on a configured email application or service; the visitor must confirm sending. There is a size limit to reduce email-application issues: if the message exceeds it, the form asks the visitor to shorten it or send it directly to the provided address.

Each project generates a title, description, canonical URL, and Open Graph metadata with the cover image. The example is identified as such both in the portfolio and on its individual page.
