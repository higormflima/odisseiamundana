import { getCollection, getEntry } from 'astro:content';
import { resolve } from 'node:path';
import type { Lang } from '../i18n/config.ts';
import { inLanguage } from '../i18n/content.ts';
import { isVisible } from '../i18n/site.ts';
import { assertJourneyReferences } from '../lib/journeyReferences.mjs';
import { buildGalleryCollections } from '../lib/galleryCollections.mjs';
import { buildProjectCostRows } from '../lib/motorhomeCosts.mjs';
import { loadMotorhomePlaylist } from '../lib/motorhomePlaylist.mjs';
import { buildMotorhomeSystemPage } from '../lib/motorhomeSystemPages.mjs';
import { loadCollaborations } from '../lib/collaborationCollection';
import { base } from '../i18n/site.ts';

/** Páginas de viagem publicadas no idioma (rascunhos só no servidor de desenvolvimento). */
export async function journeyPaths(lang: Lang) {
  const pages = await getCollection('journeyPages');
  const journeys = await getCollection('journeyMetadata');
  assertJourneyReferences(
    pages.map((entry) => ({ pageId: entry.id, journeyId: entry.data.journey_id.id })),
    journeys.map((journey) => journey.id),
  );
  return inLanguage(pages, lang).filter((entry) => isVisible(entry.data.status)).map((entry) => ({
    params: { journeyId: entry.data.journey_id.id, episodeId: entry.data.episode_id },
    props: { entry },
  }));
}

export async function loadGalleryCollections(lang: Lang) {
  return buildGalleryCollections({
    journeys: await getCollection('journeyMetadata'),
    pages: await getCollection('journeyPages'),
    base,
    lang,
    includeDrafts: import.meta.env.DEV,
  });
}

export async function galleryPaths(lang: Lang) {
  const collections = await loadGalleryCollections(lang);
  return [
    { params: { path: undefined }, props: { collections } },
    ...collections.map((collection) => ({
      params: { path: collection.id },
      props: { collections, collection },
    })),
  ];
}

async function projectMetadata(entry: { id: string; data: { project_id: { collection: 'motorhomeProjectMetadata'; id: string } } }) {
  const metadata = await getEntry(entry.data.project_id);
  if (!metadata || metadata.id !== metadata.data.project_id) {
    throw new Error(`Metadados de motorhome ausentes ou com identificador divergente: ${entry.data.project_id.id}`);
  }
  return metadata;
}

export async function motorhomeProjectPaths(lang: Lang) {
  const pages = inLanguage(await getCollection('motorhomeProjectPages'), lang).filter((entry) => isVisible(entry.data.status));
  return Promise.all(pages.map(async (entry) => {
    const metadata = await projectMetadata(entry);
    const videos = await loadMotorhomePlaylist(metadata.data, resolve('imports', 'youtube', 'channel'));
    return { params: { projectId: metadata.id }, props: { entry, project: metadata.data, videos, metadataPath: metadata.filePath } };
  }));
}

export async function motorhomeSystemPaths(lang: Lang) {
  const pages = inLanguage(await getCollection('motorhomeSystemPages'), lang).filter((entry) => isVisible(entry.data.status));
  return Promise.all(pages.map(async (entry) => {
    const metadata = await projectMetadata(entry);
    if (entry.data.view === 'layout-model') {
      if (!metadata.data.layout_model) throw new Error(`Página de modelo 3D sem layout_model: ${metadata.id}`);
      return {
        params: { projectId: metadata.id, pageId: entry.data.page_id },
        props: { entry, project: metadata.data, metadataPath: metadata.filePath },
      };
    }
    const playlist = await loadMotorhomePlaylist(metadata.data, resolve('imports', 'youtube', 'channel'));
    const topic = buildMotorhomeSystemPage(metadata.data, entry.data.system_ids ?? [], playlist, entry.data.featured_video_id);
    return {
      params: { projectId: metadata.id, pageId: entry.data.page_id },
      props: { entry, project: metadata.data, topic, metadataPath: metadata.filePath },
    };
  }));
}

export async function motorhomeCostPaths(lang: Lang) {
  const pages = inLanguage(await getCollection('motorhomeProjectPages'), lang).filter((entry) => isVisible(entry.data.status));
  return Promise.all(pages.map(async (entry) => {
    const metadata = await projectMetadata(entry);
    return { params: { projectId: metadata.id }, props: { rows: buildProjectCostRows(metadata.data.cost_items ?? [], lang) } };
  }));
}

export async function collaborationPaths(lang: Lang) {
  const projects = await loadCollaborations(lang);
  return projects
    .filter((project) => (project.page.data.language ?? 'pt') === lang)
    .map((project) => ({ params: { collaborationId: project.collaboration_id }, props: { project } }));
}
