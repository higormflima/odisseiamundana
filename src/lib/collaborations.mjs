import { localize } from '../i18n/content.ts';

/** Campos de foto com textos traduzíveis. */
function localizePhoto(photo, lang) {
  return photo ? localize(photo, lang) : photo;
}

/**
 * Une metadados e páginas editoriais das colaborações no idioma pedido.
 * Sem página no idioma, usa a versão em português (a página exibida informa `page.data.language`).
 *
 * @param {Array<{ id: string, data: any }>} metadata
 * @param {Array<{ data: { collaboration_id: { id: string }, language?: string } }>} pages
 * @param {{ includeDrafts?: boolean, lang?: import('../i18n/config.ts').Lang }} [options]
 */
export function buildCollaborations(metadata, pages, { includeDrafts = false, lang = 'pt' } = {}) {
  const byId = new Map();
  for (const entry of metadata) {
    const id = entry.data.collaboration_id;
    if (entry.id !== id || byId.has(id)) {
      throw new Error(`Identificador de colaboração inválido ou duplicado: ${id}`);
    }
    byId.set(id, { source: entry.data, pages: new Map() });
  }
  for (const page of pages) {
    const id = page.data.collaboration_id.id;
    const pageLang = page.data.language ?? 'pt';
    const project = byId.get(id);
    if (!project || project.pages.has(pageLang)) throw new Error(`Conteúdo de colaboração sem metadados ou duplicado: ${id} (${pageLang})`);
    project.pages.set(pageLang, page);
  }
  for (const [id, project] of byId) {
    if (!project.pages.has('pt')) throw new Error(`Conteúdo editorial ausente para a colaboração: ${id}`);
  }
  // Uma tradução em rascunho não substitui a versão em português publicada.
  const isPagePublished = (page) => (page.data.status ?? 'published') === 'published' || includeDrafts;

  const projects = [...byId.values()].map(({ source, pages: versions }) => {
    const data = localize(source, lang);
    const translated = versions.get(lang);
    const page = translated && isPagePublished(translated) ? translated : versions.get('pt');
    return {
      ...data,
      cover: localizePhoto(source.cover, lang),
      photos: source.photos?.map((photo) => localizePhoto(photo, lang)),
      partner: source.partner && {
        ...localize(source.partner, lang),
        logo: localizePhoto(source.partner.logo, lang),
      },
      videos: source.videos?.map((video) => localize(video, lang)),
      page,
    };
  });
  const hasPublishedProject = projects.some((project) => project.kind === 'project' && project.status === 'published' && isPagePublished(project.page));
  return projects
    .filter((project) => ((project.status === 'published' && isPagePublished(project.page)) || includeDrafts) && !(project.kind === 'example' && hasPublishedProject))
    .sort((a, b) => {
      const dateKey = (project) => project.date ? project.date.year * 10000 + project.date.month * 100 + (project.date.day ?? 0) : 0;
      return dateKey(b) - dateKey(a) || a.collaboration_id.localeCompare(b.collaboration_id);
    });
}
